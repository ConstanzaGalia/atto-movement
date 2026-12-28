import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { fetchActivePromotions } from "@/lib/promotions"
import { quoteExchange, remainingQuantity, replacementProductName } from "@/lib/exchanges"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const orderItemId = String(body?.orderItemId || "")
  const toProductId = String(body?.toProductId || "")
  const quantity = Number(body?.quantity)

  if (!orderItemId || !toProductId || !Number.isInteger(quantity) || quantity < 1) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 })
  }

  const supabase = await createClient({ role: "service_role" })
  const { data: item } = await supabase.from("order_items").select("*").eq("id", orderItemId).maybeSingle()
  if (!item) {
    return NextResponse.json({ error: "Ítem no encontrado" }, { status: 404 })
  }

  const remaining = remainingQuantity(item.quantity, item.quantity_exchanged)
  if (quantity > remaining) {
    return NextResponse.json({ error: `Solo quedan ${remaining} unidad(es) para cambiar` }, { status: 400 })
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, name, price")
    .eq("id", toProductId)
    .maybeSingle()
  if (!product) {
    return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 })
  }

  const promos = await fetchActivePromotions(supabase)
  const quote = quoteExchange({
    paidUnitPrice: Number(item.product_price),
    quantity,
    catalogPrice: Number(product.price),
    productId: product.id,
    promos,
  })

  return NextResponse.json({
    fromName: item.product_name,
    toName: replacementProductName(product.name, quote.chargeLabel),
    remaining,
    quote,
  })
}
