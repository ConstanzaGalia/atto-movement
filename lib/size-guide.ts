export type FitPreference = "fitted" | "regular" | "relaxed"
export type ChestShape = "recto" | "medio" | "ancho"
export type WaistShape = "plana" | "media" | "curvada"
export type HipShape = "delgada" | "media" | "curvada"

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
  chest: number
  sleeve: number
  shoulder: number
  length: number
  heightMin: number
  heightMax: number
  weightMin: number
  weightMax: number
  official: boolean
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
  uniqueFit?: "ok" | "snug" | "loose" | "small" | "large"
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

/**
 * Curva del proveedor para remeras Atto, en centímetros.
 * Pecho / manga / hombro / largo son medidas de la prenda.
 * Altura y peso son la talla sugerida de quien la usa.
 */
export const GARMENT_SPECS: GarmentSpec[] = [
  {
    size: "S",
    chest: 96,
    sleeve: 21.5,
    shoulder: 40.5,
    length: 68,
    heightMin: 155,
    heightMax: 164,
    weightMin: 45,
    weightMax: 55,
    official: false,
  },
  {
    size: "M",
    chest: 100,
    sleeve: 22.5,
    shoulder: 42.5,
    length: 70,
    heightMin: 164,
    heightMax: 170,
    weightMin: 55,
    weightMax: 65,
    official: true,
  },
  {
    size: "L",
    chest: 104,
    sleeve: 23.5,
    shoulder: 44.5,
    length: 72,
    heightMin: 170,
    heightMax: 180,
    weightMin: 65,
    weightMax: 75,
    official: true,
  },
  {
    size: "XL",
    chest: 108,
    sleeve: 24.5,
    shoulder: 46.5,
    length: 74,
    heightMin: 180,
    heightMax: 186,
    weightMin: 75,
    weightMax: 85,
    official: true,
  },
]

export const OFFICIAL_SPECS = GARMENT_SPECS.filter((row) => row.official)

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
  return rangeDistance(height, spec.heightMin, spec.heightMax) + rangeDistance(weight, spec.weightMin, spec.weightMax) * 1.4
}

function shapeNudge(profile: FitProfile): number {
  const chest = { recto: -0.28, medio: 0, ancho: 0.38 }[profile.chest]
  const waist = { plana: -0.22, media: 0, curvada: 0.32 }[profile.waist]
  const hips = { delgada: -0.16, media: 0, curvada: 0.26 }[profile.hips]
  const fit = { fitted: -0.48, regular: 0, relaxed: 0.48 }[profile.fit]
  const age =
    profile.age == null ? 0 : profile.age >= 45 ? 0.18 : profile.age <= 22 ? -0.1 : 0
  return chest + waist + hips + fit + age
}

function closestLetter(index: number, availableLetters: string[]): string {
  const clamped = clamp(Math.round(index), 0, LETTER_ORDER.length - 1)
  if (availableLetters.includes(LETTER_ORDER[clamped])) return LETTER_ORDER[clamped]
  let best = availableLetters[0]
  let bestDist = 99
  for (const letter of availableLetters) {
    const dist = Math.abs(LETTER_ORDER.indexOf(letter as (typeof LETTER_ORDER)[number]) - clamped)
    if (dist < bestDist) {
      best = letter
      bestDist = dist
    }
  }
  return best
}

function availableLetterSizes(availableSizes?: string[]): string[] {
  if (!availableSizes || availableSizes.length === 0) {
    return OFFICIAL_SPECS.map((row) => row.size)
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

export function findSpec(size: string): GarmentSpec | undefined {
  const normalized = normalizeSize(size)
  const letter = NUMERIC_TO_LETTER[normalized] ?? normalized
  return GARMENT_SPECS.find((row) => row.size === letter)
}

export function recommendSize(
  profile: FitProfile,
  availableSizes?: string[]
): SizeRecommendation {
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
    }
  }

  const letters = availableLetterSizes(availableSizes)
  const usableSpecs = GARMENT_SPECS.filter((spec) =>
    letters.length === 0 ? spec.official : letters.includes(spec.size)
  )
  const ranked = usableSpecs
    .map((spec) => ({ spec, score: specScore(spec, profile.height, profile.weight) }))
    .sort((a, b) => a.score - b.score)

  if (ranked.length === 0) {
    return {
      size: "—",
      confidence: "baja",
      verdict: "true",
      summary: "No hay una curva de talles para esta prenda.",
      detail: "Consultá por WhatsApp y te confirmamos el calce.",
    }
  }

  const best = ranked[0]
  const second = ranked[1]
  const bestIndex = LETTER_ORDER.indexOf(best.spec.size as (typeof LETTER_ORDER)[number])
  const nudged = bestIndex + shapeNudge(profile)
  const closeRace = Boolean(second && Math.abs(best.score - second.score) <= 2)
  const pickedLetter = closestLetter(nudged, usableSpecs.map((row) => row.size))
  const spec = findSpec(pickedLetter) ?? best.spec
  const alternateLetter =
    closeRace && second && second.spec.size !== pickedLetter ? second.spec.size : undefined

  const verdict: FitVerdict =
    profile.fit === "fitted" ? "snug" : profile.fit === "relaxed" ? "easy" : "true"
  const confidence: SizeRecommendation["confidence"] =
    best.score === 0 && !closeRace ? "alta" : best.score <= 4 ? "media" : "baja"

  const mappedToAvailable = mapLetterToAvailable(pickedLetter, availableSizes)

  return {
    size: mappedToAvailable,
    alternate: alternateLetter ? mapLetterToAvailable(alternateLetter, availableSizes) : undefined,
    confidence,
    verdict,
    spec,
    summary: `Tu talle sugerido es ${mappedToAvailable}.`,
    detail: alternateLetter
      ? `Estás entre ${pickedLetter} y ${alternateLetter}. Preferencia ${FIT_LABELS[profile.fit].toLowerCase()}: nos quedamos con ${pickedLetter}. La prenda puede variar 1–3 cm por medición manual.`
      : `Curva del proveedor: pecho ${spec.chest} cm · hombro ${spec.shoulder} cm · largo ${spec.length} cm. Podés bajar un talle para un calce más slim, o subir para un look oversized.`,
  }
}

function mapLetterToAvailable(letter: string, availableSizes?: string[]): string {
  if (!availableSizes || availableSizes.length === 0) return letter
  const normalized = availableSizes.map((size) => ({ raw: size, key: normalizeSize(size) }))
  const exact = normalized.find((item) => item.key === letter)
  if (exact) return exact.raw
  const numeric = Object.entries(NUMERIC_TO_LETTER).find(([, value]) => value === letter)?.[0]
  const numericMatch = numeric ? normalized.find((item) => item.key === numeric) : undefined
  if (numericMatch) return numericMatch.raw
  return letter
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
