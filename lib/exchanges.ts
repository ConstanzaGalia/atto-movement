import {
  getDiscountedPrice,
  roundMoney,
  type ActivePromotionsResponse,
} from "./promotions-pricing.ts"

export const EXCHANGE_SETTLEMENT_METHODS = [
  "transfer",
  "mercadopago",
  "cash",
  "account_credit",
  "gift_card",
  "pending",
] as const

export type ExchangeSettlementMethod = (typeof EXCHANGE_SETTLEMENT_METHODS)[number]

export const EXCHANGE_SETTLEMENT_STATUSES = ["settled", "pending_collect", "pending_refund"] as const

export type ExchangeSettlementStatus = (typeof EXCHANGE_SETTLEMENT_STATUSES)[number]

export const EXCHANGE_METHOD_LABELS: Record<ExchangeSettlementMethod, string> = {
  transfer: "Transferencia",
  mercadopago: "Mercado Pago",
  cash: "Efectivo",
  account_credit: "Cuenta corriente",
  gift_card: "Gift card",
  pending: "Pendiente",
}

export type ExchangeQuote = {
  quantity: number
  creditUnit: number
  creditTotal: number
  catalogPrice: number
  chargeUnit: number
  chargeTotal: number
  chargeLabel: string | null
  delta: number
}

export function remainingQuantity(quantity: number, quantityExchanged?: number | null): number {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0))
  const exchanged = Math.max(0, Math.floor(Number(quantityExchanged) || 0))
  return Math.max(0, qty - exchanged)
}

export function isExchangeSettlementMethod(value: string | null | undefined): value is ExchangeSettlementMethod {
  return EXCHANGE_SETTLEMENT_METHODS.includes(value as ExchangeSettlementMethod)
}

export function quoteExchange(input: {
  paidUnitPrice: number
  quantity: number
  catalogPrice: number
  productId: string
  promos: ActivePromotionsResponse
}): ExchangeQuote {
  const quantity = Math.max(0, Math.floor(input.quantity))
  const creditUnit = roundMoney(Math.max(0, Number(input.paidUnitPrice) || 0))
  const catalogPrice = roundMoney(Math.max(0, Number(input.catalogPrice) || 0))
  const priced = getDiscountedPrice(input.promos, input.productId, catalogPrice)
  const chargeUnit = roundMoney(priced.finalPrice)
  const creditTotal = roundMoney(creditUnit * quantity)
  const chargeTotal = roundMoney(chargeUnit * quantity)
  return {
    quantity,
    creditUnit,
    creditTotal,
    catalogPrice,
    chargeUnit,
    chargeTotal,
    chargeLabel: priced.label,
    delta: roundMoney(chargeTotal - creditTotal),
  }
}

export function replacementProductName(productName: string, chargeLabel: string | null): string {
  const name = productName.trim() || "producto"
  if (!chargeLabel) return name
  return `${name} · ${chargeLabel}`
}

export function settlementStatusFor(delta: number, method: ExchangeSettlementMethod): ExchangeSettlementStatus {
  if (Math.abs(roundMoney(delta)) < 0.009) return "settled"
  if (method === "pending") return delta > 0 ? "pending_collect" : "pending_refund"
  if (method === "account_credit" || method === "gift_card") {
    return delta > 0 ? "pending_collect" : "pending_refund"
  }
  return "settled"
}

export function needsMoneyStep(delta: number, method: ExchangeSettlementMethod): boolean {
  if (Math.abs(roundMoney(delta)) < 0.009) return false
  return method === "account_credit" || method === "gift_card"
}
