export type FitPreference = "fitted" | "regular" | "relaxed"

export type GarmentFamily = "tops" | "bottoms" | "dresses" | "outerwear" | "onesize"

export type BodyMeasurements = {
  height: number
  bust: number
  waist: number
  hips: number
}

export type FitProfile = BodyMeasurements & {
  fit: FitPreference
}

export type SizeRow = {
  size: string
  bustMin: number
  bustMax: number
  waistMin: number
  waistMax: number
  hipsMin: number
  hipsMax: number
  notes?: string
}

export type SizeChart = {
  family: GarmentFamily
  label: string
  hint: string
  primary: Array<keyof Pick<BodyMeasurements, "bust" | "waist" | "hips">>
  rows: SizeRow[]
}

export type FitVerdict = "snug" | "true" | "easy"

export type SizeRecommendation = {
  size: string
  alternate?: string
  confidence: "alta" | "media" | "baja"
  verdict: FitVerdict
  summary: string
  detail: string
  inChart: boolean
  uniqueFit?: "ok" | "snug" | "loose" | "small" | "large"
}

export const FIT_STORAGE_KEY = "atto_fit_profile"

export const DEFAULT_FIT_PROFILE: FitProfile = {
  height: 165,
  bust: 90,
  waist: 72,
  hips: 96,
  fit: "regular",
}

export const MEASUREMENT_BOUNDS = {
  height: { min: 145, max: 195, step: 1, label: "Altura", unit: "cm" },
  bust: { min: 76, max: 124, step: 1, label: "Busto", unit: "cm" },
  waist: { min: 56, max: 118, step: 1, label: "Cintura", unit: "cm" },
  hips: { min: 80, max: 132, step: 1, label: "Cadera", unit: "cm" },
} as const

const LETTER_ROWS: SizeRow[] = [
  { size: "XS", bustMin: 80, bustMax: 84, waistMin: 60, waistMax: 64, hipsMin: 86, hipsMax: 90 },
  { size: "S", bustMin: 84, bustMax: 88, waistMin: 64, waistMax: 68, hipsMin: 90, hipsMax: 94 },
  { size: "M", bustMin: 88, bustMax: 94, waistMin: 68, waistMax: 74, hipsMin: 94, hipsMax: 100 },
  { size: "L", bustMin: 94, bustMax: 100, waistMin: 74, waistMax: 80, hipsMin: 100, hipsMax: 106 },
  { size: "XL", bustMin: 100, bustMax: 108, waistMin: 80, waistMax: 88, hipsMin: 106, hipsMax: 114 },
]

const NUMERIC_ROWS: SizeRow[] = [
  { size: "1", bustMin: 84, bustMax: 88, waistMin: 64, waistMax: 68, hipsMin: 90, hipsMax: 94, notes: "Equivale a S" },
  { size: "2", bustMin: 88, bustMax: 94, waistMin: 68, waistMax: 74, hipsMin: 94, hipsMax: 100, notes: "Equivale a M" },
  { size: "3", bustMin: 94, bustMax: 100, waistMin: 74, waistMax: 80, hipsMin: 100, hipsMax: 106, notes: "Equivale a L" },
]

const UNIQUE_ROW: SizeRow = {
  size: "U",
  bustMin: 82,
  bustMax: 100,
  waistMin: 62,
  waistMax: 82,
  hipsMin: 88,
  hipsMax: 108,
  notes: "Talle único — calce amplio pensado para S a L",
}

function withEase(rows: SizeRow[], ease: number): SizeRow[] {
  return rows.map((row) => ({
    ...row,
    bustMin: row.bustMin + ease,
    bustMax: row.bustMax + ease,
    waistMin: row.waistMin + Math.round(ease * 0.5),
    waistMax: row.waistMax + Math.round(ease * 0.5),
  }))
}

export const SIZE_CHARTS: Record<GarmentFamily, SizeChart> = {
  tops: {
    family: "tops",
    label: "Remeras, musculosas, camisas y bodys",
    hint: "Prioriza busto. Si estás entre dos talles, el regular queda true-to-size.",
    primary: ["bust", "waist"],
    rows: LETTER_ROWS,
  },
  bottoms: {
    family: "bottoms",
    label: "Shorts, tights y polleras",
    hint: "Prioriza cintura y cadera. El talle numérico 1/2/3 equivale a S/M/L.",
    primary: ["waist", "hips"],
    rows: LETTER_ROWS,
  },
  dresses: {
    family: "dresses",
    label: "Vestidos y soleras",
    hint: "Cruza busto, cintura y cadera. Si medís más de 175 cm y estás entre dos, subí un talle.",
    primary: ["bust", "waist", "hips"],
    rows: LETTER_ROWS,
  },
  outerwear: {
    family: "outerwear",
    label: "Camperas, windbreakers y blazers",
    hint: "Llevan holgura de capa. El talle sigue el busto con ease técnico.",
    primary: ["bust"],
    rows: withEase(LETTER_ROWS, 4),
  },
  onesize: {
    family: "onesize",
    label: "Talle único y accesorios",
    hint: "Cubre un rango S–L. Si tu medida queda fuera, consultá por WhatsApp.",
    primary: ["bust", "waist", "hips"],
    rows: [UNIQUE_ROW],
  },
}

const FAMILY_BY_SLUG: Record<string, GarmentFamily> = {
  "remeras-musculosas": "tops",
  "remeras-mangas-cortas": "tops",
  camisas: "tops",
  "musculosas-de-vestir": "tops",
  "chalecos-y-remeras-tejidas": "tops",
  bodys: "tops",
  "soleras-noche": "dresses",
  "vestidos-largos-y-cortos": "dresses",
  "polleras-largas-y-cortas": "bottoms",
  shorts: "bottoms",
  "shorts-tights": "bottoms",
  "camperas-windbreakers": "outerwear",
  "camperas-y-blazer": "outerwear",
  "accesorios-trail": "onesize",
  "gorras-headwear": "onesize",
}

export function familyFromCategorySlug(slug?: string | null): GarmentFamily {
  if (!slug) return "tops"
  return FAMILY_BY_SLUG[slug] ?? "tops"
}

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

export function mid(min: number, max: number): number {
  return (min + max) / 2
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function parseFitProfile(raw: unknown): FitProfile | null {
  if (!raw || typeof raw !== "object") return null
  const value = raw as Record<string, unknown>
  const height = Number(value.height)
  const bust = Number(value.bust)
  const waist = Number(value.waist)
  const hips = Number(value.hips)
  const fit = value.fit
  if (![height, bust, waist, hips].every((n) => Number.isFinite(n))) return null
  if (fit !== "fitted" && fit !== "regular" && fit !== "relaxed") return null
  return {
    height: clamp(height, MEASUREMENT_BOUNDS.height.min, MEASUREMENT_BOUNDS.height.max),
    bust: clamp(bust, MEASUREMENT_BOUNDS.bust.min, MEASUREMENT_BOUNDS.bust.max),
    waist: clamp(waist, MEASUREMENT_BOUNDS.waist.min, MEASUREMENT_BOUNDS.waist.max),
    hips: clamp(hips, MEASUREMENT_BOUNDS.hips.min, MEASUREMENT_BOUNDS.hips.max),
    fit,
  }
}

function dimDistance(value: number, min: number, max: number): number {
  if (value >= min && value <= max) return 0
  if (value < min) return min - value
  return value - max
}

function rowScore(
  row: SizeRow,
  measurements: BodyMeasurements,
  primary: SizeChart["primary"]
): number {
  const weights: Record<(typeof primary)[number], number> = {
    bust: primary.includes("bust") ? (primary[0] === "bust" ? 1.4 : 1) : 0.35,
    waist: primary.includes("waist") ? (primary[0] === "waist" ? 1.4 : 1) : 0.35,
    hips: primary.includes("hips") ? (primary[0] === "hips" ? 1.4 : 1) : 0.35,
  }
  return (
    dimDistance(measurements.bust, row.bustMin, row.bustMax) * weights.bust +
    dimDistance(measurements.waist, row.waistMin, row.waistMax) * weights.waist +
    dimDistance(measurements.hips, row.hipsMin, row.hipsMax) * weights.hips
  )
}

function uniqueVerdict(row: SizeRow, measurements: BodyMeasurements): SizeRecommendation["uniqueFit"] {
  const distances = [
    dimDistance(measurements.bust, row.bustMin, row.bustMax),
    dimDistance(measurements.waist, row.waistMin, row.waistMax),
    dimDistance(measurements.hips, row.hipsMin, row.hipsMax),
  ]
  const maxDistance = Math.max(...distances)
  const overBust = measurements.bust > row.bustMax
  const underBust = measurements.bust < row.bustMin
  if (maxDistance === 0) {
    const bustMid = mid(row.bustMin, row.bustMax)
    if (measurements.bust <= bustMid - 4) return "loose"
    if (measurements.bust >= bustMid + 4) return "snug"
    return "ok"
  }
  if (overBust || measurements.waist > row.waistMax || measurements.hips > row.hipsMax) {
    return maxDistance > 8 ? "small" : "snug"
  }
  if (underBust) return maxDistance > 8 ? "large" : "loose"
  return "snug"
}

function verdictFromEase(ease: number): FitVerdict {
  if (ease < -2) return "snug"
  if (ease > 6) return "easy"
  return "true"
}

function confidenceFromScore(score: number, closeRace: boolean): SizeRecommendation["confidence"] {
  if (closeRace) return "media"
  if (score <= 1) return "alta"
  if (score <= 5) return "media"
  return "baja"
}

export function chartRowsForAvailableSizes(chart: SizeChart, availableSizes?: string[]): SizeRow[] {
  if (!availableSizes || availableSizes.length === 0) return chart.rows

  const normalized = availableSizes.map(normalizeSize)
  const matched = chart.rows.filter((row) => normalized.includes(normalizeSize(row.size)))

  if (normalized.includes("U") && !matched.some((row) => row.size === "U")) {
    matched.push(UNIQUE_ROW)
  }

  for (const row of NUMERIC_ROWS) {
    if (normalized.includes(row.size) && !matched.some((item) => item.size === row.size)) {
      matched.push(row)
    }
  }

  if (matched.length > 0) return matched

  return chart.rows
}

export function recommendSize(
  profile: FitProfile,
  family: GarmentFamily,
  availableSizes?: string[]
): SizeRecommendation {
  const chart = SIZE_CHARTS[family]
  const rows = chartRowsForAvailableSizes(chart, availableSizes)
  const onlyUnique = rows.length === 1 && normalizeSize(rows[0].size) === "U"

  if (onlyUnique || (availableSizes?.length === 1 && normalizeSize(availableSizes[0]) === "U")) {
    const row = UNIQUE_ROW
    const fit = uniqueVerdict(row, profile)
    const summaries: Record<NonNullable<SizeRecommendation["uniqueFit"]>, string> = {
      ok: "El talle único te cubre con calce pensado.",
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
      detail:
        fit === "small"
          ? "Tus medidas superan el rango del talle único. Escribinos por WhatsApp antes de pedir."
          : "El talle único de Atto está cortado con holgura para moverse. Si preferís más ceñido, buscá prendas con curva S–XL.",
      inChart: true,
      uniqueFit: fit,
    }
  }

  const scored = rows
    .map((row) => ({ row, score: rowScore(row, profile, chart.primary) }))
    .sort((a, b) => a.score - b.score || a.row.size.localeCompare(b.row.size))

  if (scored.length === 0) {
    return {
      size: "—",
      confidence: "baja",
      verdict: "true",
      summary: "No hay una curva de talles para esta prenda.",
      detail: "Consultá por WhatsApp y te armamos el talle a medida del kit.",
      inChart: false,
    }
  }

  let best = scored[0]
  const second = scored[1]
  const closeRace = Boolean(second && Math.abs(best.score - second.score) <= 2)

  if (closeRace && second) {
    const bestMid = mid(best.row.bustMin, best.row.bustMax) + mid(best.row.waistMin, best.row.waistMax)
    const secondMid = mid(second.row.bustMin, second.row.bustMax) + mid(second.row.waistMin, second.row.waistMax)
    if (profile.fit === "fitted") {
      best = bestMid <= secondMid ? best : second
    } else if (profile.fit === "relaxed") {
      best = bestMid >= secondMid ? best : second
    }
  }

  if (profile.height >= 175 && closeRace && second) {
    const tallerPrefersLarger =
      mid(second.row.bustMin, second.row.bustMax) > mid(best.row.bustMin, best.row.bustMax)
    if (tallerPrefersLarger && profile.fit !== "fitted") best = second
  }

  const primaryKey = chart.primary[0]
  const bodyValue = profile[primaryKey]
  const garmentMid = mid(best.row[`${primaryKey}Min`], best.row[`${primaryKey}Max`])
  const ease = garmentMid - bodyValue
  const verdict = verdictFromEase(ease)
  const alternate =
    closeRace && second && normalizeSize(second.row.size) !== normalizeSize(best.row.size)
      ? second.row.size
      : undefined

  const fitCopy: Record<FitVerdict, string> = {
    snug: "calce ceñido, trail-ready",
    true: "calce true-to-size",
    easy: "calce con holgura de movimiento",
  }

  return {
    size: best.row.size,
    alternate,
    confidence: confidenceFromScore(best.score, closeRace),
    verdict,
    summary: `Tu talle Atto es ${best.row.size} — ${fitCopy[verdict]}.`,
    detail: alternate
      ? `Estás entre ${best.row.size} y ${alternate}. Preferencia ${profile.fit}: nos quedamos con ${best.row.size}.`
      : best.score > 5
        ? "Tus medidas quedan cerca del borde de la curva. Si dudás, escribinos y te confirmamos el calce."
        : "Tus tres medidas caen dentro de la curva de este talle.",
    inChart: true,
  }
}

export function garmentEnvelope(row: SizeRow, family: GarmentFamily) {
  const ease = family === "outerwear" ? 6 : family === "onesize" ? 8 : 3
  return {
    bust: mid(row.bustMin, row.bustMax) + ease,
    waist: mid(row.waistMin, row.waistMax) + (family === "bottoms" ? 2 : ease),
    hips: mid(row.hipsMin, row.hipsMax) + (family === "tops" ? 2 : ease),
  }
}

export function findRowForSize(size: string, family: GarmentFamily): SizeRow | undefined {
  const normalized = normalizeSize(size)
  if (normalized === "U") return UNIQUE_ROW
  return SIZE_CHARTS[family].rows.find((row) => normalizeSize(row.size) === normalized) ??
    NUMERIC_ROWS.find((row) => row.size === normalized) ??
    LETTER_ROWS.find((row) => row.size === normalized)
}

export const FIT_LABELS: Record<FitPreference, string> = {
  fitted: "Ceñido",
  regular: "Regular",
  relaxed: "Holgado",
}

export const VERDICT_LABELS: Record<FitVerdict, string> = {
  snug: "CEÑIDO",
  true: "TRUE FIT",
  easy: "HOLGADO",
}

export const HOW_TO_MEASURE = [
  {
    id: "bust",
    title: "Busto",
    body: "Cinta horizontal en la parte más amplia del pecho, pasándola por debajo de las axilas. Sin apretar.",
  },
  {
    id: "waist",
    title: "Cintura",
    body: "En la parte más angosta del torso, unos centímetros arriba del ombligo. Respirá normal.",
  },
  {
    id: "hips",
    title: "Cadera",
    body: "En la parte más amplia de caderas y glúteos, con los pies juntos.",
  },
  {
    id: "height",
    title: "Altura",
    body: "Sin calzado, espalda contra la pared. Sirve para vestidos, soleras y largo de trail shorts.",
  },
] as const
