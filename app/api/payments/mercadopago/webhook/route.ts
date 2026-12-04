import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { recordAccountPayment } from "@/lib/credit-settlement"
import { fetchMercadoPagoPayment, isMercadoPagoConfigured } from "@/lib/mercadopago"
import { roundMoney } from "@/lib/payments"

export async function POST(request: Request) {
  if (!isMercadoPagoConfigured()) {
    return NextResponse.json({ ok: true })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const url = new URL(request.url)
    const topic = url.searchParams.get("topic") || url.searchParams.get("type") || body.type
    const dataId =
      url.searchParams.get("id") ||
      url.searchParams.get("data.id") ||
      body?.data?.id ||
      body?.id

    if (topic !== "payment" && topic !== "payments" && body.action !== "payment.updated") {
      return NextResponse.json({ ok: true })
    }

    if (!dataId) return NextResponse.json({ ok: true })

    const payment = await fetchMercadoPagoPayment(String(dataId))
    const orderId = payment.external_reference
    if (!orderId) return NextResponse.json({ ok: true })

    const supabase = await createClient({ role: "service_role" })

    if (payment.status === "approved") {
      const { data: order } = await supabase
        .from("orders")
        .select("payment_method, payment_status, gift_card_amount, total_amount, customer_account_id")
        .eq("id", orderId)
        .maybeSingle()

      if (order && order.payment_status !== "paid") {
        const patch: Record<string, unknown> = {
          payment_status: "paid",
          paid_at: new Date().toISOString(),
          mercadopago_payment_id: String(payment.id),
          settlement_method: "mercadopago",
          settled_via: "direct",
          stock_held_until: null,
          updated_at: new Date().toISOString(),
        }
        // Un pedido mixto viejo pasa a Mercado Pago. gift_card_amount no se toca.
        if (order.payment_method === "mixed") {
          patch.payment_method = "mercadopago"
        }

        if (order.payment_status === "on_account" && order.customer_account_id) {
          const due = roundMoney(Number(order.total_amount) - Number(order.gift_card_amount || 0))
          const recorded = await recordAccountPayment(supabase, {
            customerAccountId: order.customer_account_id,
            amount: due,
            paymentMethod: "mercadopago",
            notes: "Cobro Mercado Pago del pedido en cuenta",
            orderId,
          })
          if (recorded.ok) patch.settled_via = "account"
        }

        await supabase.from("orders").update(patch).eq("id", orderId)
      } else if (order) {
        await supabase
          .from("orders")
          .update({
            mercadopago_payment_id: String(payment.id),
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[mp webhook]", err)
    return NextResponse.json({ ok: true })
  }
}

export async function GET(request: Request) {
  // MP sometimes pings with query params
  return POST(request)
}
