import { test } from "node:test"
import assert from "node:assert/strict"
import { EMPTY_PROMOS, type ActivePromotionsResponse, type UnitPromo } from "./promotions-pricing.ts"
import { quoteExchange, remainingQuantity, settlementStatusFor } from "./exchanges.ts"

const opportunity: UnitPromo = {
  name: "Oportunidades",
  discount_type: "percentage",
  discount_value: 20,
}

function promos(overrides: Partial<ActivePromotionsResponse> = {}): ActivePromotionsResponse {
  return { ...EMPTY_PROMOS, ...overrides }
}

test("crédito usa lo pagado en promo, no la lista de hoy", () => {
  const quote = quoteExchange({
    paidUnitPrice: 24000,
    quantity: 1,
    catalogPrice: 30000,
    productId: "shirt",
    promos: EMPTY_PROMOS,
  })
  assert.equal(quote.creditUnit, 24000)
  assert.equal(quote.creditTotal, 24000)
  assert.equal(quote.chargeUnit, 30000)
  assert.equal(quote.delta, 6000)
})

test("la prenda nueva toma la promo unitaria de hoy, no la lista", () => {
  const quote = quoteExchange({
    paidUnitPrice: 30000,
    quantity: 1,
    catalogPrice: 40000,
    productId: "opp",
    promos: promos({ byProduct: { opp: [opportunity] } }),
  })
  assert.equal(quote.chargeUnit, 32000)
  assert.equal(quote.chargeLabel, "Oportunidades")
  assert.equal(quote.delta, 2000)
})

test("mismo precio queda en cero", () => {
  const quote = quoteExchange({
    paidUnitPrice: 42900,
    quantity: 1,
    catalogPrice: 42900,
    productId: "same",
    promos: EMPTY_PROMOS,
  })
  assert.equal(quote.delta, 0)
  assert.equal(settlementStatusFor(quote.delta, "transfer"), "settled")
})

test("porción 2x1 a $0 no acredita lista", () => {
  const quote = quoteExchange({
    paidUnitPrice: 0,
    quantity: 1,
    catalogPrice: 44900,
    productId: "free",
    promos: EMPTY_PROMOS,
  })
  assert.equal(quote.creditTotal, 0)
  assert.equal(quote.chargeTotal, 44900)
  assert.equal(quote.delta, 44900)
})

test("qty parcial de una línea con 2 unidades", () => {
  assert.equal(remainingQuantity(2, 0), 2)
  const quote = quoteExchange({
    paidUnitPrice: 20000,
    quantity: 1,
    catalogPrice: 25000,
    productId: "two",
    promos: EMPTY_PROMOS,
  })
  assert.equal(quote.creditTotal, 20000)
  assert.equal(quote.chargeTotal, 25000)
  assert.equal(quote.delta, 5000)
  assert.equal(remainingQuantity(2, 1), 1)
})
