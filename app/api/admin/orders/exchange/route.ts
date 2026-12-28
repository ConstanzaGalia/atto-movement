import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { fetchActivePromotions } from "@/lib/promotions"
import {
  isExchangeSettlementMethod,
  needsMoneyStep,
  quoteExchange,
  remainingQuantity,
  replacementProductName,
  settlementStatusFor,
} from "@/lib/exchanges"
import { applyExchangeMoney, mapExchangeRpcError, markExchangeSettled } from "@/lib/exchange-settlement"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const orderId = String(body?.orderId || "")
  const orderItemId = String(body?.orderItemId || "")
  const toVariantSizeId = String(body?.toVariantSizeId || "")
  const quantity = Number(body?.quantity)
  const methodRaw = String(body?.settlementMethod || "pending")
  const giftCardCode = String(body?.giftCardCode || "").trim()
  const notes = String(body?.notes || "").trim()

  if (!orderId || !orderItemId || !toVariantSizeId || !Number.isInteger(quantity) || quantity < 1) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 })
  }
  if (!isExchangeSettlementMethod(methodRaw)) {
    return NextResponse.json({ error: "Elegí cómo se cierra la diferencia" }, { status: 400 })
  }

  const supabase = await createClient({ role: "service_role" })
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, customer_account_id")
    .eq("id", orderId)
    .maybeSingle()
  if (!order) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 })
  }

  const { data: item } = await supabase.from("order_items").select("*").eq("id", orderItemId).maybeSingle()
  if (!item || item.order_id !== orderId) {
    return NextResponse.json({ error: "Ítem no encontrado" }, { status: 404 })
  }

  const remaining = remainingQuantity(item.quantity, item.quantity_exchanged)
  if (quantity > remaining) {
    return NextResponse.json({ error: `Solo quedan ${remaining} unidad(es) para cambiar` }, { status: 400 })
  }

  const { data: sizeRow, error: sizeError } = await supabase
    .from("product_variant_sizes")
    .select("id, size, stock, variant_id, product_variants(id, color, product_id, products(id, name, price))")
    .eq("id", toVariantSizeId)
    .maybeSingle()

  const variantRaw = sizeRow?.product_variants as
    | {
        id: string
        color: string
        product_id: string
        products: { id: string; name: string; price: number } | { id: string; name: string; price: number }[] | null
      }
    | {
        id: string
        color: string
        product_id: string
        products: { id: string; name: string; price: number } | { id: string; name: string; price: number }[] | null
      }[]
    | null
  const variant = Array.isArray(variantRaw) ? variantRaw[0] : variantRaw
  const productRaw = variant?.products
  const product = Array.isArray(productRaw) ? productRaw[0] : productRaw
  if (sizeError || !sizeRow || !variant || !product) {
    return NextResponse.json({ error: "Talle no encontrado" }, { status: 404 })
  }

  const promos = await fetchActivePromotions(supabase)
  const quote = quoteExchange({
    paidUnitPrice: Number(item.product_price),
    quantity,
    catalogPrice: Number(product.price),
    productId: product.id,
    promos,
  })

  if (Math.abs(quote.delta) >= 0.009 && methodRaw === "gift_card" && !giftCardCode) {
    return NextResponse.json({ error: "Ingresá el código de la gift card" }, { status: 400 })
  }

  const settlementStatus = settlementStatusFor(quote.delta, methodRaw)
  let productName = product.name
  if (variant.color) productName += ` - ${variant.color}`
  if (sizeRow.size) productName += ` - Talle ${sizeRow.size}`
  const toName = replacementProductName(productName, quote.chargeLabel)

  const { data: placed, error: rpcError } = await supabase.rpc("exchange_order_item", {
    payload: {
      order_id: orderId,
      from_order_item_id: orderItemId,
      quantity,
      to_product_id: product.id,
      to_product_name: toName,
      to_unit_price: quote.chargeUnit,
      to_variant_id: variant.id,
      to_variant_color: variant.color,
      to_variant_size_id: sizeRow.id,
      to_variant_size: sizeRow.size,
      credit_amount: quote.creditTotal,
      charge_amount: quote.chargeTotal,
      delta: quote.delta,
      settlement_method: methodRaw,
      settlement_status: settlementStatus,
      notes: notes || null,
      created_by: auth.user.id,
    },
  })

  if (rpcError) {
    const mapped = mapExchangeRpcError(rpcError.message)
    return NextResponse.json({ error: mapped.error }, { status: mapped.status })
  }

  const exchangeId = (placed as { exchange_id?: string } | null)?.exchange_id
  if (!exchangeId) {
    return NextResponse.json({ error: "No se pudo registrar el cambio" }, { status: 500 })
  }

  let moneyError: string | null = null
  if (needsMoneyStep(quote.delta, methodRaw)) {
    const money = await applyExchangeMoney(supabase, {
      orderId,
      exchangeId,
      delta: quote.delta,
      method: methodRaw,
      customerAccountId: order.customer_account_id,
      giftCardCode,
      createdBy: auth.user.id,
      notes,
    })
    if (money.ok) {
      await markExchangeSettled(supabase, exchangeId, { giftCardId: money.giftCardId })
    } else {
      moneyError = money.error
    }
  }

  return NextResponse.json({
    ok: true,
    exchangeId,
    quote,
    pending: Boolean(moneyError) || settlementStatus !== "settled",
    moneyError,
  })
}
