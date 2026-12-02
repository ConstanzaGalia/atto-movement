export type KitRole = "top" | "bottom" | "head" | "extra"

export type KitVariant = {
  color: string
  image_url: string | null
  stock: number
}

export type KitCandidate = {
  id: string
  name: string
  price: number
  image_url: string | null
  stock: number
  categorySlug: string | null
  categoryName: string | null
  variants: KitVariant[]
}

export type KitSuggestion = KitCandidate & {
  role: KitRole
  matchedColor: string | null
  matchedImage: string
}

type ColorFamily =
  | "negro"
  | "gris"
  | "blanco"
  | "tierra"
  | "azul"
  | "verde"
  | "rojo"
  | "fluo"

const FAMILY_KEYWORDS: Record<ColorFamily, string[]> = {
  negro: ["negro", "black", "carbon", "onyx", "grafito", "obsidiana"],
  gris: ["gris", "gray", "grey", "plata", "silver", "ceniza", "graphite"],
  blanco: ["blanco", "white", "crudo", "ivory", "natural", "hueso", "offwhite", "nieve"],
  tierra: [
    "chocolate",
    "beige",
    "camel",
    "marron",
    "tostado",
    "arena",
    "khaki",
    "kaki",
    "taupe",
    "cafe",
    "brown",
    "tan",
    "nude",
    "tierra",
    "arena",
  ],
  azul: ["azul", "navy", "turquesa", "celeste", "cyan", "teal", "indigo", "marino"],
  verde: ["verde", "lima", "olive", "oliva", "forest", "menta"],
  rojo: ["rojo", "burgundy", "bordo", "wine", "coral", "salmon", "vino"],
  fluo: ["fluo", "neon", "fucsia", "magenta", "amarillo"],
}

const NEUTRAL_FAMILIES = new Set<ColorFamily>(["negro", "gris", "blanco"])

const ROLE_KEYWORDS: Record<KitRole, string[]> = {
  bottom: ["short", "tight", "pantalon", "pollera", "calza"],
  top: ["remera", "musculosa", "tee", "singlet", "tank"],
  head: ["gorra", "cap", "headwear", "visor", "buff", "galera"],
  extra: ["accesorio", "campera", "windbreaker", "cinto", "bolso", "riñonera", "rinonera"],
}

const COMPLEMENTS: Record<KitRole, KitRole[]> = {
  bottom: ["top", "head"],
  top: ["bottom", "head"],
  head: ["top", "bottom"],
  extra: ["top", "bottom"],
}

const FILL_ORDER: KitRole[] = ["extra", "top", "bottom", "head"]
const KIT_LIMIT = 4

export function normalizeColor(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function kitRoleFromCategory(slug?: string | null, name?: string | null): KitRole {
  const haystack = `${slug ?? ""} ${name ?? ""}`.toLowerCase()
  if (ROLE_KEYWORDS.bottom.some((token) => haystack.includes(token))) return "bottom"
  if (ROLE_KEYWORDS.head.some((token) => haystack.includes(token))) return "head"
  if (ROLE_KEYWORDS.extra.some((token) => haystack.includes(token))) return "extra"
  if (ROLE_KEYWORDS.top.some((token) => haystack.includes(token))) return "top"
  return "extra"
}

function colorFamily(value: string): ColorFamily | null {
  const normalized = normalizeColor(value)
  if (!normalized) return null
  for (const [family, keywords] of Object.entries(FAMILY_KEYWORDS) as Array<[ColorFamily, string[]]>) {
    if (keywords.some((keyword) => normalized.includes(keyword))) return family
  }
  return null
}

export function scoreColorMatch(sourceColor: string | null | undefined, candidateColor: string): number {
  const source = normalizeColor(sourceColor)
  const candidate = normalizeColor(candidateColor)
  if (!candidate) return 0
  if (source && source === candidate) return 100

  const sourceFamily = colorFamily(source)
  const candidateFamily = colorFamily(candidate)
  if (sourceFamily && candidateFamily && sourceFamily === candidateFamily) return 70
  if (candidateFamily && NEUTRAL_FAMILIES.has(candidateFamily)) return 40
  if (sourceFamily && NEUTRAL_FAMILIES.has(sourceFamily)) return 30
  return 5
}

function candidateHasStock(item: KitCandidate): boolean {
  if (item.variants.length > 0) return item.variants.some((variant) => variant.stock > 0)
  return item.stock > 0
}

function bestVariant(candidate: KitCandidate, sourceColor: string | null | undefined): KitVariant | null {
  const inStock = candidate.variants.filter((variant) => variant.stock > 0)
  const pool = inStock.length > 0 ? inStock : candidate.variants
  if (pool.length === 0) return null
  return [...pool].sort((a, b) => {
    const scoreA = scoreColorMatch(sourceColor, a.color) + (a.stock > 0 ? 15 : 0)
    const scoreB = scoreColorMatch(sourceColor, b.color) + (b.stock > 0 ? 15 : 0)
    if (scoreB !== scoreA) return scoreB - scoreA
    return b.stock - a.stock
  })[0]
}

function candidateScore(
  candidate: KitCandidate,
  sourceColor: string | null | undefined,
  variant: KitVariant | null
): number {
  const colorScore = variant ? scoreColorMatch(sourceColor, variant.color) : 0
  const stockBonus = (variant?.stock ?? candidate.stock) > 0 ? 15 : 0
  return colorScore + stockBonus
}

function toSuggestion(
  candidate: KitCandidate,
  role: KitRole,
  sourceColor: string | null | undefined
): KitSuggestion {
  const variant = bestVariant(candidate, sourceColor)
  return {
    ...candidate,
    role,
    matchedColor: variant?.color ?? null,
    matchedImage: variant?.image_url || candidate.image_url || "/placeholder.svg",
  }
}

function pickBestForRole(
  candidates: KitCandidate[],
  role: KitRole,
  sourceColor: string | null | undefined,
  usedIds: Set<string>
): KitCandidate | null {
  const pool = candidates.filter((item) => {
    if (usedIds.has(item.id)) return false
    return kitRoleFromCategory(item.categorySlug, item.categoryName) === role
  })
  if (pool.length === 0) return null
  return [...pool].sort((a, b) => {
    const variantA = bestVariant(a, sourceColor)
    const variantB = bestVariant(b, sourceColor)
    const scoreA = candidateScore(a, sourceColor, variantA)
    const scoreB = candidateScore(b, sourceColor, variantB)
    if (scoreB !== scoreA) return scoreB - scoreA
    const stockA = variantA?.stock ?? a.stock
    const stockB = variantB?.stock ?? b.stock
    if (stockB !== stockA) return stockB - stockA
    return a.name.localeCompare(b.name, "es")
  })[0]
}

export function pickKitSuggestions(
  current: { id: string; categorySlug?: string | null; categoryName?: string | null },
  candidates: KitCandidate[],
  selectedColor?: string | null,
  limit = KIT_LIMIT
): KitSuggestion[] {
  const currentRole = kitRoleFromCategory(current.categorySlug, current.categoryName)
  const currentSlug = (current.categorySlug ?? "").toLowerCase()
  const pool = candidates.filter((item) => {
    if (item.id === current.id) return false
    if (!candidateHasStock(item)) return false
    const slug = (item.categorySlug ?? "").toLowerCase()
    if (currentSlug && slug && slug === currentSlug) return false
    return kitRoleFromCategory(item.categorySlug, item.categoryName) !== currentRole
  })

  const picked: KitSuggestion[] = []
  const usedIds = new Set<string>()
  const needed = COMPLEMENTS[currentRole]

  for (const role of needed) {
    if (picked.length >= limit) break
    const match = pickBestForRole(pool, role, selectedColor, usedIds)
    if (!match) continue
    usedIds.add(match.id)
    picked.push(toSuggestion(match, role, selectedColor))
  }

  for (const role of FILL_ORDER) {
    if (picked.length >= limit) break
    if (role === currentRole) continue
    const match = pickBestForRole(pool, role, selectedColor, usedIds)
    if (!match) continue
    usedIds.add(match.id)
    picked.push(toSuggestion(match, role, selectedColor))
  }

  if (picked.length < limit) {
    const leftovers = pool
      .filter((item) => !usedIds.has(item.id))
      .sort((a, b) => {
        const scoreA = candidateScore(a, selectedColor, bestVariant(a, selectedColor))
        const scoreB = candidateScore(b, selectedColor, bestVariant(b, selectedColor))
        return scoreB - scoreA
      })
    for (const item of leftovers) {
      if (picked.length >= limit) break
      usedIds.add(item.id)
      picked.push(
        toSuggestion(item, kitRoleFromCategory(item.categorySlug, item.categoryName), selectedColor)
      )
    }
  }

  return picked
}

export function variantMatchingColor<T extends { color: string }>(
  variants: T[],
  color?: string | null
): T | null {
  const target = normalizeColor(color)
  if (!target) return variants[0] ?? null
  return variants.find((variant) => normalizeColor(variant.color) === target) ?? variants[0] ?? null
}
