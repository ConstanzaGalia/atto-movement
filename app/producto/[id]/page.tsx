import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { ProductDetailsWrapper } from "./product-details-wrapper"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { computeStockFromSizes, isProductSetupComplete, productHasPublicStock } from "@/lib/product-setup"
import { AttoTelemetryBar } from "@/components/atto/atto-telemetry-bar"
import type { KitCandidate, KitVariant } from "@/lib/kit-suggestions"

type CategoryRow = { name: string; slug: string } | { name: string; slug: string }[] | null

function asCategory(value: CategoryRow): { name: string; slug: string } | null {
  if (!value) return null
  return Array.isArray(value) ? value[0] ?? null : value
}

function mapKitCandidate(row: {
  id: string
  name: string
  price: number
  image_url: string | null
  stock: number
  categories: CategoryRow
  product_variants: KitVariant[] | null
}): KitCandidate {
  const category = asCategory(row.categories)
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    image_url: row.image_url,
    stock: Number(row.stock) || 0,
    categorySlug: category?.slug ?? null,
    categoryName: category?.name ?? null,
    variants: row.product_variants ?? [],
  }
}

export default async function ProductoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ color?: string }>
}) {
  const { id } = await params
  const { color: initialColor } = await searchParams
  const supabase = await createClient()

  const { data: product } = await supabase
    .from("products")
    .select("*, categories(name, slug)")
    .eq("id", id)
    .single()

  if (!product) {
    notFound()
  }

  const { data: variants } = await supabase
    .from("product_variants")
    .select("*")
    .eq("product_id", id)
    .order("color")

  const variantIds = variants?.map((v) => v.id) || []
  const { data: variantSizes } =
    variantIds.length > 0
      ? await supabase
          .from("product_variant_sizes")
          .select("*")
          .in("variant_id", variantIds)
          .order("size")
      : { data: null }

  const sizes = variantSizes ?? []
  const isSetupComplete = isProductSetupComplete(variantIds, sizes)
  const hasStock = productHasPublicStock(variantIds, sizes)
  const totalStock = isSetupComplete ? computeStockFromSizes(sizes) : 0

  if (!hasStock) {
    notFound()
  }

  const { data: extraImages } = await supabase
    .from("product_images")
    .select("id, image_url, display_order")
    .eq("product_id", id)
    .order("display_order", { ascending: true })

  let kitQuery = supabase
    .from("products")
    .select("id, name, price, image_url, stock, categories(name, slug), product_variants(color, image_url, stock)")
    .neq("id", id)
    .limit(48)
  if (product.category_id) {
    kitQuery = kitQuery.neq("category_id", product.category_id)
  }
  const { data: kitRows } = await kitQuery
  const kitCandidates = (kitRows ?? []).map(mapKitCandidate)

  return (
    <div className="min-h-screen">
      <AttoTelemetryBar
        left="GEAR DISPATCH: 24H TRACKING READY"
        right={
          <>
            <span className="hidden sm:inline">ALTITUD VALIDADA: 2.100M</span>
            <span className="text-black font-bold">SPEC VIEW</span>
          </>
        }
      />

      <div className="px-atto py-8 lg:py-12">
        <div className="max-w-7xl mx-auto">
          <Link
            href="/tienda"
            className="inline-flex items-center gap-2 font-label-caps text-atto-secondary hover:text-black mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            VOLVER AL INDEX
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start mb-16">
            <ProductDetailsWrapper
              product={product}
              category={product.categories || null}
              variants={variants || []}
              variantSizes={variantSizes || []}
              extraImages={extraImages || []}
              hasStock={hasStock}
              totalStock={totalStock}
              kitCandidates={kitCandidates}
              initialColor={initialColor ?? null}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
