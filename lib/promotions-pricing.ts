export type DiscountType = "percentage" | "fixed"

export type UnitPromo = {
  name: string
  discount_type: DiscountType
  discount_value: number
}

export type BundlePromo = {
  id: string
  name: string
  buy_quantity: number
  discounted_quantity: number
  /** Percent off the cheapest units. 100 means those units are free. */
  discount_value: number
  /** null = every product on the site */
  product_ids: string[] | null
}

export type ActivePromotionsResponse = {
  siteWide: UnitPromo | null
  siteWideUnits: UnitPromo[]
  byProduct: Record<string, UnitPromo[]>
  bundles: BundlePromo[]
}

export const EMPTY_PROMOS: ActivePromotionsResponse = {
  siteWide: null,
  siteWideUnits: [],
  byProduct: {},
  bundles: [],
}

export type CartLineInput = {
  key: string
  productId: string
  unitPrice: number
  quantity: number
}

export type PricePortion = {
  quantity: number
  unitPrice: number
  /** Set only on the slice that received the quantity deal. */
  label: string | null
}

export type QuotedLine = {
  key: string
  portions: PricePortion[]
  chargeTotal: number
  listTotal: number
  uiLabel: string | null
}

export type CartQuote = {
  lines: QuotedLine[]
  subtotal: number
  appliedBundle: BundlePromo | null
  /** Units still needed to unlock the next group. */
  hint: string | null
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function computeDiscountedPrice(
  discountType: DiscountType,
  discountValue: number,
  basePrice: number
): number {
  if (discountType === "percentage") {
    return roundMoney(Math.max(0, basePrice * (1 - discountValue / 100)))
  }
  return roundMoney(Math.max(0, basePrice - discountValue))
}

function unitPromosFor(data: ActivePromotionsResponse, productId: string): UnitPromo[] {
  const site = data.siteWideUnits?.length
    ? data.siteWideUnits
    : data.siteWide
      ? [data.siteWide]
      : []
  return [...site, ...(data.byProduct?.[productId] ?? [])]
}

export function getDiscountedPrice(
  data: ActivePromotionsResponse,
  productId: string,
  basePrice: number
): { finalPrice: number; label: string | null } {
  const candidates: { price: number; name: string }[] = []
  for (const promo of unitPromosFor(data, productId)) {
    candidates.push({
      price: computeDiscountedPrice(promo.discount_type, promo.discount_value, basePrice),
      name: promo.name,
    })
  }
  if (candidates.length === 0) return { finalPrice: basePrice, label: null }
  const best = candidates.reduce((a, b) => (a.price <= b.price ? a : b))
  return {
    finalPrice: best.price,
    label: best.price < basePrice - 0.001 ? best.name : null,
  }
}

function formatPct(value: number): string {
  const rounded = roundMoney(value)
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

export function bundleBadgeLabel(promo: Pick<BundlePromo, "buy_quantity" | "discounted_quantity" | "discount_value">): string {
  const n = promo.buy_quantity
  const m = promo.discounted_quantity
  const free = promo.discount_value >= 99.995
  if (free && m === 1 && n === 2) return "2x1"
  if (free && m === 1 && n === 3) return "3x2"
  if (free && m === 1) return `${n}x${n - 1}`
  if (free) return `${m} gratis c/${n}`
  if (m === 1 && n === 2) return `2da al ${formatPct(promo.discount_value)}%`
  if (m === 1) return `más barata al ${formatPct(promo.discount_value)}%`
  return `${m} al ${formatPct(promo.discount_value)}% c/${n}`
}

export function bundleBenefit(promo: Pick<BundlePromo, "buy_quantity" | "discounted_quantity" | "discount_value">): string {
  const n = promo.buy_quantity
  const m = promo.discounted_quantity
  const free = promo.discount_value >= 99.995
  if (free && m === 1) return "la más barata sale gratis"
  if (free) return `las ${m} más baratas salen gratis`
  if (m === 1) return `la más barata tiene ${formatPct(promo.discount_value)}% off`
  return `las ${m} más baratas tienen ${formatPct(promo.discount_value)}% off`
}

export function bundleHint(promo: Pick<BundlePromo, "buy_quantity" | "discounted_quantity" | "discount_value">): string {
  return `En el carrito, cada ${promo.buy_quantity} prendas, ${bundleBenefit(promo)}.`
}

export type ProductOffer = {
  finalPrice: number
  saleLabel: string | null
  bundleLabel: string | null
  bundleHint: string | null
  bundleName: string | null
}

function hasProductUnitPromo(data: ActivePromotionsResponse, productId: string): boolean {
  return Boolean(data.byProduct?.[productId]?.length)
}

/** Site-wide 2x1/3x2 never includes SKUs that already have a product-specific unit discount. */
function bundleApplies(data: ActivePromotionsResponse, promo: BundlePromo, productId: string): boolean {
  if (promo.product_ids === null) {
    return !hasProductUnitPromo(data, productId)
  }
  return promo.product_ids.includes(productId)
}

export function bundlesForProduct(data: ActivePromotionsResponse, productId: string): BundlePromo[] {
  return (data.bundles ?? []).filter((promo) => bundleApplies(data, promo, productId))
}

export function productOffer(
  data: ActivePromotionsResponse,
  productId: string,
  basePrice: number
): ProductOffer {
  const priced = getDiscountedPrice(data, productId, basePrice)
  const matches = bundlesForProduct(data, productId)
  const chosen = matches.find((promo) => promo.product_ids !== null) ?? matches[0] ?? null
  return {
    finalPrice: priced.finalPrice,
    saleLabel: priced.label,
    bundleLabel: chosen ? bundleBadgeLabel(chosen) : null,
    bundleHint: chosen ? bundleHint(chosen) : null,
    bundleName: chosen?.name ?? null,
  }
}

export function promotionBannerText(data: ActivePromotionsResponse | null | undefined): string | null {
  if (!data) return null
  const names: string[] = []
  const push = (name: string) => {
    const clean = name.trim()
    if (clean && !names.includes(clean)) names.push(clean)
  }
  for (const promo of data.siteWideUnits ?? []) push(promo.name)
  if (!(data.siteWideUnits?.length) && data.siteWide) push(data.siteWide.name)
  for (const list of Object.values(data.byProduct ?? {})) {
    for (const promo of list) push(promo.name)
  }
  for (const promo of data.bundles ?? []) {
    const badge = bundleBadgeLabel(promo)
    push(promo.name.toLowerCase().includes(badge.toLowerCase()) ? promo.name : `${promo.name} (${badge})`)
  }
  return names.length > 0 ? names.join(" · ") : null
}

function sameMoney(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.001
}

type AllocatedUnit = { key: string; unitPrice: number; discounted: boolean }

function allocateBundle(units: { key: string; price: number }[], promo: BundlePromo): AllocatedUnit[] {
  const indexed = units.map((unit, index) => ({ ...unit, index }))
  indexed.sort((a, b) => a.price - b.price || a.index - b.index)
  const discountedCount = Math.floor(indexed.length / promo.buy_quantity) * promo.discounted_quantity
  const rate = Math.min(100, Math.max(0, promo.discount_value)) / 100
  return indexed.map((unit, rank) => ({
    key: unit.key,
    discounted: rank < discountedCount,
    unitPrice: rank < discountedCount ? roundMoney(unit.price * (1 - rate)) : roundMoney(unit.price),
  }))
}

function lineCharge(units: AllocatedUnit[], key: string): { charge: number; fullQty: number; discountedQty: number; fullUnit: number; discountedUnit: number } {
  let charge = 0
  let fullQty = 0
  let discountedQty = 0
  let fullUnit = 0
  let discountedUnit = 0
  for (const unit of units) {
    if (unit.key !== key) continue
    charge = roundMoney(charge + unit.unitPrice)
    if (unit.discounted) {
      discountedQty += 1
      discountedUnit = unit.unitPrice
    } else {
      fullQty += 1
      fullUnit = unit.unitPrice
    }
  }
  return { charge, fullQty, discountedQty, fullUnit, discountedUnit }
}

function progressHint(promo: BundlePromo, eligibleQty: number): string | null {
  if (eligibleQty <= 0) return null
  const remainder = eligibleQty % promo.buy_quantity
  if (remainder === 0) return null
  const missing = promo.buy_quantity - remainder
  const noun = missing === 1 ? "prenda" : "prendas"
  return `Sumá ${missing} ${noun} y ${bundleBenefit(promo)}.`
}

export function quoteCart(
  data: ActivePromotionsResponse,
  lines: CartLineInput[],
  options?: { hints?: boolean }
): CartQuote {
  const normalized = lines.map((line) => ({
    ...line,
    quantity: Math.max(0, Math.floor(line.quantity)),
    unitPrice: roundMoney(Math.max(0, line.unitPrice)),
  }))

  const unitPriceOf = (line: CartLineInput) =>
    getDiscountedPrice(data, line.productId, line.unitPrice).finalPrice
  const saleLabelOf = (line: CartLineInput) =>
    getDiscountedPrice(data, line.productId, line.unitPrice).label

  const baseline = roundMoney(
    normalized.reduce((sum, line) => sum + roundMoney(unitPriceOf(line) * line.quantity), 0)
  )

  let bestBundle: BundlePromo | null = null
  let bestTotal = baseline
  let bestUnits: AllocatedUnit[] | null = null

  for (const promo of data.bundles ?? []) {
    const eligible = normalized.filter((line) => line.quantity > 0 && bundleApplies(data, promo, line.productId))
    const expanded: { key: string; price: number }[] = []
    for (const line of eligible) {
      for (let i = 0; i < line.quantity; i += 1) {
        expanded.push({ key: line.key, price: line.unitPrice })
      }
    }
    if (expanded.length === 0) continue
    const allocated = allocateBundle(expanded, promo)
    let total = 0
    for (const line of normalized) {
      if (line.quantity < 1) continue
      if (bundleApplies(data, promo, line.productId)) {
        total += lineCharge(allocated, line.key).charge
      } else {
        total += roundMoney(unitPriceOf(line) * line.quantity)
      }
    }
    total = roundMoney(total)
    if (total < bestTotal - 0.009) {
      bestTotal = total
      bestBundle = promo
      bestUnits = allocated
    }
  }

  const quoted: QuotedLine[] = normalized.map((line) => {
    const listTotal = roundMoney(line.unitPrice * line.quantity)
    const saleLabel = saleLabelOf(line)
    if (!bestBundle || !bestUnits || !bundleApplies(data, bestBundle, line.productId)) {
      const unit = unitPriceOf(line)
      const chargeTotal = roundMoney(unit * line.quantity)
      return {
        key: line.key,
        portions: line.quantity > 0 ? [{ quantity: line.quantity, unitPrice: unit, label: null }] : [],
        chargeTotal,
        listTotal,
        uiLabel: saleLabel,
      }
    }

    const split = lineCharge(bestUnits, line.key)
    const badge = bundleBadgeLabel(bestBundle)
    const portions: PricePortion[] = []
    if (split.fullQty > 0) {
      portions.push({ quantity: split.fullQty, unitPrice: split.fullUnit, label: null })
    }
    if (split.discountedQty > 0 && split.fullQty > 0 && sameMoney(split.discountedUnit, split.fullUnit)) {
      portions[0].quantity += split.discountedQty
    } else if (split.discountedQty > 0) {
      portions.push({
        quantity: split.discountedQty,
        unitPrice: split.discountedUnit,
        label: badge,
      })
    }
    return {
      key: line.key,
      portions,
      chargeTotal: split.charge,
      listTotal,
      uiLabel: split.discountedQty > 0 ? badge : null,
    }
  })

  const subtotal = roundMoney(quoted.reduce((sum, line) => sum + line.chargeTotal, 0))

  let hint: string | null = null
  if (options?.hints !== false) {
    const hintCandidates = (data.bundles ?? []).filter((promo) =>
      normalized.some((line) => line.quantity > 0 && bundleApplies(data, promo, line.productId))
    )
    for (const promo of hintCandidates) {
      const eligible = normalized.filter((line) => line.quantity > 0 && bundleApplies(data, promo, line.productId))
      const eligibleQty = eligible.reduce((sum, line) => sum + line.quantity, 0)
      const text = progressHint(promo, eligibleQty)
      if (!text) continue
      if (bestBundle?.id === promo.id) {
        hint = text
        break
      }
      const missing = promo.buy_quantity - (eligibleQty % promo.buy_quantity)
      const cheapest = Math.min(...eligible.map((line) => line.unitPrice))
      const sampleId = eligible[0]?.productId
      if (!sampleId) continue
      const simulated = quoteCart(
        data,
        [
          ...normalized,
          { key: "__hint__", productId: sampleId, unitPrice: cheapest, quantity: missing },
        ],
        { hints: false }
      )
      if (simulated.appliedBundle?.id === promo.id) {
        hint = text
        break
      }
    }
  }

  return { lines: quoted, subtotal, appliedBundle: bestBundle, hint }
}

export type CatalogOrderLine = {
  key: string
  productId: string
  productName: string
  catalogPrice: number
  quantity: number
  variantId: string | null
  variantColor: string | null
  variantSizeId: string | null
  variantSize: string | null
}

export type OrderItemPayload = {
  product_id: string
  product_name: string
  product_price: number
  quantity: number
  variant_id: string | null
  variant_color: string | null
  variant_size_id: string | null
  variant_size: string | null
}

export function expandPricedLines(
  lines: CatalogOrderLine[],
  promos: ActivePromotionsResponse
): { items: OrderItemPayload[]; subtotal: number; quote: CartQuote } {
  const quote = quoteCart(
    promos,
    lines.map((line) => ({
      key: line.key,
      productId: line.productId,
      unitPrice: line.catalogPrice,
      quantity: line.quantity,
    }))
  )
  const items: OrderItemPayload[] = []
  for (const line of lines) {
    const quoted = quote.lines.find((entry) => entry.key === line.key)
    const portions = quoted?.portions ?? [
      { quantity: line.quantity, unitPrice: roundMoney(line.catalogPrice), label: null },
    ]
    for (const portion of portions) {
      if (portion.quantity < 1) continue
      items.push({
        product_id: line.productId,
        product_name: portion.label ? `${line.productName} · ${portion.label}` : line.productName,
        product_price: portion.unitPrice,
        quantity: portion.quantity,
        variant_id: line.variantId,
        variant_color: line.variantColor,
        variant_size_id: line.variantSizeId,
        variant_size: line.variantSize,
      })
    }
  }
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + roundMoney(item.product_price * item.quantity), 0)
  )
  return { items, subtotal, quote }
}
