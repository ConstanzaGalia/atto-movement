"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { ChevronDown, ChevronUp, Film, ImageIcon, Smartphone, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/supabase/client"
import {
  HERO_MAX_SLIDES,
  HERO_MOBILE_SETTING_KEY,
  HERO_VIDEO_MAX_BYTES,
  applyHeroMobileMap,
  editableHeroSlides,
  heroStoragePath,
  heroVideoContentType,
  isSeedHeroUrl,
  nextHeroSlotIndex,
  parseHeroMobileMap,
  type HeroMedia,
} from "@/lib/hero-images"

type SlideState = HeroMedia & { id: string }

function friendlyError(message: string) {
  if (message.includes("mobile_image_url")) {
    return "Falta actualizar la base para guardar la foto vertical del celular."
  }
  if (message.includes("media_type") || message.includes("schema cache")) {
    return "Falta actualizar la base para poder guardar fotos y video del hero."
  }
  if (message.includes("slot_index")) {
    return "Falta actualizar la base para sacar el límite de 6 fotos."
  }
  if (message.includes("hero_images_single_video") || message.includes("duplicate key")) {
    return "Solo se puede guardar un video en el hero."
  }
  return message
}

async function readError(response: Response) {
  try {
    const body = await response.json()
    return typeof body.error === "string" ? body.error : "No se pudo completar la acción"
  } catch {
    return "No se pudo completar la acción"
  }
}

async function deleteStoredMedia(url: string | null | undefined) {
  if (!url || !heroStoragePath(url)) return
  await fetch("/api/upload/hero-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete", url }),
  })
}

async function uploadHeroPhoto(file: File, oldUrl?: string | null) {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("folder", "hero")
  if (oldUrl) formData.append("oldImageUrl", oldUrl)
  const response = await fetch("/api/upload/image", { method: "POST", body: formData })
  if (!response.ok) throw new Error(await readError(response))
  const { url } = await response.json()
  if (typeof url !== "string" || url.length === 0) throw new Error("No se pudo subir la foto")
  return url
}

export function HeroSettingsManager() {
  const [slides, setSlides] = useState<SlideState[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [uploading, setUploading] = useState<"image" | "video" | "mobile" | null>(null)
  const [mobileUploadingId, setMobileUploadingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const mobileInputRef = useRef<HTMLInputElement>(null)
  const mobileTargetRef = useRef<string | null>(null)
  const reservedRef = useRef<number[]>([])
  const loadedRef = useRef<SlideState[]>([])
  const seedIdsRef = useRef<string[]>([])
  const supabase = createClient()

  const fetchHeroImages = async (silent = false) => {
    if (!silent) setIsLoading(true)
    const [{ data, error }, { data: mobileSetting }] = await Promise.all([
      supabase.from("hero_images").select("*").order("display_order", { ascending: true }),
      supabase.from("site_settings").select("value").eq("key", HERO_MOBILE_SETTING_KEY).maybeSingle(),
    ])

    if (error) {
      setMessage(friendlyError(error.message))
      setSlides([])
      setIsLoading(false)
      return
    }

    const rows = data ?? []
    reservedRef.current = rows
      .map((row) => row.slot_index)
      .filter((slot): slot is number => typeof slot === "number")
    seedIdsRef.current = rows
      .filter((row) => typeof row.image_url === "string" && isSeedHeroUrl(row.image_url) && typeof row.id === "string")
      .map((row) => row.id as string)

    const editable = applyHeroMobileMap(
      editableHeroSlides(rows).map((slide) => ({
        ...slide,
        id: slide.id || `temp-${slide.slot_index}`,
      })),
      parseHeroMobileMap(mobileSetting?.value)
    )
    loadedRef.current = editable
    setSlides(editable)
    if (!silent) setIsLoading(false)
  }

  useEffect(() => {
    fetchHeroImages()
  }, [])

  const videoCount = slides.filter((slide) => slide.media_type === "video").length
  const atCapacity = slides.length >= HERO_MAX_SLIDES

  const appendSlide = (media: Pick<SlideState, "image_url" | "media_type" | "alt_text">) => {
    setSlides((prev) => {
      const slotIndex = nextHeroSlotIndex([...reservedRef.current, ...prev.map((slide) => slide.slot_index)])
      reservedRef.current = [...reservedRef.current, slotIndex]
      return [
        ...prev,
        {
          id: `temp-${crypto.randomUUID()}`,
          slot_index: slotIndex,
          image_url: media.image_url,
          mobile_image_url: null,
          alt_text: media.alt_text,
          visible_on_mobile: true,
          display_order: prev.length + 1,
          media_type: media.media_type,
        },
      ]
    })
  }

  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || atCapacity) return

    setUploading("image")
    setMessage(null)
    try {
      const url = await uploadHeroPhoto(file)
      appendSlide({ image_url: url, media_type: "image", alt_text: "" })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo subir la foto")
    } finally {
      setUploading(null)
    }
  }

  const handleMobilePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    const targetId = mobileTargetRef.current
    event.target.value = ""
    mobileTargetRef.current = null
    if (!file || !targetId) return

    const current = slides.find((slide) => slide.id === targetId)
    if (!current || current.media_type === "video") return

    setUploading("mobile")
    setMobileUploadingId(targetId)
    setMessage(null)
    try {
      const url = await uploadHeroPhoto(file, current.mobile_image_url)
      setSlides((prev) =>
        prev.map((slide) => (slide.id === targetId ? { ...slide, mobile_image_url: url } : slide))
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo subir la foto vertical")
    } finally {
      setUploading(null)
      setMobileUploadingId(null)
    }
  }

  const handleVideo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || atCapacity || videoCount > 0) return

    const contentType = heroVideoContentType(file.name, file.type)
    if (!contentType) {
      setMessage("El video tiene que ser MP4 o WebM.")
      return
    }
    if (file.size > HERO_VIDEO_MAX_BYTES) {
      setMessage("El video supera el máximo de 40 MB.")
      return
    }

    setUploading("video")
    setMessage(null)
    try {
      const response = await fetch("/api/upload/hero-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, contentType, size: file.size }),
      })
      if (!response.ok) throw new Error(await readError(response))
      const { path, token, publicUrl } = await response.json()
      const { error } = await supabase.storage.from("product-images").uploadToSignedUrl(path, token, file, {
        contentType,
      })
      if (error) throw new Error(error.message)
      appendSlide({ image_url: publicUrl, media_type: "video", alt_text: "" })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo subir el video")
    } finally {
      setUploading(null)
    }
  }

  const moveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= slides.length) return
    setSlides((prev) => {
      const next = [...prev]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const removeSlide = async (slide: SlideState) => {
    const label = slide.media_type === "video" ? "el video" : "esta foto"
    if (!confirm(`¿Quitar ${label} del hero?`)) return
    setSlides((prev) => prev.filter((item) => item.id !== slide.id))
    if (slide.id.startsWith("temp-")) {
      await deleteStoredMedia(slide.image_url)
      await deleteStoredMedia(slide.mobile_image_url)
    }
  }

  const removeMobilePhoto = async (slide: SlideState) => {
    if (!slide.mobile_image_url) return
    if (!confirm("¿Quitar la foto vertical de este slide?")) return
    const url = slide.mobile_image_url
    setSlides((prev) =>
      prev.map((item) => (item.id === slide.id ? { ...item, mobile_image_url: null } : item))
    )
    if (slide.id.startsWith("temp-")) await deleteStoredMedia(url)
  }

  const handleSave = async () => {
    if (slides.filter((slide) => slide.media_type === "video").length > 1) {
      setMessage("Dejá un solo video en el hero.")
      return
    }
    if (slides.length === 0 && loadedRef.current.length > 0) {
      if (!confirm("El hero va a volver al banner de siempre. ¿Guardar?")) return
    }

    setIsSaving(true)
    setMessage(null)
    try {
      const keptIds = new Set(slides.filter((slide) => !slide.id.startsWith("temp-")).map((slide) => slide.id))
      const removed = loadedRef.current.filter((slide) => !keptIds.has(slide.id))
      const idsToDelete = [...seedIdsRef.current, ...removed.map((slide) => slide.id)]

      if (idsToDelete.length > 0) {
        const { error } = await supabase.from("hero_images").delete().in("id", idsToDelete)
        if (error) throw new Error(error.message)
      }

      const { error: columnProbe } = await supabase.from("hero_images").select("mobile_image_url").limit(1)
      const canStoreMobileColumn = !columnProbe

      const mobileMap: Record<string, string> = {}

      for (const [index, slide] of slides.entries()) {
        const payload: Record<string, unknown> = {
          image_url: slide.image_url,
          alt_text: slide.alt_text?.trim() || (slide.media_type === "video" ? "Video de Atto" : "Foto de Atto"),
          visible_on_mobile: true,
          display_order: index + 1,
          media_type: slide.media_type,
          updated_at: new Date().toISOString(),
        }
        if (canStoreMobileColumn) payload.mobile_image_url = slide.mobile_image_url

        let persistedId = slide.id
        if (slide.id.startsWith("temp-")) {
          const { data, error } = await supabase
            .from("hero_images")
            .insert({
              ...payload,
              slot_index: slide.slot_index,
            })
            .select("id")
            .single()
          if (error) throw new Error(error.message)
          persistedId = data?.id || slide.id
        } else {
          const { error } = await supabase.from("hero_images").update(payload).eq("id", slide.id)
          if (error) throw new Error(error.message)
        }
        if (slide.mobile_image_url) {
          mobileMap[persistedId] = slide.mobile_image_url
          mobileMap[String(slide.slot_index)] = slide.mobile_image_url
        }
      }

      const { error: settingError } = await supabase.from("site_settings").upsert(
        {
          key: HERO_MOBILE_SETTING_KEY,
          value: JSON.stringify(mobileMap),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      )
      if (settingError) throw new Error(settingError.message)

      const discardedMobile = loadedRef.current.flatMap((previous) => {
        const next = slides.find((slide) => slide.id === previous.id)
        if (!previous.mobile_image_url) return []
        if (!next || next.mobile_image_url !== previous.mobile_image_url) return [previous.mobile_image_url]
        return []
      })

      await Promise.all([
        ...removed.flatMap((slide) => [deleteStoredMedia(slide.image_url), deleteStoredMedia(slide.mobile_image_url)]),
        ...discardedMobile.map((url) => deleteStoredMedia(url)),
      ])
      await fetchHeroImages(true)
      setMessage("Hero guardado")
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo guardar el hero"
      setMessage(friendlyError(message))
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  const missingMobile = slides.filter((slide) => slide.media_type === "image" && !slide.mobile_image_url).length

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Hero</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Fotos y un video para la franja de la página principal. Con una sola pieza se muestra fija. Con dos o más, rota sola.
        </p>
      </div>

      <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
        <p className="font-medium">Cómo se ve</p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Escritorio: JPG, PNG o WebP horizontal, 1920×1000 px, hasta 5 MB.</li>
          <li>Celular: la misma pieza en vertical, 1080×1350 px (3:4). Si no hay vertical, se recorta la horizontal.</li>
          <li>Video: uno solo, MP4 o WebM, hasta 40 MB. Arranca sin sonido. Sirve para ambas vistas.</li>
          <li>Hasta 8 piezas. El orden de esta lista es el orden del carrusel.</li>
          <li>Cada pieza se muestra 3 segundos. Si alguien activa el sonido, el video sigue hasta que termina.</li>
          <li>Si no hay nada guardado, la home sigue con el banner actual.</li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={handlePhoto}
        />
        <input
          ref={mobileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={handleMobilePhoto}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/webm,.mp4,.webm"
          className="sr-only"
          onChange={handleVideo}
        />
        <Button
          type="button"
          variant="outline"
          disabled={atCapacity || uploading !== null}
          onClick={() => photoInputRef.current?.click()}
        >
          <ImageIcon className="h-4 w-4" />
          {uploading === "image" ? "Subiendo foto..." : "Agregar foto"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={atCapacity || videoCount > 0 || uploading !== null}
          onClick={() => videoInputRef.current?.click()}
        >
          <Film className="h-4 w-4" />
          {uploading === "video" ? "Subiendo video..." : "Agregar video"}
        </Button>
      </div>

      {slides.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Todavía no hay piezas. La home muestra el banner actual.</p>
          <div className="grid max-w-md grid-cols-2 gap-3">
            <div className="relative aspect-[2/1] overflow-hidden border bg-muted">
              <Image src="/hero-atto-desktop.png" alt="Banner escritorio" fill className="object-cover" />
            </div>
            <div className="relative mx-auto aspect-[3/4] w-28 overflow-hidden border bg-muted">
              <Image src="/hero-atto-mobile.png" alt="Banner celular" fill className="object-cover" />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {slides.map((slide, index) => (
            <div key={slide.id} className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:flex-row">
              <div className="flex gap-3">
                <div className="space-y-1">
                  <p className="font-technical-micro text-muted-foreground">Escritorio</p>
                  <div className="relative aspect-[2/1] w-40 overflow-hidden border bg-muted sm:w-56">
                    {slide.media_type === "video" ? (
                      <video src={slide.image_url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <Image src={slide.image_url} alt={slide.alt_text || `Foto ${index + 1}`} fill className="object-cover" />
                    )}
                  </div>
                </div>
                {slide.media_type === "image" && (
                  <div className="space-y-1">
                    <p className="font-technical-micro text-muted-foreground">Celular</p>
                    <div className="relative aspect-[3/4] w-24 overflow-hidden border bg-muted sm:w-28">
                      {slide.mobile_image_url ? (
                        <Image
                          src={slide.mobile_image_url}
                          alt={`${slide.alt_text || "Foto"} vertical`}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-2 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
                          Falta vertical
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">
                    {slide.media_type === "video"
                      ? "Video"
                      : `Foto ${slides.slice(0, index + 1).filter((item) => item.media_type === "image").length}`}
                  </h3>
                  <div className="flex gap-1">
                    <Button type="button" variant="outline" size="icon" disabled={index === 0} onClick={() => moveSlide(index, -1)} aria-label="Subir">
                      <ChevronUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={index === slides.length - 1}
                      onClick={() => moveSlide(index, 1)}
                      aria-label="Bajar"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="outline" size="icon" onClick={() => removeSlide(slide)} aria-label="Quitar">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {slide.media_type === "image" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading !== null}
                      onClick={() => {
                        mobileTargetRef.current = slide.id
                        mobileInputRef.current?.click()
                      }}
                    >
                      <Smartphone className="h-4 w-4" />
                      {mobileUploadingId === slide.id
                        ? "Subiendo..."
                        : slide.mobile_image_url
                          ? "Cambiar vertical"
                          : "Subir vertical"}
                    </Button>
                    {slide.mobile_image_url && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeMobilePhoto(slide)}>
                        Quitar vertical
                      </Button>
                    )}
                  </div>
                )}
                <div>
                  <Label htmlFor={`hero-alt-${slide.id}`} className="mb-2 block text-sm">
                    {slide.media_type === "video" ? "Descripción" : "Texto alternativo"}
                  </Label>
                  <Input
                    id={`hero-alt-${slide.id}`}
                    value={slide.alt_text || ""}
                    placeholder={slide.media_type === "video" ? "Video de Atto" : "Foto de Atto"}
                    onChange={(event) =>
                      setSlides((prev) =>
                        prev.map((item) => (item.id === slide.id ? { ...item, alt_text: event.target.value } : item))
                      )
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {missingMobile > 0 && (
        <p className="text-sm text-amber-700">
          {missingMobile === 1
            ? "Hay 1 foto sin versión vertical. En el celular se va a recortar la horizontal."
            : `Hay ${missingMobile} fotos sin versión vertical. En el celular se van a recortar las horizontales.`}
        </p>
      )}

      {videoCount > 1 && (
        <p className="text-sm text-amber-700">Hay más de un video. Dejá uno solo antes de guardar.</p>
      )}

      <div className="flex items-center justify-end gap-3">
        {message && <span className="text-sm text-muted-foreground">{message}</span>}
        <Button type="button" onClick={handleSave} disabled={isSaving || uploading !== null}>
          {isSaving ? "Guardando..." : "Guardar hero"}
        </Button>
      </div>
    </div>
  )
}
