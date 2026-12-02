export type FitPreference = "fitted" | "regular" | "relaxed"
export type ChestShape = "recto" | "medio" | "ancho"
export type WaistShape = "plana" | "media" | "curvada"
export type HipShape = "delgada" | "media" | "curvada"
export type GarmentKind = "remeras" | "shorts"

export type FitProfile = {
  height: number
  weight: number
  age: number | null
  fit: FitPreference
  chest: ChestShape
  waist: WaistShape
  hips: HipShape
}

export type GarmentSpec = {
  size: string
  heightMin: number
  heightMax: number
  weightMin: number
  weightMax: number
  measures: Record<string, number>
}

export type FitVerdict = "snug" | "true" | "easy"

export type SizeRecommendation = {
  size: string
  alternate?: string
  confidence: "alta" | "media" | "baja"
  verdict: FitVerdict
  summary: string
  detail: string
  spec?: GarmentSpec
  kind: GarmentKind
  uniqueFit?: "ok" | "snug" | "loose" | "small" | "large"
  inStock: boolean
  stockWarning?: string
}

export const FIT_STORAGE_KEY = "atto_fit_profile"

export const DEFAULT_FIT_PROFILE: FitProfile = {
  height: 165,
  weight: 60,
  age: null,
  fit: "regular",
  chest: "medio",
  waist: "media",
  hips: "media",
}

export const HEIGHT_BOUNDS = { min: 150, max: 195, label: "Altura", unit: "cm" } as const
export const WEIGHT_BOUNDS = { min: 40, max: 110, label: "Peso", unit: "kg" } as const
export const AGE_BOUNDS = { min: 13, max: 80, label: "Edad", unit: "años" } as const

export const REMERA_MEASURE_ORDER = ["Pecho", "Manga", "Hombro", "Largo"] as const
export const SHORTS_MEASURE_ORDER = ["Cintura", "Cadera", "Muslo", "Largo", "Boca de pierna"] as const

/**
 * Remeras — curva del proveedor convertida a centímetros (S–XL).
 * Pecho / manga / hombro / largo son de la prenda.
 */
export const REMERA_SPECS: GarmentSpec[] = [
  {
    size: "S",
    heightMin: 164,
    heightMax: 170,
    weightMin: 55,
    weightMax: 65,
    measures: { Pecho: 100, Manga: 20, Hombro: 41.5, Largo: 66 },
  },
  {
    size: "M",
    heightMin: 170,
    heightMax: 180,
    weightMin: 65,
    weightMax: 75,
    measures: { Pecho: 104, Manga: 21, Hombro: 43, Largo: 68 },
  },
  {
    size: "L",
    heightMin: 180,
    heightMax: 186,
    weightMin: 75,
    weightMax: 85,
    measures: { Pecho: 108, Manga: 22, Hombro: 44.5, Largo: 70 },
  },
  {
    size: "XL",
    heightMin: 186,
    heightMax: 190,
    weightMin: 85,
    weightMax: 90,
    measures: { Pecho: 112, Manga: 23, Hombro: 46, Largo: 72 },
  },
]

/**
 * Shorts — curva del proveedor en centímetros (S–XL).
 * Corte amplio (tabla sugerida del proveedor, ya en cm).
 */
export const SHORTS_SPECS: GarmentSpec[] = [
  {
    size: "S",
    heightMin: 160,
    heightMax: 164,
    weightMin: 45,
    weightMax: 55,
    measures: { Cintura: 67, Cadera: 107, Muslo: 73.6, Largo: 39, "Boca de pierna": 72 },
  },
  {
    size: "M",
    heightMin: 164,
    heightMax: 170,
    weightMin: 55,
    weightMax: 65,
    measures: { Cintura: 71, Cadera: 111, Muslo: 75.7, Largo: 40, "Boca de pierna": 74 },
  },
  {
    size: "L",
    heightMin: 170,
    heightMax: 180,
    weightMin: 65,
    weightMax: 75,
    measures: { Cintura: 75, Cadera: 115, Muslo: 77.9, Largo: 41, "Boca de pierna": 76 },
  },
  {
    size: "XL",
    heightMin: 180,
    heightMax: 186,
    weightMin: 75,
    weightMax: 85,
    measures: { Cintura: 79, Cadera: 119, Muslo: 80, Largo: 42, "Boca de pierna": 78 },
  },
]

/**
 * Shorts — segundo corte del proveedor, convertido de pulgadas a cm.
 * Más ceñido en muslo y boca de pierna.
 */
export const SHORTS_SPECS_FITTED: GarmentSpec[] = [
  {
    size: "S",
    heightMin: 160,
    heightMax: 165,
    weightMin: 45,
    weightMax: 55,
    measures: { Cintura: 69, Cadera: 102, Muslo: 65.4, Largo: 37.5, "Boca de pierna": 60 },
  },
  {
    size: "M",
    heightMin: 165,
    heightMax: 170,
    weightMin: 55,
    weightMax: 65,
    measures: { Cintura: 73, Cadera: 106, Muslo: 67.6, Largo: 38.5, "Boca de pierna": 62 },
  },
  {
    size: "L",
    heightMin: 170,
    heightMax: 180,
    weightMin: 65,
    weightMax: 75,
    measures: { Cintura: 77, Cadera: 110, Muslo: 69.8, Largo: 39.5, "Boca de pierna": 64 },
  },
  {
    size: "XL",
    heightMin: 180,
    heightMax: 185,
    weightMin: 75,
    weightMax: 85,
    measures: { Cintura: 81, Cadera: 114, Muslo: 72, Largo: 40.5, "Boca de pierna": 66 },
  },
]

export const SPECS_BY_KIND: Record<GarmentKind, GarmentSpec[]> = {
  remeras: REMERA_SPECS,
  shorts: SHORTS_SPECS,
}

export const KIND_LABELS: Record<GarmentKind, string> = {
  remeras: "Remeras",
  shorts: "Shorts",
}

export function familyFromCategorySlug(slug?: string | null): GarmentKind {
  if (!slug) return "remeras"
  const key = slug.toLowerCase()
  if (key.includes("short") || key.includes("pollera") || key.includes("tight")) return "shorts"
  return "remeras"
}

const LETTER_ORDER = ["S", "M", "L", "XL"] as const
const NUMERIC_TO_LETTER: Record<string, string> = { "1": "S", "2": "M", "3": "L" }

export function normalizeSize(size: string): string {
  const compact = size.trim().toUpperCase().replace(/\s+/g, "")
  if (
    compact === "U" ||
    compact === "UNICO" ||
    compact === "ÚNICO" ||
    compact === "ONESIZE" ||
    compact === "OS" ||
    compact === "TU"
  ) {
    return "U"
  }
  return compact
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function isShape<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && allowed.includes(value as T)
}

export function parseFitProfile(raw: unknown): FitProfile | null {
  if (!raw || typeof raw !== "object") return null
  const value = raw as Record<string, unknown>
  const height = Number(value.height)
  const weight = Number(value.weight ?? value.bust)
  if (!Number.isFinite(height) || !Number.isFinite(weight)) return null
  const ageRaw = value.age
  const age = ageRaw === null || ageRaw === undefined || ageRaw === "" ? null : Number(ageRaw)
  const fit = isShape(value.fit, ["fitted", "regular", "relaxed"] as const) ? value.fit : "regular"
  const chest = isShape(value.chest, ["recto", "medio", "ancho"] as const) ? value.chest : "medio"
  const waist = isShape(value.waist, ["plana", "media", "curvada"] as const) ? value.waist : "media"
  const hips = isShape(value.hips, ["delgada", "media", "curvada"] as const) ? value.hips : "media"
  return {
    height: clamp(height, HEIGHT_BOUNDS.min, HEIGHT_BOUNDS.max),
    weight: clamp(weight, WEIGHT_BOUNDS.min, WEIGHT_BOUNDS.max),
    age: age != null && Number.isFinite(age) ? clamp(age, AGE_BOUNDS.min, AGE_BOUNDS.max) : null,
    fit,
    chest,
    waist,
    hips,
  }
}

function rangeDistance(value: number, min: number, max: number): number {
  if (value >= min && value <= max) return 0
  if (value < min) return min - value
  return value - max
}

function specScore(spec: GarmentSpec, height: number, weight: number): number {
  return (
    rangeDistance(height, spec.heightMin, spec.heightMax) +
    rangeDistance(weight, spec.weightMin, spec.weightMax) * 1.4
  )
}

function shapeNudge(profile: FitProfile, kind: GarmentKind): number {
  const chest = { recto: -0.28, medio: 0, ancho: 0.38 }[profile.chest]
  const waist = { plana: -0.22, media: 0, curvada: 0.32 }[profile.waist]
  const hips = { delgada: -0.16, media: 0, curvada: 0.26 }[profile.hips]
  const fit = { fitted: -0.48, regular: 0, relaxed: 0.48 }[profile.fit]
  const age = profile.age == null ? 0 : profile.age >= 45 ? 0.18 : profile.age <= 22 ? -0.1 : 0
  if (kind === "shorts") {
    return waist * 1.15 + hips * 1.25 + chest * 0.15 + fit + age
  }
  return chest + waist * 0.45 + hips * 0.35 + fit + age
}

function letterFromIndex(index: number): string {
  return LETTER_ORDER[clamp(Math.round(index), 0, LETTER_ORDER.length - 1)]
}

function letterIsOnProduct(letter: string, availableSizes?: string[]): boolean {
  if (availableSizes === undefined) return true
  if (availableSizes.length === 0) return false
  return mapLetterToAvailable(letter, availableSizes) !== null
}

function availableLetterSizes(availableSizes: string[] | undefined, _specs: GarmentSpec[]): string[] {
  if (availableSizes === undefined || availableSizes.length === 0) {
    return []
  }
  const letters = new Set<string>()
  for (const size of availableSizes) {
    const normalized = normalizeSize(size)
    if (normalized === "U") continue
    if (NUMERIC_TO_LETTER[normalized]) letters.add(NUMERIC_TO_LETTER[normalized])
    else if (LETTER_ORDER.includes(normalized as (typeof LETTER_ORDER)[number])) letters.add(normalized)
  }
  return LETTER_ORDER.filter((size) => letters.has(size))
}

function uniqueFitFromProfile(profile: FitProfile): SizeRecommendation["uniqueFit"] {
  const inCore =
    profile.height >= 164 &&
    profile.height <= 180 &&
    profile.weight >= 55 &&
    profile.weight <= 75
  if (inCore) {
    if (profile.fit === "relaxed" || profile.chest === "ancho") return "loose"
    if (profile.fit === "fitted") return "snug"
    return "ok"
  }
  if (profile.weight > 78 || profile.height > 182) return "small"
  if (profile.weight < 50 || profile.height < 158) return "large"
  return "snug"
}

export function findSpec(size: string, kind: GarmentKind = "remeras"): GarmentSpec | undefined {
  const normalized = normalizeSize(size)
  const letter = NUMERIC_TO_LETTER[normalized] ?? normalized
  return SPECS_BY_KIND[kind].find((row) => row.size === letter)
}

function formatMeasures(spec: GarmentSpec): string {
  return Object.entries(spec.measures)
    .map(([label, cm]) => `${label.toLowerCase()} ${cm} cm`)
    .join(" · ")
}

export function recommendSize(
  profile: FitProfile,
  availableSizes?: string[],
  kind: GarmentKind = "remeras"
): SizeRecommendation {
  const specs = SPECS_BY_KIND[kind]
  const normalizedAvailable = (availableSizes ?? []).map(normalizeSize)
  const onlyUnique =
    normalizedAvailable.length > 0 && normalizedAvailable.every((size) => size === "U")

  if (onlyUnique) {
    const fit = uniqueFitFromProfile(profile)
    const summaries: Record<NonNullable<SizeRecommendation["uniqueFit"]>, string> = {
      ok: "El talle único te cubre con el calce pensado por el proveedor.",
      snug: "El talle único te entra, un poco más ceñido.",
      loose: "El talle único te queda con holgura extra.",
      small: "El talle único puede quedar chico en tu medida.",
      large: "El talle único te va a quedar más amplio de lo usual.",
    }
    return {
      size: "U",
      confidence: fit === "small" || fit === "large" ? "baja" : fit === "ok" ? "alta" : "media",
      verdict: fit === "snug" || fit === "small" ? "snug" : fit === "loose" || fit === "large" ? "easy" : "true",
      summary: summaries[fit ?? "ok"],
      detail: "Esta prenda viene en talle único. Si dudás, escribinos por WhatsApp antes de pedir.",
      uniqueFit: fit,
      kind,
      inStock: true,
    }
  }

  const ranked = specs
    .map((spec) => ({ spec, score: specScore(spec, profile.height, profile.weight) }))
    .sort((a, b) => a.score - b.score)

  if (ranked.length === 0) {
    return {
      size: "—",
      confidence: "baja",
      verdict: "true",
      summary: "No hay una curva de talles para esta prenda.",
      detail: "Consultá por WhatsApp y te confirmamos el calce.",
      kind,
      inStock: false,
    }
  }

  const best = ranked[0]
  const second = ranked[1]
  const bestIndex = LETTER_ORDER.indexOf(best.spec.size as (typeof LETTER_ORDER)[number])
  const pickedLetter = letterFromIndex(bestIndex + shapeNudge(profile, kind))
  const spec = findSpec(pickedLetter, kind) ?? best.spec
  const closeRace = Boolean(second && Math.abs(best.score - second.score) <= 2)
  const alternateLetter =
    closeRace && second && second.spec.size !== pickedLetter ? second.spec.size : undefined

  const verdict: FitVerdict =
    profile.fit === "fitted" ? "snug" : profile.fit === "relaxed" ? "easy" : "true"
  const confidence: SizeRecommendation["confidence"] =
    best.score === 0 && !closeRace ? "alta" : best.score <= 4 ? "media" : "baja"

  const mappedToAvailable = mapLetterToAvailable(pickedLetter, availableSizes)
  const inStock = letterIsOnProduct(pickedLetter, availableSizes)
  const displaySize = mappedToAvailable ?? pickedLetter
  const stockLetters = availableLetterSizes(availableSizes, specs)
  const stockWarning =
    availableSizes !== undefined && !inStock
      ? stockMismatchMessage(pickedLetter, stockLetters)
      : undefined

  return {
    size: displaySize,
    alternate: alternateLetter ?? undefined,
    confidence,
    verdict,
    spec,
    kind,
    inStock,
    stockWarning,
    summary: `Tu talle sugerido es ${displaySize}.`,
    detail: alternateLetter
      ? `Estás entre ${pickedLetter} y ${alternateLetter}. Preferencia ${FIT_LABELS[profile.fit].toLowerCase()}: nos quedamos con ${pickedLetter}. Puede haber 1–4 cm de diferencia por medición manual.`
      : `Curva del proveedor (${KIND_LABELS[kind].toLowerCase()}): ${formatMeasures(spec)}. Bajá un talle para un calce más slim, o subí para oversized.`,
  }
}

function stockMismatchMessage(suggested: string, stockLetters: string[]): string {
  const suggestedIndex = LETTER_ORDER.indexOf(suggested as (typeof LETTER_ORDER)[number])
  const stockIndexes = stockLetters.map((letter) =>
    LETTER_ORDER.indexOf(letter as (typeof LETTER_ORDER)[number])
  )
  if (stockLetters.length === 0) {
    return `Tu talle según la tabla es ${suggested}. Esta prenda no lo tiene en stock.`
  }
  const listed = stockLetters.join(", ")
  const allLarger = stockIndexes.every((index) => index > suggestedIndex)
  const allSmaller = stockIndexes.every((index) => index < suggestedIndex)
  if (allLarger) {
    return `Tu talle según la tabla es ${suggested}. Esta prenda solo tiene ${listed} en stock y te va a quedar grande.`
  }
  if (allSmaller) {
    return `Tu talle según la tabla es ${suggested}. Esta prenda solo tiene ${listed} en stock y te va a quedar chico.`
  }
  return `Tu talle según la tabla es ${suggested}. Esta prenda no lo tiene en stock (hay ${listed}).`
}

function mapLetterToAvailable(letter: string, availableSizes?: string[]): string | null {
  if (availableSizes === undefined) return letter
  if (availableSizes.length === 0) return null
  const normalized = availableSizes.map((size) => ({ raw: size, key: normalizeSize(size) }))
  const exact = normalized.find((item) => item.key === letter)
  if (exact) return exact.raw
  const numeric = Object.entries(NUMERIC_TO_LETTER).find(([, value]) => value === letter)?.[0]
  const numericMatch = numeric ? normalized.find((item) => item.key === numeric) : undefined
  if (numericMatch) return numericMatch.raw
  return null
}

export const FIT_LABELS: Record<FitPreference, string> = {
  fitted: "Ajustado",
  regular: "Regular",
  relaxed: "Holgado",
}

export const VERDICT_LABELS: Record<FitVerdict, string> = {
  snug: "AJUSTADO",
  true: "REGULAR",
  easy: "HOLGADO",
}

export const CHEST_OPTIONS: Array<{ id: ChestShape; label: string }> = [
  { id: "recto", label: "recto" },
  { id: "medio", label: "medio" },
  { id: "ancho", label: "ancho" },
]

export const WAIST_OPTIONS: Array<{ id: WaistShape; label: string }> = [
  { id: "plana", label: "plana" },
  { id: "media", label: "media" },
  { id: "curvada", label: "curvada" },
]

export const HIP_OPTIONS: Array<{ id: HipShape; label: string }> = [
  { id: "delgada", label: "delgada" },
  { id: "media", label: "media" },
  { id: "curvada", label: "curvada" },
]
