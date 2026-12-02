"use client"

import type { ReactNode } from "react"
import type { ChestShape, GarmentKind, HipShape, WaistShape } from "@/lib/size-guide"

const ACCENT = "#6BAFD9"

const CHEST_SRC: Record<ChestShape, string> = {
  recto: "/size-fitter/chest-recto.jpg",
  medio: "/size-fitter/chest-medio.jpg",
  ancho: "/size-fitter/chest-ancho.jpg",
}

const WAIST_SRC: Record<WaistShape, string> = {
  plana: "/size-fitter/waist-plana.jpg",
  media: "/size-fitter/waist-media.jpg",
  curvada: "/size-fitter/waist-curvada.jpg",
}

const HIP_SRC: Record<HipShape, string> = {
  delgada: "/size-fitter/hips-delgada.jpg",
  media: "/size-fitter/hips-media.jpg",
  curvada: "/size-fitter/hips-curvada.jpg",
}

function AccentMark({
  kind,
  x,
  y1,
  y2,
  flip = false,
}: {
  kind: "flat" | "soft" | "round"
  x: number
  y1: number
  y2: number
  flip?: boolean
}) {
  const mid = (y1 + y2) / 2
  const bulge = (kind === "flat" ? 0 : kind === "soft" ? 12 : 22) * (flip ? -1 : 1)
  if (kind === "flat") {
    return <line x1={x} y1={y1} x2={x} y2={y2} stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
  }
  return (
    <path
      d={`M ${x} ${y1} Q ${x + bulge} ${mid} ${x} ${y2}`}
      fill="none"
      stroke={ACCENT}
      strokeWidth="3"
      strokeLinecap="round"
    />
  )
}

function ShapeFrame({
  src,
  alt,
  flip = false,
  children,
}: {
  src: string
  alt: string
  flip?: boolean
  children?: ReactNode
}) {
  return (
    <div className="relative w-full h-44 sm:h-52">
      <img
        src={src}
        alt={alt}
        className={`h-full w-full object-contain object-center ${flip ? "-scale-x-100" : ""}`}
      />
      <svg viewBox="0 0 200 260" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
        {children}
      </svg>
    </div>
  )
}

const PREVIEW_SRC: Record<GarmentKind, string> = {
  remeras: "/size-fitter/preview-remera.jpg",
  shorts: "/size-fitter/preview-shorts.jpg",
}

export function PreviewFigure({ kind = "remeras" }: { kind?: GarmentKind }) {
  return (
    <img
      src={PREVIEW_SRC[kind]}
      alt={kind === "shorts" ? "Shorts" : "Remera"}
      className="w-full h-auto max-h-[380px] object-contain"
    />
  )
}

export function ChestShapeFigure({ variant }: { variant: ChestShape }) {
  const kind = { recto: "flat", medio: "soft", ancho: "round" }[variant] as "flat" | "soft" | "round"
  return (
    <ShapeFrame src={CHEST_SRC[variant]} alt={`Pecho ${variant}`} flip>
      <AccentMark kind={kind} x={168} y1={70} y2={150} />
    </ShapeFrame>
  )
}

export function WaistShapeFigure({ variant }: { variant: WaistShape }) {
  const kind = { plana: "flat", media: "soft", curvada: "round" }[variant] as "flat" | "soft" | "round"
  return (
    <ShapeFrame src={WAIST_SRC[variant]} alt={`Cintura ${variant}`} flip={variant === "plana"}>
      <AccentMark kind={kind} x={168} y1={120} y2={210} />
    </ShapeFrame>
  )
}

export function HipShapeFigure({ variant }: { variant: HipShape }) {
  const kind = { delgada: "flat", media: "soft", curvada: "round" }[variant] as "flat" | "soft" | "round"
  const inset = { delgada: 36, media: 24, curvada: 12 }[variant]
  return (
    <ShapeFrame src={HIP_SRC[variant]} alt={`Cadera ${variant}`}>
      <AccentMark kind={kind} x={inset} y1={88} y2={178} flip />
      <AccentMark kind={kind} x={200 - inset} y1={88} y2={178} />
    </ShapeFrame>
  )
}
