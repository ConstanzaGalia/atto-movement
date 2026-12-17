"use client"

import { useEffect, useRef, useState, type FocusEvent } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react"
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel"
import { HERO_AUTOPLAY_MS, type HeroMedia } from "@/lib/hero-images"

const frameClass = "relative w-full overflow-hidden bg-neutral-100 aspect-[3/2] md:aspect-[2/1]"

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  return reduced
}

function slideLabel(slide: HeroMedia, index: number) {
  if (slide.alt_text) return slide.alt_text
  return slide.media_type === "video" ? `Video ${index + 1}` : `Foto ${index + 1}`
}

function HeroVideo({
  slide,
  index,
  active,
  loop,
  soundOn,
  reduced,
  onEnded,
  onReady,
}: {
  slide: HeroMedia
  index: number
  active: boolean
  loop: boolean
  soundOn: boolean
  reduced: boolean
  onEnded?: () => void
  onReady: (index: number, node: HTMLVideoElement | null) => void
}) {
  return (
    <video
      ref={(node) => onReady(index, node)}
      src={slide.image_url}
      className="absolute inset-0 h-full w-full object-cover"
      muted={!soundOn || !active}
      playsInline
      loop={loop}
      controls={reduced}
      autoPlay={active && !reduced}
      preload={active ? "auto" : "metadata"}
      disablePictureInPicture
      aria-label={slideLabel(slide, index)}
      onEnded={onEnded}
    />
  )
}

function SoundButton({
  soundOn,
  onToggle,
  className,
}: {
  soundOn: boolean
  onToggle: () => void
  className: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={soundOn}
      aria-label={soundOn ? "Silenciar video" : "Activar sonido"}
      className={`absolute z-10 flex h-9 w-9 items-center justify-center bg-black/55 text-white hover:bg-black ${className}`}
    >
      {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </button>
  )
}

function HeroSingleVideo({ slide }: { slide: HeroMedia }) {
  const reduced = useReducedMotion()
  const [soundOn, setSoundOn] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = !soundOn
    if (reduced) {
      video.pause()
      return
    }
    video.play().catch(() => {})
  }, [reduced, soundOn])

  return (
    <div className={frameClass} aria-label="Video del inicio">
      <HeroVideo
        slide={slide}
        index={0}
        active
        loop
        soundOn={soundOn}
        reduced={reduced}
        onReady={(_index, node) => {
          videoRef.current = node
        }}
      />
      {!reduced && (
        <SoundButton soundOn={soundOn} onToggle={() => setSoundOn((value) => !value)} className="bottom-3 right-3" />
      )}
    </div>
  )
}

export function HeroCarousel({ slides }: { slides: HeroMedia[] }) {
  if (slides.length === 1 && slides[0].media_type === "video") {
    return <HeroSingleVideo slide={slides[0]} />
  }

  return <HeroSlideshow slides={slides} />
}

function HeroSlideshow({ slides }: { slides: HeroMedia[] }) {
  const reduced = useReducedMotion()
  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const videoRefs = useRef(new Map<number, HTMLVideoElement>())
  const hasVideo = slides.some((slide) => slide.media_type === "video")
  const currentIsVideo = slides[current]?.media_type === "video"

  useEffect(() => {
    if (!api) return
    const onSelect = () => setCurrent(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect)
    return () => {
      api.off("select", onSelect)
    }
  }, [api])

  useEffect(() => {
    if (slides[current]?.media_type !== "video") setSoundOn(false)
  }, [current, slides])

  useEffect(() => {
    videoRefs.current.forEach((video, index) => {
      const active = index === current
      video.muted = active ? !soundOn : true
      if (!active || reduced) video.pause()
    })
  }, [current, reduced, soundOn])

  useEffect(() => {
    const activeVideo = videoRefs.current.get(current)
    if (!activeVideo || reduced) return
    activeVideo.currentTime = 0
    activeVideo.play().catch(() => {})
  }, [current, reduced])

  const snapLock = useRef(false)

  const go = (direction: 1 | -1) => {
    if (!api || snapLock.current) return
    snapLock.current = true
    queueMicrotask(() => {
      snapLock.current = false
    })
    if (direction === 1) {
      if (api.canScrollNext()) api.scrollNext()
      else api.scrollTo(0)
      return
    }
    if (api.canScrollPrev()) api.scrollPrev()
    else api.scrollTo(slides.length - 1)
  }

  useEffect(() => {
    if (!api || slides.length < 2 || reduced || paused || soundOn) return
    const timer = window.setTimeout(() => go(1), HERO_AUTOPLAY_MS)
    return () => window.clearTimeout(timer)
  }, [api, current, paused, reduced, slides.length, soundOn])

  const releaseFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
  }

  return (
    <Carousel
      setApi={setApi}
      opts={{ loop: !hasVideo, align: "start" }}
      aria-label="Fotos y video del inicio"
      className="w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={releaseFocus}
    >
      <CarouselContent className="ml-0">
        {slides.map((slide, index) => (
          <CarouselItem key={slide.id ?? `${slide.slot_index}-${slide.image_url}`} className="pl-0">
            <div className={frameClass}>
              {slide.media_type === "video" ? (
                <HeroVideo
                  slide={slide}
                  index={index}
                  active={index === current}
                  loop={!soundOn}
                  soundOn={soundOn && index === current}
                  reduced={reduced}
                  onReady={(slideIndex, node) => {
                    if (node) videoRefs.current.set(slideIndex, node)
                    else videoRefs.current.delete(slideIndex)
                  }}
                  onEnded={() => {
                    if (!soundOn || index !== current) return
                    setSoundOn(false)
                    go(1)
                  }}
                />
              ) : (
                <Image
                  src={slide.image_url}
                  alt={slideLabel(slide, index)}
                  fill
                  priority={index === 0}
                  sizes="100vw"
                  className="object-cover"
                />
              )}
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>

      <button
        type="button"
        onClick={() => go(-1)}
        aria-label="Anterior"
        className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-black/55 text-white hover:bg-black"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label="Siguiente"
        className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-black/55 text-white hover:bg-black"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {slides.map((slide, index) => (
          <button
            key={slide.id ?? slide.slot_index}
            type="button"
            aria-label={`Ir a ${slide.media_type === "video" ? "video" : `foto ${index + 1}`}`}
            aria-current={index === current}
            onClick={() => api?.scrollTo(index)}
            className={`h-1.5 w-6 ${index === current ? "bg-white" : "bg-white/50"}`}
          />
        ))}
      </div>

      {!reduced && currentIsVideo && (
        <SoundButton soundOn={soundOn} onToggle={() => setSoundOn((value) => !value)} className="right-3 bottom-12" />
      )}
    </Carousel>
  )
}
