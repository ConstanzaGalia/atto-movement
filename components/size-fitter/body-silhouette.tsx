"use client"

import type { BodyMeasurements, GarmentFamily, SizeRow } from "@/lib/size-guide"
import { garmentEnvelope, MEASUREMENT_BOUNDS } from "@/lib/size-guide"

type BodySilhouetteProps = {
  measurements: BodyMeasurements
  garment?: SizeRow | null
  family: GarmentFamily
  sizeLabel?: string
}

function lerp(value: number, min: number, max: number, outMin: number, outMax: number) {
  const t = (value - min) / (max - min)
  return outMin + Math.min(1, Math.max(0, t)) * (outMax - outMin)
}

function torsoPath(
  cx: number,
  bustW: number,
  waistW: number,
  hipW: number,
  shoulderY: number,
  bustY: number,
  waistY: number,
  hipY: number,
  crotchY: number
) {
  const shoulderW = bustW * 0.92
  return [
    `M ${cx - shoulderW} ${shoulderY}`,
    `C ${cx - shoulderW - 2} ${shoulderY + 10}, ${cx - bustW} ${bustY - 8}, ${cx - bustW} ${bustY}`,
    `C ${cx - bustW} ${bustY + 16}, ${cx - waistW} ${waistY - 10}, ${cx - waistW} ${waistY}`,
    `C ${cx - waistW} ${waistY + 14}, ${cx - hipW} ${hipY - 8}, ${cx - hipW} ${hipY}`,
    `C ${cx - hipW + 2} ${hipY + 16}, ${cx - hipW * 0.55} ${crotchY - 6}, ${cx - 8} ${crotchY}`,
    `L ${cx + 8} ${crotchY}`,
    `C ${cx + hipW * 0.55} ${crotchY - 6}, ${cx + hipW - 2} ${hipY + 16}, ${cx + hipW} ${hipY}`,
    `C ${cx + hipW} ${hipY - 8}, ${cx + waistW} ${waistY + 14}, ${cx + waistW} ${waistY}`,
    `C ${cx + waistW} ${waistY - 10}, ${cx + bustW} ${bustY + 16}, ${cx + bustW} ${bustY}`,
    `C ${cx + bustW} ${bustY - 8}, ${cx + shoulderW + 2} ${shoulderY + 10}, ${cx + shoulderW} ${shoulderY}`,
    "Z",
  ].join(" ")
}

function garmentPath(
  cx: number,
  envelope: { bust: number; waist: number; hips: number },
  family: GarmentFamily,
  scale: (cm: number, min: number, max: number, outMin: number, outMax: number) => number
) {
  const bustW = scale(envelope.bust, 76, 124, 34, 78)
  const waistW = scale(envelope.waist, 56, 118, 26, 70)
  const hipW = scale(envelope.hips, 80, 132, 36, 82)
  if (family === "bottoms") {
    return torsoPath(cx, waistW * 0.92, waistW, hipW, 168, 178, 188, 228, 268)
  }
  if (family === "dresses") {
    return torsoPath(cx, bustW, waistW, hipW * 1.05, 96, 138, 186, 248, 330)
  }
  if (family === "outerwear") {
    return torsoPath(cx, bustW + 6, waistW + 8, hipW + 4, 88, 136, 188, 236, 278)
  }
  return torsoPath(cx, bustW, waistW, hipW, 92, 136, 184, 228, 252)
}

export function BodySilhouette({ measurements, garment, family, sizeLabel }: BodySilhouetteProps) {
  const cx = 118
  const heightScale = lerp(measurements.height, 145, 195, 0.9, 1.08)
  const bustW = lerp(measurements.bust, 76, 124, 32, 74)
  const waistW = lerp(measurements.waist, 56, 118, 24, 66)
  const hipW = lerp(measurements.hips, 80, 132, 34, 78)
  const envelope = garment ? garmentEnvelope(garment, family) : null

  return (
    <svg
      viewBox="0 0 280 460"
      role="img"
      aria-label="Silueta técnica con medidas actuales"
      className="w-full h-auto"
    >
      <title>Probador virtual Atto</title>
      <rect x="0.5" y="0.5" width="279" height="459" fill="#f8f9fa" stroke="#e7e8e9" />
      <g stroke="#e1e3e4" strokeWidth="0.6">
        {Array.from({ length: 15 }, (_, i) => (
          <line key={`h-${i}`} x1="16" x2="210" y1={24 + i * 28} y2={24 + i * 28} />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`v-${i}`} y1="16" y2="444" x1={16 + i * 28} x2={16 + i * 28} />
        ))}
      </g>

      <g transform={`translate(0 ${((1 - heightScale) * 40).toFixed(1)}) scale(1 ${heightScale})`}>
        {envelope && (
          <path
            d={garmentPath(cx, envelope, family, lerp)}
            fill="rgba(0,0,0,0.08)"
            stroke="#000"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
        )}

        <circle cx={cx} cy={48} r={18} fill="#fff" stroke="#000" strokeWidth="1.6" />
        <path d={`M ${cx} 66 L ${cx} 86`} stroke="#000" strokeWidth="1.6" fill="none" />
        <path
          d={torsoPath(cx, bustW, waistW, hipW, 86, 132, 182, 226, 254)}
          fill="#fff"
          stroke="#000"
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx - 10} 254 C ${cx - 18} 300, ${cx - 16} 348, ${cx - 14} 396 L ${cx - 22} 412`}
          fill="none"
          stroke="#000"
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx + 10} 254 C ${cx + 18} 300, ${cx + 16} 348, ${cx + 14} 396 L ${cx + 22} 412`}
          fill="none"
          stroke="#000"
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx - bustW * 0.92} 92 C ${cx - bustW - 18} 118, ${cx - bustW - 8} 150, ${cx - 28} 168`}
          fill="none"
          stroke="#000"
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx + bustW * 0.92} 92 C ${cx + bustW + 18} 118, ${cx + bustW + 8} 150, ${cx + 28} 168`}
          fill="none"
          stroke="#000"
          strokeWidth="1.6"
        />

        <g stroke="#000" strokeWidth="0.8" fill="none">
          <line x1={cx - bustW} x2={cx + bustW} y1="132" y2="132" strokeDasharray="2 2" />
          <line x1={cx - waistW} x2={cx + waistW} y1="182" y2="182" strokeDasharray="2 2" />
          <line x1={cx - hipW} x2={cx + hipW} y1="226" y2="226" strokeDasharray="2 2" />
        </g>
      </g>

      <g fontFamily="IBM Plex Mono, ui-monospace, monospace" fill="#000">
        <text x="16" y="22" fontSize="9" letterSpacing="1.4">
          SPEC BODY // LIVE
        </text>
        {sizeLabel && (
          <text x="16" y="36" fontSize="9" letterSpacing="1.2" fill="#5f5e5e">
            OVERLAY TALLE {sizeLabel}
          </text>
        )}

        <DimLine x={214} y1={118} y2={146} label="BUSTO" value={`${measurements.bust}`} />
        <DimLine x={214} y1={168} y2={196} label="CINTURA" value={`${measurements.waist}`} />
        <DimLine x={214} y1={212} y2={240} label="CADERA" value={`${measurements.hips}`} />
        <DimLine x={214} y1={300} y2={400} label="ALTURA" value={`${measurements.height}`} />
      </g>
    </svg>
  )
}

function DimLine({
  x,
  y1,
  y2,
  label,
  value,
}: {
  x: number
  y1: number
  y2: number
  label: string
  value: string
}) {
  return (
    <g>
      <line x1={x} x2={x} y1={y1} y2={y2} stroke="#000" strokeWidth="0.9" />
      <line x1={x - 4} x2={x + 4} y1={y1} y2={y1} stroke="#000" strokeWidth="0.9" />
      <line x1={x - 4} x2={x + 4} y1={y2} y2={y2} stroke="#000" strokeWidth="0.9" />
      <text x={x + 8} y={(y1 + y2) / 2 - 6} fontSize="8" fill="#5f5e5e" letterSpacing="1">
        {label}
      </text>
      <text x={x + 8} y={(y1 + y2) / 2 + 8} fontSize="12" fontWeight="700">
        {value}
        <tspan fontSize="8" fill="#5f5e5e">
          {" "}
          {MEASUREMENT_BOUNDS.bust.unit}
        </tspan>
      </text>
    </g>
  )
}
