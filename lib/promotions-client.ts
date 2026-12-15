export {
  EMPTY_PROMOS,
  bundleBadgeLabel,
  bundleHint,
  computeDiscountedPrice,
  expandPricedLines,
  getDiscountedPrice,
  productOffer,
  promotionBannerText,
  quoteCart,
  type ActivePromotionsResponse,
  type BundlePromo,
  type CartQuote,
  type ProductOffer,
  type UnitPromo,
} from "@/lib/promotions-pricing"

export type ActivePromo = import("@/lib/promotions-pricing").UnitPromo
