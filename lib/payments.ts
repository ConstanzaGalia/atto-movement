export const SETTLEMENT_METHODS = ["transfer", "mercadopago", "cash"] as const

export type SettlementMethod = (typeof SETTLEMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  transfer: "Transferencia",
  mercadopago: "Mercado Pago",
  cash: "Efectivo",
  account_credit: "Cuenta corriente",
  gift_card: "Gift card",
  mixed: "Mixto",
  unknown: "Sin método",
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid: "Sin pagar",
  awaiting_transfer: "Espera transfer",
  paid: "Pagado",
  refunded: "Reembolsado",
  on_account: "Cta. cte.",
}

const METHOD_SORT = [
  "transfer",
  "mercadopago",
  "cash",
  "account_credit",
  "gift_card",
  "mixed",
  "unknown",
]

export function isSettlementMethod(value: string | null | undefined): value is SettlementMethod {
  return value === "transfer" || value === "mercadopago" || value === "cash"
}

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return PAYMENT_METHOD_LABELS.transfer
  return PAYMENT_METHOD_LABELS[method] || method
}

export function paymentStatusLabel(status: string | null | undefined): string {
  if (!status) return PAYMENT_STATUS_LABELS.awaiting_transfer
  return PAYMENT_STATUS_LABELS[status] || status
}

/** Cómo se cerró el pedido. Si hay gift card parcial, se nombra junto al método base. */
export function orderPaymentLabel(
  method: string | null | undefined,
  giftCardAmount?: number | null
): string {
  const gift = Number(giftCardAmount || 0)
  if (gift > 0 && method !== "gift_card" && method !== "mixed") {
    return `${paymentMethodLabel(method)} + gift card`
  }
  return paymentMethodLabel(method)
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

export type OrderMoney = {
  total_amount: number
  gift_card_amount?: number | null
  payment_method?: string | null
  settlement_method?: string | null
  settled_via?: string | null
}

function addAmount(map: Map<string, number>, method: string, amount: number) {
  const value = roundMoney(amount)
  if (value <= 0) return
  map.set(method, roundMoney((map.get(method) || 0) + value))
}

function giftAndRest(order: OrderMoney) {
  const total = roundMoney(Number(order.total_amount) || 0)
  const gift = roundMoney(Math.min(Math.max(Number(order.gift_card_amount || 0), 0), Math.max(total, 0)))
  const rest = roundMoney(total - gift)
  return { total, gift, rest }
}

/** Ventas pagadas: la gift card va a su fila y el resto al método con el que se armó el pedido. */
export function splitOrderSale(order: OrderMoney, map: Map<string, number>) {
  const { total, gift, rest } = giftAndRest(order)
  if (order.payment_method === "gift_card" || rest <= 0) {
    addAmount(map, "gift_card", total)
    return
  }
  addAmount(map, "gift_card", gift)
  addAmount(map, order.payment_method || "transfer", rest)
}

/**
 * Dinero entrado por el pedido.
 * La gift card cuenta aparte.
 * El resto usa el instrumento con el que se cobró.
 * Si el cobro fue un pago de cuenta corriente, el resto no se suma acá:
 * entra por el movimiento de la cuenta, para no contarlo dos veces.
 */
export function splitOrderCollection(order: OrderMoney, map: Map<string, number>) {
  const { total, gift, rest } = giftAndRest(order)
  if (order.payment_method === "gift_card" || order.settled_via === "gift_card") {
    addAmount(map, "gift_card", total)
    return
  }
  addAmount(map, "gift_card", gift)
  if (rest <= 0) return
  if (order.settled_via === "account") return
  if (order.payment_method === "account_credit" && !isSettlementMethod(order.settlement_method)) return

  if (isSettlementMethod(order.settlement_method)) {
    addAmount(map, order.settlement_method, rest)
    return
  }
  if (isSettlementMethod(order.payment_method)) {
    addAmount(map, order.payment_method, rest)
    return
  }
  addAmount(map, order.payment_method || "unknown", rest)
}

export function addCreditCollection(
  map: Map<string, number>,
  paymentMethod: string | null | undefined,
  amount: number
) {
  const method = isSettlementMethod(paymentMethod) ? paymentMethod : "unknown"
  addAmount(map, method, amount)
}

export function addCollectionAmount(
  map: Map<string, number>,
  method: string | null | undefined,
  amount: number
) {
  const key = method && method in PAYMENT_METHOD_LABELS ? method : "unknown"
  addAmount(map, key, amount)
}

export function sortedMoneyRows(map: Map<string, number>) {
  return Array.from(map.entries())
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => {
      const ai = METHOD_SORT.indexOf(a[0])
      const bi = METHOD_SORT.indexOf(b[0])
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a[0].localeCompare(b[0])
    })
    .map(([method, amount]) => ({
      method,
      label: paymentMethodLabel(method),
      amount,
    }))
}
