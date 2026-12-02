const MAX_QUERY_LENGTH = 80

export type SearchableProduct = {
  id: string
  name: string
  description: string | null
  price: number
  image_url: string | null
  categoryName: string | null
  categorySlug: string | null
  colors: string[]
}

export function clampSearchQuery(raw: string | undefined | null): string {
  return (raw ?? "").trim().slice(0, MAX_QUERY_LENGTH)
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function tokenizeQuery(query: string): string[] {
  return normalizeSearchText(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0)
}

export function searchableHaystack(product: SearchableProduct): string {
  return normalizeSearchText(
    [
      product.name,
      product.description ?? "",
      product.categoryName ?? "",
      (product.categorySlug ?? "").replace(/-/g, " "),
      ...product.colors,
    ].join(" ")
  )
}

export function productMatchesQuery(product: SearchableProduct, query: string): boolean {
  const tokens = tokenizeQuery(query)
  if (tokens.length === 0) return true
  const haystack = searchableHaystack(product)
  return tokens.every((token) => haystack.includes(token))
}

export function rankSearchResults(
  products: SearchableProduct[],
  query: string
): SearchableProduct[] {
  const q = normalizeSearchText(clampSearchQuery(query))
  const matched = products.filter((product) => productMatchesQuery(product, q))
  if (!q) return matched

  const tokens = tokenizeQuery(q)
  const score = (product: SearchableProduct) => {
    const name = normalizeSearchText(product.name)
    if (name === q) return 0
    if (name.startsWith(q)) return 1
    if (name.includes(q)) return 2
    if (tokens.every((token) => name.includes(token))) return 3
    return 4
  }

  return matched.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, "es"))
}

export function tiendaHref(opts: { q?: string; categoria?: string } = {}): string {
  const params = new URLSearchParams()
  if (opts.categoria) params.set("categoria", opts.categoria)
  const query = clampSearchQuery(opts.q)
  if (query) params.set("q", query)
  const qs = params.toString()
  return qs ? `/tienda?${qs}` : "/tienda"
}
