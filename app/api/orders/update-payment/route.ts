import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { recordAccountPayment, reverseAccountOrderPayment } from "@/lib/credit-settlement"
import { isSettlementMethod, roundMoney } from "@/lib/payments"
import { getSiteSettings } from "@/lib/site-settings"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { orderId, paymentStatus, paymentNotes, settlementMethod } = await request.json()
  if (!orderId || !paymentStatus) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }

  const allowed = ["unpaid", "awaiting_transfer", "paid", "refunded", "on_account"]
  if (!allowed.includes(paymentStatus)) {
    return NextResponse.json({ error: "Invalid payment status" }, { status: 400 })
  }

  if (paymentStatus === "paid" && !isSettlementMethod(settlementMethod)) {
    return NextResponse.json(
      { error: "Elegí cómo se cobró: transferencia, Mercado Pago o efectivo" },
      { status: 400 }
    )
  }

  const supabase = await createClient({ role: "service_role" })
  const { data: existing } = await supabase
    .from("orders")
    .select(
      "status, stock_restored_at, payment_status, payment_method, total_amount, gift_card_amount, customer_account_id, settled_via"
    )
    .eq("id", orderId)
    .maybeSingle()

  if (!existing) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 })
  }

  const patch: Record<string, unknown> = {
    payment_status: paymentStatus,
    updated_at: new Date().toISOString(),
  }
  if (paymentNotes !== undefined) patch.payment_notes = paymentNotes

  const leavingPaidAccount =
    existing.payment_status === "paid" &&
    existing.settled_via === "account" &&
    paymentStatus !== "paid"

  if (leavingPaidAccount) {
    const reversed = await reverseAccountOrderPayment(supabase, orderId)
    if (!reversed.ok) {
      return NextResponse.json({ error: reversed.error }, { status: 500 })
    }
  }

  if (paymentStatus === "paid") {
    if (existing.payment_status !== "paid") {
      patch.paid_at = new Date().toISOString()
    }
    patch.settlement_method = settlementMethod

    const due = roundMoney(Number(existing.total_amount) - Number(existing.gift_card_amount || 0))
    const settlingAccount = existing.payment_status === "on_account"

    if (settlingAccount && due > 0 && existing.customer_account_id) {
      const recorded = await recordAccountPayment(supabase, {
        customerAccountId: existing.customer_account_id,
        amount: due,
        paymentMethod: settlementMethod,
        notes: paymentNotes || "Cobro del pedido",
        orderId,
        createdBy: auth.user.id,
      })
      if (!recorded.ok) {
        return NextResponse.json({ error: recorded.error }, { status: 500 })
      }
      patch.settled_via = "account"
    } else if (existing.payment_status !== "paid") {
      patch.settled_via = due <= 0 ? "gift_card" : "direct"
    } else if (existing.settled_via === "account") {
      await supabase
        .from("credit_movements")
        .update({ payment_method: settlementMethod })
        .eq("order_id", orderId)
        .eq("type", "payment")
    }
  }

  if (paymentStatus === "unpaid" || paymentStatus === "awaiting_transfer" || paymentStatus === "on_account") {
    patch.paid_at = null
    patch.settlement_method = null
    patch.settled_via = null
  }

  if (paymentStatus === "paid" || paymentStatus === "on_account" || paymentStatus === "refunded") {
    patch.stock_held_until = null
  }
  if (
    (paymentStatus === "unpaid" || paymentStatus === "awaiting_transfer") &&
    !existing.stock_restored_at &&
    existing.status !== "cancelled"
  ) {
    const settings = await getSiteSettings(supabase)
    patch.stock_held_until = new Date(Date.now() + settings.unpaid_hold_hours * 60 * 60 * 1000).toISOString()
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", orderId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
