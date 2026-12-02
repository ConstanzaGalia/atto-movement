import Link from "next/link"
import { Search, X } from "lucide-react"
import { tiendaHref } from "@/lib/product-search"

export function StoreSearchForm({
  query,
  categoria,
}: {
  query: string
  categoria?: string
}) {
  return (
    <form action="/tienda" method="get" className="flex items-center gap-2 w-full md:max-w-xl">
      {categoria ? <input type="hidden" name="categoria" value={categoria} /> : null}
      <label className="relative flex-1 min-w-0">
        <span className="sr-only">Buscar productos</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-atto-secondary" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          maxLength={80}
          placeholder="Buscar por nombre, color o categoría"
          className="w-full bg-white border border-surface-container-highest pl-10 pr-3 py-2 font-technical-data text-black placeholder:text-atto-secondary outline-none focus:border-black"
        />
      </label>
      <button
        type="submit"
        className="bg-black text-white font-label-caps px-4 py-2 hover:bg-neutral-800 transition-colors shrink-0"
      >
        Buscar
      </button>
      {query ? (
        <Link
          href={tiendaHref({ categoria })}
          className="inline-flex items-center justify-center border border-surface-container-highest p-2 hover:border-black transition-colors shrink-0"
          aria-label="Limpiar búsqueda"
        >
          <X className="h-4 w-4" />
        </Link>
      ) : null}
    </form>
  )
}
