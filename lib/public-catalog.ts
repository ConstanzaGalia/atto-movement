import { createClient } from "@/lib/supabase/server"
import { productHasPublicStock } from "@/lib/product-setup"
import {
  clampSearchQuery,
  rankSearchResults,
  type SearchableProduct,
} from "@/lib/product-search"

type CategoryRef = { name: string; slug: string }

export type CatalogProductRow = {
  id: string
  name: string
  description: string | null
  price: number | string
  image_url: string | null
  stock: number
  category_id: string | null
  categories: CategoryRef | CategoryRef[] | null
}

export type CatalogVariantSize = {
  id: string
  variant_id: string
  size: string
  stock: number
}

export type PublicCatalog = {
  products: CatalogProductRow[]
  variantMap: Record<string, string[]>
  variantSizesMap: Record<string, CatalogVariantSize[]>
  colorsByProduct: Record<string, string[]>
}

function normalizeCategory(raw: CatalogProductRow["categories"]): CategoryRef | null {
  if (!raw) return null
  if (Array.isArray(raw)) return raw[0] ?? null
  return raw
}

export function toSearchableProduct(
  product: CatalogProductRow,
  colors: string[] = []
): SearchableProduct {
  const category = normalizeCategory(product.categories)
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: Number(product.price),
    image_url: product.image_url,
    categoryName: category?.name ?? null,
    categorySlug: category?.slug ?? null,
    colors,
  }
}

export async function getPublicCatalog(options: {
  categorySlug?: string
  search?: string
} = {}): Promise<PublicCatalog> {
  const supabase = await createClient()
  const categorySlug = options.categorySlug?.trim() || undefined
  const search = clampSearchQuery(options.search)

  let query = supabase.from("products").select("*, categories(name, slug)").order("name", {
    ascending: true,
  })

  if (categorySlug) {
    const { data: categoryData } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .single()

    if (categoryData) {
      query = query.eq("category_id", categoryData.id)
    }
  }

  const { data: products } = await query
  const rows = (products ?? []) as CatalogProductRow[]
  const productIds = rows.map((product) => product.id)

  const variantMap: Record<string, string[]> = {}
  const variantSizesMap: Record<string, CatalogVariantSize[]> = {}
  const colorsByProduct: Record<string, string[]> = {}
  const variantById = new Map<string, { product_id: string }>()

  if (productIds.length > 0) {
    const { data: variantsData } = await supabase
      .from("product_variants")
      .select("id, product_id, color")
      .in("product_id", productIds)

    const variants = variantsData ?? []
    for (const variant of variants) {
      if (!variantMap[variant.product_id]) variantMap[variant.product_id] = []
      variantMap[variant.product_id].push(variant.id)
      variantById.set(variant.id, { product_id: variant.product_id })

      const color = typeof variant.color === "string" ? variant.color.trim() : ""
      if (color) {
        if (!colorsByProduct[variant.product_id]) colorsByProduct[variant.product_id] = []
        if (!colorsByProduct[variant.product_id].includes(color)) {
          colorsByProduct[variant.product_id].push(color)
        }
      }
    }

    if (variants.length > 0) {
      const { data: variantSizes } = await supabase
        .from("product_variant_sizes")
        .select("id, variant_id, size, stock")
        .in(
          "variant_id",
          variants.map((variant) => variant.id)
        )
        .order("size")

      for (const size of variantSizes ?? []) {
        const variant = variantById.get(size.variant_id)
        if (!variant) continue
        if (!variantSizesMap[variant.product_id]) variantSizesMap[variant.product_id] = []
        variantSizesMap[variant.product_id].push(size)
      }
    }
  }

  const inStock = rows.filter((product) =>
    productHasPublicStock(variantMap[product.id] || [], variantSizesMap[product.id] || [])
  )

  const inStockById = new Map(inStock.map((product) => [product.id, product]))
  const productsFiltered = search
    ? rankSearchResults(
        inStock.map((product) =>
          toSearchableProduct(product, colorsByProduct[product.id] ?? [])
        ),
        search
      )
        .map((ranked) => inStockById.get(ranked.id))
        .filter((product): product is CatalogProductRow => Boolean(product))
    : inStock

  return {
    products: productsFiltered,
    variantMap,
    variantSizesMap,
    colorsByProduct,
  }
}
