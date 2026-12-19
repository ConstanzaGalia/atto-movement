export type HeroMediaType = "image" | "video"

export type HeroMedia = {
  id?: string
  slot_index: number
  image_url: string
  mobile_image_url: string | null
  alt_text: string | null
  visible_on_mobile: boolean
  display_order: number
  media_type: HeroMediaType
}

export const HERO_FRAME_CLASS =
  "relative w-full overflow-hidden bg-neutral-100 aspect-[3/4] md:aspect-[2/1]"

export const HERO_MAX_SLIDES = 8
export const HERO_VIDEO_MAX_BYTES = 40 * 1024 * 1024
export const HERO_AUTOPLAY_MS = 3000
export const HERO_MOBILE_SETTING_KEY = "hero_mobile_images"

export function parseHeroMobileMap(raw: unknown): Record<string, string> {
  let value = raw
  if (typeof value === "string") {
    try {
      value = JSON.parse(value)
    } catch {
      return {}
    }
  }
  if (!value || typeof value !== "object") return {}
  const map: Record<string, string> = {}
  for (const [key, url] of Object.entries(value as Record<string, unknown>)) {
    if (typeof url === "string" && url.length > 0) map[key] = url
  }
  return map
}

export function applyHeroMobileMap(slides: HeroMedia[], map: Record<string, string>): HeroMedia[] {
  return slides.map((slide) => ({
    ...slide,
    mobile_image_url:
      slide.mobile_image_url ||
      (slide.id ? map[slide.id] : undefined) ||
      map[String(slide.slot_index)] ||
      null,
  }))
}

const SEED_HERO_URLS = new Set([
  "/collage1.jpeg",
  "/collage2.jpeg",
  "/collage3.jpeg",
  "/collage4.jpeg",
  "/collage5.jpeg",
  "/collage6.jpeg",
  "/hero-atto-desktop.png",
  "/hero-atto-mobile.png",
  "/mock/gear-01.jpg",
  "/mock/gear-06.jpg",
  "/mock/gear-10.jpg",
  "/mock/gear-15.jpg",
])

export function isSeedHeroUrl(url: string): boolean {
  if (!url.startsWith("/")) return false
  return SEED_HERO_URLS.has(url.split("?")[0])
}

export function heroVideoContentType(fileName: string, mime: string): "video/mp4" | "video/webm" | null {
  if (mime === "video/mp4" || mime === "video/webm") return mime
  const lower = fileName.toLowerCase()
  if (lower.endsWith(".mp4")) return "video/mp4"
  if (lower.endsWith(".webm")) return "video/webm"
  return null
}

export function heroStoragePath(publicUrl: string): string | null {
  const marker = "/product-images/"
  const index = publicUrl.indexOf(marker)
  if (index === -1) return null
  let path = publicUrl.slice(index + marker.length).split("?")[0]
  try {
    path = decodeURIComponent(path)
  } catch {
    return null
  }
  if (!path.startsWith("hero/") || path.includes("..") || path.includes("\\")) return null
  return path
}

export function nextHeroSlotIndex(used: number[]): number {
  if (used.length === 0) return 1
  return Math.max(...used) + 1
}

function asHeroMedia(row: unknown): HeroMedia | null {
  if (!row || typeof row !== "object") return null
  const record = row as Record<string, unknown>
  if (typeof record.image_url !== "string" || record.image_url.length === 0) return null
  if (isSeedHeroUrl(record.image_url)) return null

  const slotIndex = typeof record.slot_index === "number" ? record.slot_index : 0
  const displayOrder = typeof record.display_order === "number" ? record.display_order : slotIndex

  return {
    id: typeof record.id === "string" ? record.id : undefined,
    slot_index: slotIndex,
    image_url: record.image_url,
    mobile_image_url:
      typeof record.mobile_image_url === "string" && record.mobile_image_url.length > 0
        ? record.mobile_image_url
        : null,
    alt_text: typeof record.alt_text === "string" ? record.alt_text : null,
    visible_on_mobile: record.visible_on_mobile !== false,
    display_order: displayOrder,
    media_type: record.media_type === "video" ? "video" : "image",
  }
}

export function heroSlideSources(slide: Pick<HeroMedia, "image_url" | "mobile_image_url">) {
  return {
    desktop: slide.image_url,
    mobile: slide.mobile_image_url || slide.image_url,
  }
}

function byDisplayOrder(a: HeroMedia, b: HeroMedia) {
  return a.display_order - b.display_order || a.slot_index - b.slot_index
}

export function editableHeroSlides(rows: unknown): HeroMedia[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row) => {
    const slide = asHeroMedia(row)
    return slide ? [slide] : []
  }).sort(byDisplayOrder)
}

export function publishedHeroSlides(rows: unknown): HeroMedia[] {
  const slides = editableHeroSlides(rows)
  let videoKept = false
  const singleVideo = slides.filter((slide) => {
    if (slide.media_type !== "video") return true
    if (videoKept) return false
    videoKept = true
    return true
  })
  return singleVideo.slice(0, HERO_MAX_SLIDES)
}
