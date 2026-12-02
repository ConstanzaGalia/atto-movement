"use client"

import { useId } from "react"
import type { ChestShape, HipShape, WaistShape } from "@/lib/size-guide"

const ACCENT = "#6BAFD9"

function usePaintId(prefix: string) {
  return `${prefix}-${useId().replace(/:/g, "")}`
}

function Skin({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="18%" y1="8%" x2="88%" y2="12%">
      <stop offset="0%" stopColor="#d5d5d5" />
      <stop offset="42%" stopColor="#f4f4f4" />
      <stop offset="100%" stopColor="#cfcfcf" />
    </linearGradient>
  )
}

function VerticalFade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#fff" stopOpacity="0" />
      <stop offset="14%" stopColor="#fff" stopOpacity="1" />
      <stop offset="78%" stopColor="#fff" stopOpacity="1" />
      <stop offset="100%" stopColor="#fff" stopOpacity="0" />
    </linearGradient>
  )
}

function Accent({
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

const CHEST_PATH: Record<ChestShape, string> = {
  recto: `
    M 92 18
    C 84 22, 76 34, 70 52
    C 64 72, 62 92, 64 112
    C 66 138, 68 168, 72 198
    C 74 214, 80 226, 90 230
    L 108 230
    C 112 200, 110 172, 108 148
    C 106 128, 106 112, 108 96
    C 110 80, 108 62, 102 46
    C 98 32, 96 22, 92 18 Z
  `,
  medio: `
    M 90 16
    C 82 20, 74 32, 68 50
    C 62 70, 60 92, 62 114
    C 64 140, 66 170, 70 200
    C 72 216, 78 228, 90 232
    L 110 232
    C 114 202, 116 176, 114 154
    C 112 136, 118 122, 126 108
    C 132 96, 130 82, 122 70
    C 114 56, 106 40, 100 28
    C 96 20, 94 16, 90 16 Z
  `,
  ancho: `
    M 88 16
    C 80 20, 72 32, 66 50
    C 60 70, 58 92, 60 114
    C 62 140, 64 170, 68 200
    C 70 216, 76 228, 88 232
    L 110 232
    C 116 200, 118 174, 116 152
    C 114 134, 128 122, 140 108
    C 150 96, 148 80, 136 68
    C 124 54, 110 38, 100 26
    C 94 18, 90 16, 88 16 Z
  `,
}

const WAIST_PATH: Record<WaistShape, string> = {
  plana: `
    M 90 16
    C 82 22, 74 34, 68 52
    C 62 72, 60 94, 62 116
    C 64 136, 70 154, 74 172
    C 76 190, 76 210, 80 228
    C 82 236, 88 240, 96 240
    L 112 240
    C 114 214, 112 190, 108 170
    C 104 150, 108 132, 118 118
    C 126 106, 124 90, 116 76
    C 108 60, 102 38, 96 24
    C 94 18, 92 16, 90 16 Z
  `,
  media: `
    M 90 16
    C 82 22, 74 34, 68 52
    C 62 72, 60 94, 62 116
    C 64 138, 72 156, 84 176
    C 90 194, 88 214, 90 232
    C 92 238, 96 242, 104 242
    L 118 242
    C 122 214, 124 192, 122 174
    C 120 156, 124 140, 128 124
    C 132 110, 128 92, 118 78
    C 108 62, 102 38, 96 24
    C 94 18, 92 16, 90 16 Z
  `,
  curvada: `
    M 90 16
    C 82 22, 74 34, 68 52
    C 62 72, 60 94, 62 116
    C 64 136, 78 154, 98 176
    C 110 192, 108 216, 106 234
    C 106 240, 110 244, 118 244
    L 130 244
    C 136 214, 140 192, 138 172
    C 136 152, 134 138, 130 124
    C 132 110, 128 92, 118 78
    C 108 62, 102 38, 96 24
    C 94 18, 92 16, 90 16 Z
  `,
}

const ARM = `
  M 68 56
  C 54 78, 48 108, 50 138
  C 52 156, 58 164, 66 160
  C 62 132, 62 100, 72 72
  C 74 64, 72 58, 68 56 Z
`

function SideFigure({
  body,
  shadeId,
  fadeId,
}: {
  body: string
  shadeId: string
  fadeId: string
}) {
  return (
    <g mask={`url(#${fadeId})`}>
      <path d={ARM} fill={`url(#${shadeId})`} />
      <path d={body} fill={`url(#${shadeId})`} />
      <path
        d="M 98 36 C 108 78, 112 130, 106 198"
        fill="none"
        stroke="#fff"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.28"
      />
    </g>
  )
}

export function PreviewFigure({
  chest = "medio",
  waist = "media",
  hips = "media",
}: {
  chest?: ChestShape
  waist?: WaistShape
  hips?: HipShape
}) {
  const id = usePaintId("preview")
  const bust = { recto: 28, medio: 34, ancho: 42 }[chest]
  const waistW = { plana: 20, media: 23, curvada: 30 }[waist]
  const hipW = { delgada: 30, media: 36, curvada: 44 }[hips]
  const cx = 100

  return (
    <svg viewBox="0 0 200 360" className="w-full h-auto max-h-[400px]" role="img" aria-hidden>
      <defs>
        <Skin id={`${id}-skin`} />
      </defs>
      <ellipse cx={cx} cy="348" rx="34" ry="5" fill="#e8e8e8" />
      <rect x={cx - 1.5} y="268" width="3" height="80" rx="1.5" fill="#c8c8c8" />

      <path
        d={`
          M ${cx - 8} 36
          C ${cx - 10} 44, ${cx - 16} 54, ${cx - 22} 62
          C ${cx - 38} 72, ${cx - 44} 86, ${cx - bust} 108
          C ${cx - bust - 1} 128, ${cx - waistW} 150, ${cx - waistW} 172
          C ${cx - hipW} 198, ${cx - hipW} 222, ${cx - 20} 248
          C ${cx - 16} 256, ${cx - 12} 262, ${cx - 10} 268
          L ${cx + 10} 268
          C ${cx + 12} 262, ${cx + 16} 256, ${cx + 20} 248
          C ${cx + hipW} 222, ${cx + hipW} 198, ${cx + waistW} 172
          C ${cx + waistW} 150, ${cx + bust + 1} 128, ${cx + bust} 108
          C ${cx + 44} 86, ${cx + 38} 72, ${cx + 22} 62
          C ${cx + 16} 54, ${cx + 10} 44, ${cx + 8} 36
          C ${cx + 6} 30, ${cx - 6} 30, ${cx - 8} 36
          Z
        `}
        fill={`url(#${id}-skin)`}
      />
      <path
        d={`M ${cx} 48 C ${cx - 1} 110, ${cx - 2} 180, ${cx} 260`}
        fill="none"
        stroke="#c9c9c9"
        strokeWidth="0.8"
      />
      <path
        d={`M ${cx + 8} 50 C ${cx + 18} 90, ${cx + 16} 160, ${cx + 10} 240`}
        fill="none"
        stroke="#fff"
        strokeWidth="9"
        strokeLinecap="round"
        opacity="0.22"
      />
      <ellipse cx={cx} cy="32" rx="9" ry="6" fill="#d0d0d0" />
      <ellipse cx={cx} cy="26" rx="4" ry="4" fill="#bfbfbf" />
    </svg>
  )
}

export function ChestShapeFigure({ variant }: { variant: ChestShape }) {
  const id = usePaintId("chest")
  const kind = { recto: "flat", medio: "soft", ancho: "round" }[variant] as "flat" | "soft" | "round"
  const accentX = { recto: 128, medio: 148, ancho: 164 }[variant]

  return (
    <svg viewBox="0 0 200 250" className="w-full h-48 sm:h-56" role="img" aria-hidden>
      <defs>
        <Skin id={`${id}-skin`} />
        <VerticalFade id={`${id}-grad`} />
        <mask id={`${id}-fade`}>
          <rect width="200" height="250" fill={`url(#${id}-grad)`} />
        </mask>
      </defs>
      <g transform="translate(8,8)">
        <SideFigure body={CHEST_PATH[variant]} shadeId={`${id}-skin`} fadeId={`${id}-fade`} />
      </g>
      <Accent kind={kind} x={accentX} y1={70} y2={150} />
    </svg>
  )
}

export function WaistShapeFigure({ variant }: { variant: WaistShape }) {
  const id = usePaintId("waist")
  const kind = { plana: "flat", media: "soft", curvada: "round" }[variant] as "flat" | "soft" | "round"
  const accentX = { plana: 132, media: 146, curvada: 160 }[variant]

  return (
    <svg viewBox="0 0 200 250" className="w-full h-48 sm:h-56" role="img" aria-hidden>
      <defs>
        <Skin id={`${id}-skin`} />
        <VerticalFade id={`${id}-grad`} />
        <mask id={`${id}-fade`}>
          <rect width="200" height="250" fill={`url(#${id}-grad)`} />
        </mask>
      </defs>
      <g transform="translate(8,4)">
        <SideFigure body={WAIST_PATH[variant]} shadeId={`${id}-skin`} fadeId={`${id}-fade`} />
      </g>
      <Accent kind={kind} x={accentX} y1={128} y2={210} />
    </svg>
  )
}

export function HipShapeFigure({ variant }: { variant: HipShape }) {
  const id = usePaintId("hip")
  const kind = { delgada: "flat", media: "soft", curvada: "round" }[variant] as "flat" | "soft" | "round"
  const cx = 100
  const hip = { delgada: 32, media: 42, curvada: 54 }[variant]
  const waist = { delgada: 24, media: 26, curvada: 28 }[variant]
  const thigh = { delgada: 18, media: 20, curvada: 23 }[variant]
  const left = cx - hip
  const right = cx + hip

  const body = `
    M ${cx - waist} 4
    C ${left + 6} 22, ${left} 48, ${left} 74
    C ${left + 1} 96, ${cx - thigh} 118, ${cx - thigh} 150
    C ${cx - thigh} 168, ${cx - thigh + 1} 186, ${cx - thigh + 2} 198
    L ${cx - 6} 198
    C ${cx - 7} 164, ${cx - 8} 136, ${cx - 6} 114
    C ${cx - 2} 104, ${cx + 2} 104, ${cx + 6} 114
    C ${cx + 8} 136, ${cx + 7} 164, ${cx + 6} 198
    L ${cx + thigh - 2} 198
    C ${cx + thigh - 1} 186, ${cx + thigh} 168, ${cx + thigh} 150
    C ${cx + thigh} 118, ${right - 1} 96, ${right} 74
    C ${right} 48, ${right - 6} 22, ${cx + waist} 4
    C ${cx + 8} 0, ${cx - 8} 0, ${cx - waist} 4
    Z
  `

  return (
    <svg viewBox="0 0 200 210" className="w-full h-48 sm:h-56" role="img" aria-hidden>
      <defs>
        <Skin id={`${id}-skin`} />
        <linearGradient id={`${id}-grad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="12%" stopColor="#fff" stopOpacity="1" />
          <stop offset="70%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-fade`}>
          <rect width="200" height="210" fill={`url(#${id}-grad)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-fade)`}>
        <path d={body} fill={`url(#${id}-skin)`} />
        <path
          d={`
            M ${cx - hip + 12} 68
            C ${cx - hip + 8} 82, ${cx - 22} 94, ${cx - 9} 100
            Q ${cx} 104 ${cx + 9} 100
            C ${cx + 22} 94, ${cx + hip - 8} 82, ${cx + hip - 12} 68
            Q ${cx} 74 ${cx - hip + 12} 68
            Z
          `}
          fill="#b0b0b0"
        />
        <path
          d={`M ${cx - hip + 14} 70 Q ${cx} 76 ${cx + hip - 14} 70`}
          fill="none"
          stroke="#9a9a9a"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
      <Accent kind={kind} x={left - 12} y1={48} y2={140} flip />
      <Accent kind={kind} x={right + 12} y1={48} y2={140} />
    </svg>
  )
}
