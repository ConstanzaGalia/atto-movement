import { test } from "node:test"
import assert from "node:assert/strict"
import {
  expandPricedLines,
  productOffer,
  quoteCart,
  type ActivePromotionsResponse,
  type BundlePromo,
  type UnitPromo,
} from "./promotions-pricing.ts"

const opportunity: UnitPromo = {
  name: "Oportunidades",
  discount_type: "percentage",
  discount_value: 20,
}

const siteWide3x2: BundlePromo = {
  id: "site-3x2",
  name: "3x2 toda la web",
  buy_quantity: 3,
  discounted_quantity: 1,
  discount_value: 100,
  product_ids: null,
}

function promos(overrides: Partial<ActivePromotionsResponse> = {}): ActivePromotionsResponse {
  return {
    siteWide: null,
    siteWideUnits: [],
    byProduct: {},
    bundles: [],
    ...overrides,
  }
}

test("tres oportunidades + 3x2 web pagan el %; ninguna sale gratis", () => {
  const data = promos({
    byProduct: {
      a: [opportunity],
      b: [opportunity],
      c: [opportunity],
    },
    bundles: [siteWide3x2],
  })
  const quote = quoteCart(data, [
    { key: "a", productId: "a", unitPrice: 10000, quantity: 1 },
    { key: "b", productId: "b", unitPrice: 10000, quantity: 1 },
    { key: "c", productId: "c", unitPrice: 10000, quantity: 1 },
  ])
  assert.equal(quote.appliedBundle, null)
  assert.equal(quote.subtotal, 24000)
  for (const line of quote.lines) {
    assert.equal(line.chargeTotal, 8000)
    assert.equal(line.uiLabel, "Oportunidades")
  }
})

test("carrito mixto: 3x2 solo en regulares; la oportunidad conserva su %", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [siteWide3x2],
  })
  const quote = quoteCart(data, [
    { key: "r1", productId: "r1", unitPrice: 10000, quantity: 1 },
    { key: "r2", productId: "r2", unitPrice: 10000, quantity: 1 },
    { key: "r3", productId: "r3", unitPrice: 10000, quantity: 1 },
    { key: "opp", productId: "opp", unitPrice: 10000, quantity: 1 },
  ])
  assert.equal(quote.appliedBundle?.id, "site-3x2")
  assert.equal(quote.subtotal, 28000)
  const opportunityLine = quote.lines.find((line) => line.key === "opp")
  assert.equal(opportunityLine?.chargeTotal, 8000)
  assert.equal(opportunityLine?.uiLabel, "Oportunidades")
  const regularTotal = quote.lines
    .filter((line) => line.key !== "opp")
    .reduce((sum, line) => sum + line.chargeTotal, 0)
  assert.equal(regularTotal, 20000)
})

test("2 regulares + 1 oportunidad no arman el 3x2 web", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [siteWide3x2],
  })
  const quote = quoteCart(data, [
    { key: "r1", productId: "r1", unitPrice: 10000, quantity: 1 },
    { key: "r2", productId: "r2", unitPrice: 10000, quantity: 1 },
    { key: "opp", productId: "opp", unitPrice: 10000, quantity: 1 },
  ])
  assert.equal(quote.appliedBundle, null)
  assert.equal(quote.subtotal, 28000)
  assert.equal(quote.lines.find((line) => line.key === "opp")?.chargeTotal, 8000)
})

test("productOffer de una oportunidad no muestra el 3x2 de toda la web", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [siteWide3x2],
  })
  const offer = productOffer(data, "opp", 10000)
  assert.equal(offer.finalPrice, 8000)
  assert.equal(offer.saleLabel, "Oportunidades")
  assert.equal(offer.bundleLabel, null)
})

test("productOffer de un regular sí muestra el 3x2 de toda la web", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [siteWide3x2],
  })
  const offer = productOffer(data, "regular", 10000)
  assert.equal(offer.finalPrice, 10000)
  assert.equal(offer.saleLabel, null)
  assert.equal(offer.bundleLabel, "3x2")
})

test("un 3x2 de productos específicos sí incluye una prenda de oportunidades", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [
      {
        id: "specific-3x2",
        name: "3x2 seleccionadas",
        buy_quantity: 3,
        discounted_quantity: 1,
        discount_value: 100,
        product_ids: ["opp", "other"],
      },
    ],
  })
  const quote = quoteCart(data, [
    { key: "opp", productId: "opp", unitPrice: 10000, quantity: 3 },
  ])
  assert.equal(quote.appliedBundle?.id, "specific-3x2")
  assert.equal(quote.subtotal, 20000)
  const offer = productOffer(data, "opp", 10000)
  assert.equal(offer.saleLabel, "Oportunidades")
  assert.equal(offer.bundleLabel, "3x2")
})

test("expandPricedLines cobra oportunidades sin meterlas en el 3x2 web", () => {
  const data = promos({
    byProduct: { opp: [opportunity] },
    bundles: [siteWide3x2],
  })
  const { subtotal, quote } = expandPricedLines(
    [
      {
        key: "r1",
        productId: "r1",
        productName: "Regular 1",
        catalogPrice: 10000,
        quantity: 1,
        variantId: null,
        variantColor: null,
        variantSizeId: null,
        variantSize: null,
      },
      {
        key: "r2",
        productId: "r2",
        productName: "Regular 2",
        catalogPrice: 10000,
        quantity: 1,
        variantId: null,
        variantColor: null,
        variantSizeId: null,
        variantSize: null,
      },
      {
        key: "opp",
        productId: "opp",
        productName: "Oportunidad",
        catalogPrice: 10000,
        quantity: 1,
        variantId: null,
        variantColor: null,
        variantSizeId: null,
        variantSize: null,
      },
    ],
    data
  )
  assert.equal(quote.appliedBundle, null)
  assert.equal(quote.subtotal, 28000)
  assert.equal(subtotal, quote.subtotal)
})
