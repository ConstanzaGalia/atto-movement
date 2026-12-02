import type { ChestShape, HipShape, WaistShape } from "@/lib/size-guide"

const SKIN = "#ededed"
const LINE = "#333"
const ACCENT = "#4f97b8"
const BRIEF = "#c5c5c5"
const TOP = "#e7e7e7"

export function PreviewFigure({
  chest = "medio",
  waist = "media",
  hips = "media",
}: {
  chest?: ChestShape
  waist?: WaistShape
  hips?: HipShape
}) {
  const bust = { recto: 22, medio: 26, ancho: 32 }[chest]
  const waistW = { plana: 17, media: 20, curvada: 25 }[waist]
  const hipW = { delgada: 24, media: 29, curvada: 36 }[hips]

  return (
    <svg viewBox="0 0 240 500" className="w-full h-auto max-h-[380px]" role="img" aria-hidden>
      <ellipse cx="120" cy="486" rx="50" ry="8" fill="#ececec" />
      <ellipse cx="120" cy="46" rx="22" ry="26" fill={SKIN} stroke={LINE} strokeWidth="1.6" />
      <path d="M120 72 v14" stroke={LINE} strokeWidth="1.6" />
      <path
        d={`
          M ${120 - 10} 86
          C ${120 - 22} 90, ${120 - bust} 104, ${120 - bust} 122
          C ${120 - bust + 2} 138, ${120 - waistW} 156, ${120 - waistW} 176
          C ${120 - hipW} 198, ${120 - hipW} 218, ${120 - 14} 236
          C ${120 - 22} 300, ${120 - 20} 370, ${120 - 16} 478
          L ${120 - 4} 478
          L ${120 - 6} 236
          L ${120 + 6} 236
          L ${120 + 4} 478
          L ${120 + 16} 478
          C ${120 + 20} 370, ${120 + 22} 300, ${120 + 14} 236
          C ${120 + hipW} 218, ${120 + hipW} 198, ${120 + waistW} 176
          C ${120 + waistW} 156, ${120 + bust - 2} 138, ${120 + bust} 122
          C ${120 + bust} 104, ${120 + 22} 90, ${120 + 10} 86
          Z
        `}
        fill={SKIN}
        stroke={LINE}
        strokeWidth="1.6"
      />
      <path
        d={`
          M ${120 - bust + 3} 102
          C ${120 - 14} 112, ${120 - 14} 136, ${120 - waistW + 2} 154
          L ${120 + waistW - 2} 154
          C ${120 + 14} 136, ${120 + 14} 112, ${120 + bust - 3} 102
          C ${120 + 8} 94, ${120 - 8} 94, ${120 - bust + 3} 102 Z
        `}
        fill={TOP}
        stroke={LINE}
        strokeWidth="1.2"
      />
      <path
        d={`M ${120 - 16} 220 C ${120 - hipW + 6} 228, ${120 - 18} 238, ${120 - 12} 240
            L ${120 + 12} 240 C ${120 + 18} 238, ${120 + hipW - 6} 228, ${120 + 16} 220 Z`}
        fill={BRIEF}
        stroke={LINE}
        strokeWidth="1"
      />
      <path
        d={`M ${120 - bust} 110 C ${120 - bust - 16} 130, ${120 - 26} 152, ${120 - 22} 172`}
        fill="none"
        stroke={LINE}
        strokeWidth="1.6"
      />
      <path
        d={`M ${120 + bust} 110 C ${120 + bust + 16} 130, ${120 + 26} 152, ${120 + 22} 172`}
        fill="none"
        stroke={LINE}
        strokeWidth="1.6"
      />
    </svg>
  )
}

export function ChestShapeFigure({ variant }: { variant: ChestShape }) {
  const bust = { recto: 8, medio: 20, ancho: 34 }[variant]
  return (
    <svg viewBox="0 0 200 280" className="w-full h-44 sm:h-52" role="img" aria-hidden>
      <ellipse cx="84" cy="42" rx="18" ry="22" fill={SKIN} stroke={LINE} strokeWidth="1.5" />
      <path d="M90 62 C 88 68, 86 72, 84 76" fill="none" stroke={LINE} strokeWidth="1.5" />
      <path
        d={`
          M 64 78
          C 58 96, 56 120, 60 150
          C 64 184, 70 220, 74 268
          L 86 268
          C 92 210, 98 170, 100 140
          C ${108 + bust * 0.15} ${118 - bust * 0.05}, ${118 + bust * 0.55} ${108 - bust * 0.1}, ${112 + bust * 0.2} 96
          C ${108} 84, 96 76, 84 74
          C 74 74, 68 76, 64 78 Z
        `}
        fill={SKIN}
        stroke={LINE}
        strokeWidth="1.5"
      />
      <path
        d="M 54 100 C 52 140, 52 180, 56 230"
        fill="none"
        stroke={ACCENT}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function WaistShapeFigure({ variant }: { variant: WaistShape }) {
  const belly = { plana: 2, media: 16, curvada: 32 }[variant]
  return (
    <svg viewBox="0 0 200 280" className="w-full h-44 sm:h-52" role="img" aria-hidden>
      <ellipse cx="84" cy="40" rx="18" ry="22" fill={SKIN} stroke={LINE} strokeWidth="1.5" />
      <path d="M90 60 C 88 66, 86 70, 84 74" fill="none" stroke={LINE} strokeWidth="1.5" />
      <path
        d={`
          M 64 76
          C 56 100, 58 124, 64 146
          C ${68 + belly * 0.15} 162, ${78 + belly} 178, ${82 + belly * 0.9} 198
          C 88 224, 90 246, 92 268
          L 104 268
          C 116 210, 130 160, 132 122
          C 134 92, 122 76, 104 72
          C 88 70, 74 72, 64 76 Z
        `}
        fill={SKIN}
        stroke={LINE}
        strokeWidth="1.5"
      />
      <path
        d={`M 52 108 C ${50 + belly * 0.05} ${150 + belly * 0.4}, ${52 + belly * 0.2} 196, 58 236`}
        fill="none"
        stroke={ACCENT}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function HipShapeFigure({ variant }: { variant: HipShape }) {
  const spread = { delgada: 22, media: 34, curvada: 48 }[variant]
  const left = 100 - spread
  const right = 100 + spread
  return (
    <svg viewBox="0 0 200 260" className="w-full h-44 sm:h-52" role="img" aria-hidden>
      <path
        d={`
          M 86 10
          C ${left + 16} 24, ${left + 4} 48, ${left} 78
          C ${left + 2} 112, 78 140, 80 176
          L 80 248 L 94 248 L 94 176
          C 96 156, 104 156, 106 176
          L 106 248 L 120 248 L 120 176
          C 122 140, ${right - 2} 112, ${right} 78
          C ${right - 4} 48, ${right - 16} 24, 114 10
          C 108 6, 92 6, 86 10 Z
        `}
        fill={SKIN}
        stroke={LINE}
        strokeWidth="1.5"
      />
      <path
        d={`
          M ${left + 12} 84
          C ${left + 14} 108, 82 120, 94 124
          C 100 126, 106 126, 112 124
          C 118 120, ${right - 14} 108, ${right - 12} 84
          C 120 96, 80 96, ${left + 12} 84 Z
        `}
        fill={BRIEF}
        stroke={LINE}
        strokeWidth="1.1"
      />
      <path
        d={`M ${left + 4} 50 C ${left - 2} 90, ${left + 10} 118, 92 130`}
        fill="none"
        stroke={ACCENT}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d={`M ${right - 4} 50 C ${right + 2} 90, ${right - 10} 118, 108 130`}
        fill="none"
        stroke={ACCENT}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}
