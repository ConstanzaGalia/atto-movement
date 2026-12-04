import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { isSettlementMethod, roundMoney } from "@/lib/payments"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { creditAccountId, amount, notes, paymentMethod } = await request.json()
  const value = Number(amount)
  if (!creditAccountId || !value || value <= 0) {
    return NextResponse.json({ error: "Monto inválido" }, { status: 400 })
  }
  if (!isSettlementMethod(paymentMethod)) {
    return NextResponse.json(
      { error: "Elegí cómo se cobró: transferencia, Mercado Pago o efectivo" },
      { status: 400 }
    )
  }

  const supabase = await createClient({ role: "service_role" })
  const { data: credit, error: fetchError } = await supabase
    .from("credit_accounts")
    .select("*")
    .eq("id", creditAccountId)
    .single()

  if (fetchError || !credit) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 })
  }

  const newBalance = Math.max(0, roundMoney(Number(credit.balance) - value))

  const { error: insertError } = await supabase.from("credit_movements").insert({
    credit_account_id: creditAccountId,
    type: "payment",
    amount: value,
    notes: notes || "Pago a cuenta",
    payment_method: paymentMethod,
    created_by: auth.user.id,
  })
  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 })

  const { error: balanceError } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance, updated_at: new Date().toISOString() })
    .eq("id", creditAccountId)
  if (balanceError) return NextResponse.json({ error: balanceError.message }, { status: 500 })

  let remaining = value
  const { data: openOrders } = await supabase
    .from("orders")
    .select("id, total_amount, gift_card_amount")
    .eq("customer_account_id", credit.customer_account_id)
    .eq("payment_status", "on_account")
    .order("created_at", { ascending: true })

  for (const order of openOrders || []) {
    if (remaining <= 0) break
    const due = roundMoney(Number(order.total_amount) - Number(order.gift_card_amount || 0))
    if (remaining + 0.001 >= due) {
      await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          paid_at: new Date().toISOString(),
          stock_held_until: null,
          payment_notes: notes || "Cobrado vía cuenta corriente",
          settlement_method: paymentMethod,
          settled_via: "account",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
      remaining = roundMoney(remaining - due)
    }
  }

  return NextResponse.json({ success: true, balance: newBalance })
}
