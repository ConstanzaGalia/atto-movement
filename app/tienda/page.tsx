import Link from "next/link"
import { ProductCard } from "@/components/product-card"
import { StoreSearchForm } from "@/components/atto/store-search-form"
import { getPublicCatalog } from "@/lib/public-catalog"
import { clampSearchQuery, tiendaHref } from "@/lib/product-search"
import { createClient } from "@/lib/supabase/server"

export default async function TiendaPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; q?: string }>
}) {
  const supabase = await createClient()
  const { categoria, q: rawQuery } = await searchParams
  const query = clampSearchQuery(rawQuery)

  const { data: categories } = await supabase.from("categories").select("*").order("name")
  const { products: productsWithStock, variantMap, variantSizesMap } = await getPublicCatalog({
    categorySlug: categoria,
    search: query,
  })

  const activeCategory = categories?.find((c) => c.slug === categoria)
  const catIndex = activeCategory
    ? String((categories?.findIndex((c) => c.id === activeCategory.id) ?? 0) + 1).padStart(2, "0")
    : "00"
  const title = query
    ? activeCategory
      ? `BÚSQUEDA // ${query.toUpperCase()} · ${activeCategory.name.toUpperCase()}`
      : `BÚSQUEDA // ${query.toUpperCase()}`
    : activeCategory
      ? `CAT.${catIndex} // ${activeCategory.name.toUpperCase()}`
      : "CAT.00 // COLECCIÓN COMPLETA"

  const emptyMessage = query
    ? `No encontramos productos para “${query}”`
    : "No hay productos disponibles en esta categoría"

  return (
    <div className="min-h-screen">
      <section className="px-atto py-8 lg:py-12 border-b border-surface-container-high">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-start justify-between gap-8">
          <div className="max-w-2xl">
            <p className="font-technical-micro text-atto-secondary mb-2">INDEX // ATTO LABS</p>
            <h1 className="font-headline-lg uppercase text-black mb-4">{title}</h1>
            <p className="text-body-md text-atto-secondary leading-relaxed">
              Indumentaria técnica desarrollada para carrera en condiciones reales. Probada en
              humedad, rocío térmico y desnivel positivo de las Yungas tucumanas.
            </p>
          </div>
          <div className="bg-surface-container-low p-4 space-y-2 lg:w-72 shrink-0">
            <div className="flex items-center justify-between text-atto-secondary">
              <span className="font-technical-micro">ZONA PRUEBA</span>
              <span className="font-technical-data text-black font-bold">SAN JAVIER / YUNGAS</span>
            </div>
            <div className="flex items-center justify-between text-atto-secondary">
              <span className="font-technical-micro">TEMP / HUMEDAD</span>
              <span className="font-technical-data text-black font-bold">29°C // 86% RH</span>
            </div>
            <div className="flex items-center justify-between text-atto-secondary">
              <span className="font-technical-micro">ÍTEMS EN INDEX</span>
              <span className="font-technical-data text-black font-bold">
                {String(productsWithStock.length).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2 pt-6">
          <Link
            href={tiendaHref({ q: query })}
            className={`px-4 py-2 font-label-caps transition-colors ${
              !categoria
                ? "bg-black text-white"
                : "bg-surface-container-low hover:bg-surface-container-high text-black"
            }`}
          >
            TODOS
          </Link>
          {categories?.map((cat) => (
            <Link
              key={cat.id}
              href={tiendaHref({ categoria: cat.slug, q: query })}
              className={`px-4 py-2 font-label-caps transition-colors ${
                categoria === cat.slug
                  ? "bg-black text-white"
                  : "bg-surface-container-low hover:bg-surface-container-high text-black"
              }`}
            >
              {cat.name.toUpperCase()}
            </Link>
          ))}
        </div>
      </section>

      <section className="w-full bg-surface-container-low px-atto py-3 sticky top-[var(--atto-header-offset)] z-30 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          <StoreSearchForm key={`${categoria ?? ""}:${query}`} query={query} categoria={categoria} />
          <span className="font-technical-micro text-atto-secondary hidden md:inline shrink-0">
            {query ? "FILTRO // BÚSQUEDA" : "FILTRO // CATEGORÍA ACTIVA"}
            {" · "}
            {productsWithStock.length > 0
              ? `INDEX 01–${String(productsWithStock.length).padStart(2, "0")} / ${String(productsWithStock.length).padStart(2, "0")}`
              : "INDEX 00 / 00"}
          </span>
        </div>
      </section>

      <section className="px-atto py-10">
        <div className="max-w-7xl mx-auto">
          {productsWithStock.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {productsWithStock.map((product) => (
                <ProductCard
                  key={product.id}
                  product={{
                    ...product,
                    price: Number(product.price),
                    categories: Array.isArray(product.categories)
                      ? product.categories[0] ?? null
                      : product.categories,
                  }}
                  variantSizes={variantSizesMap[product.id] || []}
                  variantIds={variantMap[product.id] || []}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 border border-surface-container-high bg-surface-container-lowest space-y-4">
              <p className="font-technical-data text-atto-secondary uppercase">{emptyMessage}</p>
              {query ? (
                <Link href={tiendaHref({ categoria })} className="inline-flex font-label-caps border-b border-black">
                  Ver todos los productos
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
