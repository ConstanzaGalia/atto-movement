import type { SupabaseClient } from "@supabase/supabase-js"
import { recordAccountAdjustment, recordAccountCharge } from "@/lib/credit-settlement"
import {
  type ExchangeSettlementMethod,
  type ExchangeSettlementStatus,
} from "@/lib/exchanges"
import { roundMoney } from "@/lib/payments"

type AdminClient = SupabaseClient

export async function applyGiftCardToExchange(
  supabase: AdminClient,
  input: {
    code: string
    signedAmount: number
    orderId: string
    exchangeId: string
  }
) {
  const amount = roundMoney(input.signedAmount)
  if (Math.abs(amount) < 0.009) return { ok: true as const, giftCardId: null }

  const code = input.code.trim().toUpperCase()
  if (!code) return { ok: false as const, error: "Ingresá el código de la gift card" }

  const { data: card, error } = await supabase
    .from("gift_cards")
    .select("id, balance, status, expires_at")
    .eq("code", code)
    .maybeSingle()

  if (error) return { ok: false as const, error: error.message }
  if (!card) return { ok: false as const, error: "Gift card inválida" }

  const debit = amount > 0
  if (debit) {
    if (card.status !== "active") return { ok: false as const, error: "Gift card inválida o inactiva" }
    if (card.expires_at && new Date(card.expires_at) < new Date()) {
      return { ok: false as const, error: "Gift card vencida" }
    }
    if (roundMoney(Number(card.balance)) + 0.001 < amount) {
      return { ok: false as const, error: "Saldo insuficiente en la gift card" }
    }
  }

  const newBalance = roundMoney(Number(card.balance) - amount)
  const { error: updateError } = await supabase
    .from("gift_cards")
    .update({
      balance: newBalance,
      status: newBalance <= 0 ? "depleted" : "active",
      updated_at: new Date().toISOString(),
    })
    .eq("id", card.id)
  if (updateError) return { ok: false as const, error: updateError.message }

  const { error: redeemError } = await supabase.from("gift_card_redemptions").insert({
    gift_card_id: card.id,
    order_id: input.orderId,
    exchange_id: input.exchangeId,
    amount,
  })
  if (redeemError) return { ok: false as const, error: redeemError.message }

  return { ok: true as const, giftCardId: card.id as string }
}

export async function applyExchangeMoney(
  supabase: AdminClient,
  input: {
    orderId: string
    exchangeId: string
    delta: number
    method: ExchangeSettlementMethod
    customerAccountId?: string | null
    giftCardCode?: string | null
    createdBy?: string | null
    notes?: string | null
  }
): Promise<{ ok: true; giftCardId: string | null } | { ok: false; error: string }> {
  const delta = roundMoney(input.delta)
  if (Math.abs(delta) < 0.009 || input.method === "pending") {
    return { ok: true, giftCardId: null }
  }

  if (input.method === "account_credit") {
    if (!input.customerAccountId) {
      return { ok: false, error: "El pedido no tiene cuenta corriente" }
    }
    if (delta > 0) {
      const charged = await recordAccountCharge(supabase, {
        customerAccountId: input.customerAccountId,
        amount: delta,
        orderId: input.orderId,
        createdBy: input.createdBy,
        notes: input.notes || "Cargo por cambio de prenda",
      })
      if (!charged.ok) return { ok: false, error: charged.error }
    } else {
      const adjusted = await recordAccountAdjustment(supabase, {
        customerAccountId: input.customerAccountId,
        amount: Math.abs(delta),
        orderId: input.orderId,
        createdBy: input.createdBy,
        notes: input.notes || "Ajuste por cambio de prenda",
      })
      if (!adjusted.ok) return { ok: false, error: adjusted.error }
    }
    return { ok: true, giftCardId: null }
  }

  if (input.method === "gift_card") {
    return applyGiftCardToExchange(supabase, {
      code: input.giftCardCode || "",
      signedAmount: delta,
      orderId: input.orderId,
      exchangeId: input.exchangeId,
    })
  }

  return { ok: true, giftCardId: null }
}

export async function markExchangeSettled(
  supabase: AdminClient,
  exchangeId: string,
  extra?: { giftCardId?: string | null; settlementMethod?: ExchangeSettlementMethod }
) {
  const patch: Record<string, unknown> = {
    settlement_status: "settled" satisfies ExchangeSettlementStatus,
    settled_at: new Date().toISOString(),
  }
  if (extra?.giftCardId) patch.gift_card_id = extra.giftCardId
  if (extra?.settlementMethod) patch.settlement_method = extra.settlementMethod
  const { error } = await supabase.from("order_exchanges").update(patch).eq("id", exchangeId)
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export function mapExchangeRpcError(message: string) {
  if (message.includes("STOCK_INSUFFICIENT")) return { status: 400, error: "Stock insuficiente en la prenda nueva" }
  if (message.includes("INVALID_QTY")) return { status: 400, error: "Cantidad inválida para el cambio" }
  if (message.includes("SAME_ITEM")) return { status: 400, error: "Elegí otro talle o color" }
  if (message.includes("ORDER_CANCELLED")) return { status: 400, error: "No se puede cambiar un pedido cancelado" }
  if (message.includes("ORDER_STOCK_RESTORED")) return { status: 400, error: "El stock de este pedido ya se restauró" }
  if (message.includes("ITEM_NOT_FOUND") || message.includes("ORDER_NOT_FOUND")) {
    return { status: 404, error: "No se encontró el ítem del pedido" }
  }
  if (message.includes("PRICE_ABOVE_CATALOG")) return { status: 400, error: "El precio no coincide con el catálogo" }
  if (message.includes("SIZE_NOT_FOUND") || message.includes("SIZE_REQUIRED")) {
    return { status: 400, error: "Elegí un talle" }
  }
  return { status: 500, error: "No se pudo registrar el cambio" }
}
