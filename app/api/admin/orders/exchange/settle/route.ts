import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { isExchangeSettlementMethod } from "@/lib/exchanges"
import { applyExchangeMoney, markExchangeSettled } from "@/lib/exchange-settlement"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const exchangeId = String(body?.exchangeId || "")
  const methodRaw = String(body?.settlementMethod || "")
  const giftCardCode = String(body?.giftCardCode || "").trim()
  const notes = String(body?.notes || "").trim()

  if (!exchangeId || !isExchangeSettlementMethod(methodRaw) || methodRaw === "pending") {
    return NextResponse.json({ error: "Elegí cómo se cierra la diferencia" }, { status: 400 })
  }

  const supabase = await createClient({ role: "service_role" })
  const { data: exchange } = await supabase.from("order_exchanges").select("*").eq("id", exchangeId).maybeSingle()
  if (!exchange) {
    return NextResponse.json({ error: "Cambio no encontrado" }, { status: 404 })
  }
  if (exchange.settlement_status === "settled") {
    return NextResponse.json({ error: "Este cambio ya está cerrado" }, { status: 400 })
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, customer_account_id")
    .eq("id", exchange.order_id)
    .maybeSingle()

  const money = await applyExchangeMoney(supabase, {
    orderId: exchange.order_id,
    exchangeId,
    delta: Number(exchange.delta),
    method: methodRaw,
    customerAccountId: order?.customer_account_id,
    giftCardCode,
    createdBy: auth.user.id,
    notes: notes || exchange.notes,
  })

  if (!money.ok) {
    return NextResponse.json({ error: money.error }, { status: 400 })
  }

  const marked = await markExchangeSettled(supabase, exchangeId, {
    giftCardId: money.giftCardId,
    settlementMethod: methodRaw,
  })
  if (!marked.ok) {
    return NextResponse.json({ error: marked.error }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
