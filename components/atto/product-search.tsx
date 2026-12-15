"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { usePromotions } from "@/contexts/promotions-context"
import {
  clampSearchQuery,
  rankSearchResults,
  tiendaHref,
  type SearchableProduct,
} from "@/lib/product-search"
import { cn } from "@/lib/utils"

const RESULT_LIMIT = 8

let catalogCache: SearchableProduct[] | null = null
let catalogPromise: Promise<SearchableProduct[]> | null = null

async function loadProductCatalog(): Promise<SearchableProduct[]> {
  if (catalogCache) return catalogCache
  if (!catalogPromise) {
    catalogPromise = fetch("/api/products/catalog")
      .then(async (response) => {
        if (!response.ok) throw new Error("catalog")
        const data = (await response.json()) as { products?: SearchableProduct[] }
        catalogCache = Array.isArray(data.products) ? data.products : []
        return catalogCache
      })
      .catch(() => {
        catalogPromise = null
        return [] as SearchableProduct[]
      })
  }
  return catalogPromise
}

export function prefetchProductCatalog() {
  void loadProductCatalog()
}

export function ProductSearchTrigger({
  onClick,
  className,
}: {
  onClick: () => void
  className?: string
}) {
  const [shortcut, setShortcut] = useState("Ctrl K")

  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgent)
    setShortcut(isMac ? "⌘K" : "Ctrl K")
  }, [])

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 border border-surface-container-highest px-2.5 py-1.5 font-technical-micro text-atto-secondary hover:border-black hover:text-black transition-colors",
        className
      )}
      aria-label="Buscar productos"
    >
      <Search className="h-4 w-4" />
      <span className="hidden sm:inline">BUSCAR</span>
      <span className="hidden 2xl:inline font-mono text-[10px] tracking-wider text-atto-secondary border border-surface-container-high px-1.5 py-0.5">
        {shortcut}
      </span>
    </button>
  )
}

export function ProductSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const promotions = usePromotions()
  const [query, setQuery] = useState("")
  const [catalog, setCatalog] = useState<SearchableProduct[]>(catalogCache ?? [])
  const [loading, setLoading] = useState(!catalogCache)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(!catalogCache)
    loadProductCatalog().then((products) => {
      if (cancelled) return
      setCatalog(products)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) setQuery("")
  }, [open])

  const ranked = useMemo(() => {
    const q = clampSearchQuery(query)
    if (!q) return []
    return rankSearchResults(catalog, q)
  }, [catalog, query])
  const results = ranked.slice(0, RESULT_LIMIT)
  const totalMatches = ranked.length

  const goToStore = useCallback(() => {
    const q = clampSearchQuery(query)
    onOpenChange(false)
    router.push(tiendaHref({ q }))
  }, [onOpenChange, query, router])

  const goToProduct = useCallback(
    (id: string) => {
      onOpenChange(false)
      router.push(`/producto/${id}`)
    },
    [onOpenChange, router]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="rounded-none p-0 gap-0 max-w-xl overflow-hidden border-black sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Buscar productos</DialogTitle>
        <DialogDescription className="sr-only">
          Buscá en toda la colección por nombre, color o categoría
        </DialogDescription>
        <Command shouldFilter={false} className="rounded-none bg-white">
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <p className="font-technical-micro text-atto-secondary">SEARCH // ATTO LABS</p>
            <span className="font-technical-micro text-atto-secondary">ESC</span>
          </div>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar por nombre, color o categoría"
            maxLength={80}
            className="font-technical-data rounded-none"
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                clampSearchQuery(query) &&
                results.length === 0 &&
                !loading
              ) {
                event.preventDefault()
                goToStore()
              }
            }}
          />
          <CommandList className="max-h-[min(420px,60vh)]">
            {loading ? (
              <p className="py-10 text-center font-technical-data text-atto-secondary uppercase">
                Cargando catálogo…
              </p>
            ) : !clampSearchQuery(query) ? (
              <p className="py-10 text-center font-technical-data text-atto-secondary uppercase px-6">
                Escribí un nombre, color o categoría
              </p>
            ) : results.length === 0 ? (
              <div className="py-10 text-center px-6 space-y-3">
                <p className="font-technical-data text-atto-secondary uppercase">
                  Sin coincidencias para “{clampSearchQuery(query)}”
                </p>
                <button
                  type="button"
                  onClick={goToStore}
                  className="font-label-caps border-b border-black"
                >
                  Ver colección completa
                </button>
              </div>
            ) : (
              results.map((product) => {
                const offer = promotions
                  ? promotions.getOffer(product.id, product.price)
                  : {
                      finalPrice: product.price,
                      saleLabel: null,
                      bundleLabel: null,
                      bundleHint: null,
                      bundleName: null,
                    }
                const finalPrice = offer.finalPrice
                const hasDiscount = finalPrice < product.price
                const colors = product.colors.slice(0, 3).join(" · ")

                return (
                  <CommandItem
                    key={product.id}
                    value={product.id}
                    onSelect={() => goToProduct(product.id)}
                    className="rounded-none px-3 py-2 data-[selected=true]:bg-surface-container-low"
                  >
                    <div className="relative h-14 w-11 shrink-0 bg-surface-container-low overflow-hidden">
                      <Image
                        src={product.image_url || "/placeholder.svg"}
                        alt={product.name}
                        fill
                        className="object-cover object-center"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-label-caps text-black truncate">{product.name}</p>
                      <p className="font-technical-micro text-atto-secondary truncate">
                        {product.categoryName || "GEAR"}
                        {colors ? ` // ${colors}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {hasDiscount && (
                        <span className="block font-technical-micro text-atto-secondary line-through">
                          $ {product.price.toLocaleString("es-AR")}
                        </span>
                      )}
                      <span className="font-technical-data text-black font-bold whitespace-nowrap">
                        $ {finalPrice.toLocaleString("es-AR")}
                      </span>
                      {offer.bundleLabel ? (
                        <span className="mt-1 inline-block bg-black px-1.5 py-0.5 font-technical-micro text-white uppercase">
                          {offer.bundleLabel}
                        </span>
                      ) : null}
                      {offer.saleLabel ? (
                        <span className="block font-technical-micro text-black">{offer.saleLabel}</span>
                      ) : null}
                    </div>
                  </CommandItem>
                )
              })
            )}
          </CommandList>
          <div className="flex items-center justify-between gap-3 border-t border-surface-container-high px-4 py-3">
            <span className="font-technical-micro text-atto-secondary">
              {clampSearchQuery(query)
                ? `${String(totalMatches).padStart(2, "0")} ÍTEMS`
                : "INDEX COMPLETO"}
            </span>
            <button
              type="button"
              onClick={goToStore}
              className="font-label-caps text-black hover:underline underline-offset-4"
            >
              {clampSearchQuery(query) ? "Ver todos los resultados" : "Ver colección"}
            </button>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
