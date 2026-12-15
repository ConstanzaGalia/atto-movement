import type { SupabaseClient } from "@supabase/supabase-js"
import {
  computeDiscountedPrice,
  type ActivePromotionsResponse,
  type BundlePromo,
  type DiscountType,
  type UnitPromo,
} from "@/lib/promotions-pricing"

export type PromotionResult = {
  discountedPrice: number
  promotionName: string | null
}

type PromoRow = {
  id: string
  name: string
  type: string
  mechanic: string | null
  discount_type: string
  discount_value: number | string
  buy_quantity: number | null
  discounted_quantity: number | null
  starts_at: string | null
  ends_at: string | null
}

function isLive(row: PromoRow, nowMs: number): boolean {
  const start = row.starts_at ? new Date(row.starts_at).getTime() : 0
  const end = row.ends_at ? new Date(row.ends_at).getTime() : null
  const oneDayMs = 24 * 60 * 60 * 1000
  if (nowMs < start && start - nowMs > oneDayMs) return false
  if (end !== null && nowMs > end) return false
  return true
}

function asUnit(row: PromoRow): UnitPromo {
  return {
    name: row.name,
    discount_type: row.discount_type === "fixed" ? "fixed" : "percentage",
    discount_value: Number(row.discount_value),
  }
}

function asBundle(row: PromoRow, productIds: string[] | null): BundlePromo | null {
  const buy = Number(row.buy_quantity)
  const discounted = Number(row.discounted_quantity)
  const value = Number(row.discount_value)
  if (!Number.isInteger(buy) || buy < 2) return null
  if (!Number.isInteger(discounted) || discounted < 1 || discounted >= buy) return null
  if (!Number.isFinite(value) || value < 0 || value > 100) return null
  return {
    id: row.id,
    name: row.name,
    buy_quantity: buy,
    discounted_quantity: discounted,
    discount_value: value,
    product_ids: productIds,
  }
}

export async function fetchActivePromotions(
  supabase: SupabaseClient
): Promise<ActivePromotionsResponse> {
  const empty: ActivePromotionsResponse = {
    siteWide: null,
    siteWideUnits: [],
    byProduct: {},
    bundles: [],
  }

  const fullSelect =
    "id, name, type, mechanic, discount_type, discount_value, buy_quantity, discounted_quantity, starts_at, ends_at"
  const legacySelect = "id, name, type, discount_type, discount_value, starts_at, ends_at"

  const full = await supabase.from("promotions").select(fullSelect).eq("is_active", true)
  let rows: PromoRow[] = []
  if (full.error) {
    const legacy = await supabase.from("promotions").select(legacySelect).eq("is_active", true)
    if (legacy.error || !legacy.data?.length) return empty
    rows = legacy.data.map((row) => ({
      ...row,
      mechanic: "unit",
      buy_quantity: null,
      discounted_quantity: null,
    }))
  } else if (!full.data?.length) {
    return empty
  } else {
    rows = full.data as PromoRow[]
  }

  const nowMs = Date.now()
  const promos = rows.filter((row) => isLive(row, nowMs))
  if (!promos.length) return empty

  const productSpecificIds = promos.filter((row) => row.type === "product_specific").map((row) => row.id)
  const productsByPromo = new Map<string, string[]>()
  if (productSpecificIds.length > 0) {
    const { data: links } = await supabase
      .from("promotion_products")
      .select("promotion_id, product_id")
      .in("promotion_id", productSpecificIds)
    for (const link of links ?? []) {
      const list = productsByPromo.get(link.promotion_id) ?? []
      list.push(link.product_id)
      productsByPromo.set(link.promotion_id, list)
    }
  }

  const siteWideUnits: UnitPromo[] = []
  const byProduct: Record<string, UnitPromo[]> = {}
  const bundles: BundlePromo[] = []

  for (const row of promos) {
    const mechanic = row.mechanic === "bundle" ? "bundle" : "unit"
    if (mechanic === "bundle") {
      const ids = row.type === "product_specific" ? productsByPromo.get(row.id) ?? [] : null
      if (row.type === "product_specific" && ids?.length === 0) continue
      const bundle = asBundle(row, ids)
      if (bundle) bundles.push(bundle)
      continue
    }

    const unit = asUnit(row)
    if (row.type === "site_wide") {
      siteWideUnits.push(unit)
      continue
    }
    for (const productId of productsByPromo.get(row.id) ?? []) {
      if (!byProduct[productId]) byProduct[productId] = []
      byProduct[productId].push(unit)
    }
  }

  return {
    siteWide: siteWideUnits[0] ?? null,
    siteWideUnits,
    byProduct,
    bundles,
  }
}

/**
 * Best unit discount for one product. Quantity deals are applied on the cart, not here.
 */
export async function getApplicableDiscount(
  supabase: SupabaseClient,
  productId: string,
  basePrice: number
): Promise<PromotionResult> {
  const promos = await fetchActivePromotions(supabase)
  const candidates = [
    ...promos.siteWideUnits,
    ...(promos.byProduct[productId] ?? []),
  ]
  let bestPrice = basePrice
  let bestName: string | null = null
  for (const promo of candidates) {
    const finalPrice = computeDiscountedPrice(
      promo.discount_type as DiscountType,
      promo.discount_value,
      basePrice
    )
    if (finalPrice < bestPrice) {
      bestPrice = finalPrice
      bestName = promo.name
    }
  }
  return { discountedPrice: bestPrice, promotionName: bestName }
}

export { computeDiscountedPrice }
