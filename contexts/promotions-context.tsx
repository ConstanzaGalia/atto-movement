"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import {
  EMPTY_PROMOS,
  getDiscountedPrice as getDiscountedPriceFn,
  productOffer as productOfferFn,
  promotionBannerText,
  quoteCart as quoteCartFn,
  type ActivePromotionsResponse,
  type CartLineInput,
  type CartQuote,
  type ProductOffer,
} from "@/lib/promotions-pricing"

type PromotionsContextValue = {
  data: ActivePromotionsResponse | null
  loading: boolean
  bannerText: string | null
  getDiscountedPrice: (productId: string, basePrice: number) => {
    finalPrice: number
    label: string | null
  }
  getOffer: (productId: string, basePrice: number) => ProductOffer
  quoteCart: (lines: CartLineInput[]) => CartQuote
}

const PromotionsContext = createContext<PromotionsContextValue | null>(null)

function normalizePromos(json: unknown): ActivePromotionsResponse {
  if (!json || typeof json !== "object") return EMPTY_PROMOS
  const row = json as Partial<ActivePromotionsResponse>
  const siteWide =
    row.siteWide && typeof row.siteWide === "object" && row.siteWide.name ? row.siteWide : null
  const siteWideUnits = Array.isArray(row.siteWideUnits)
    ? row.siteWideUnits.filter((promo) => promo && typeof promo.name === "string")
    : siteWide
      ? [siteWide]
      : []
  const byProduct =
    row.byProduct && typeof row.byProduct === "object" ? row.byProduct : {}
  const bundles = Array.isArray(row.bundles) ? row.bundles : []
  return {
    siteWide: siteWideUnits[0] ?? siteWide,
    siteWideUnits,
    byProduct,
    bundles,
  }
}

export function PromotionsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ActivePromotionsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/promotions/active?t=${Date.now()}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) return EMPTY_PROMOS
        return res.json()
      })
      .then((json) => {
        if (cancelled) return
        setData(normalizePromos(json))
      })
      .catch(() => {
        if (!cancelled) setData(EMPTY_PROMOS)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const getDiscountedPrice = useCallback(
    (productId: string, basePrice: number) => {
      if (!data) return { finalPrice: basePrice, label: null }
      return getDiscountedPriceFn(data, productId, basePrice)
    },
    [data]
  )

  const getOffer = useCallback(
    (productId: string, basePrice: number) => {
      if (!data) {
        return {
          finalPrice: basePrice,
          saleLabel: null,
          bundleLabel: null,
          bundleHint: null,
          bundleName: null,
        }
      }
      return productOfferFn(data, productId, basePrice)
    },
    [data]
  )

  const quoteCart = useCallback(
    (lines: CartLineInput[]) => quoteCartFn(data ?? EMPTY_PROMOS, lines),
    [data]
  )

  const bannerText = promotionBannerText(data)

  return (
    <PromotionsContext.Provider
      value={{ data, loading, bannerText, getDiscountedPrice, getOffer, quoteCart }}
    >
      {children}
    </PromotionsContext.Provider>
  )
}

export function usePromotions() {
  const ctx = useContext(PromotionsContext)
  return ctx
}
