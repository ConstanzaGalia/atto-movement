import { NextResponse } from "next/server"
import { getPublicCatalog, toSearchableProduct } from "@/lib/public-catalog"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  try {
    const catalog = await getPublicCatalog()
    return NextResponse.json({
      products: catalog.products.map((product) =>
        toSearchableProduct(product, catalog.colorsByProduct[product.id] ?? [])
      ),
    })
  } catch (error) {
    console.error("[products/catalog]", error)
    return NextResponse.json({ products: [] }, { status: 500 })
  }
}
