/** Fondo tipo mapa topográfico (referencia de curvas de nivel del brand). */

export function TrailTopoLayer({
  viewW,
  viewH,
  patternId,
}: {
  groundY: number
  viewW: number
  viewH: number
  patternId: string
}) {
  const fadeId = `${patternId}-fade`

  return (
    <g aria-hidden="true">
      <defs>
        <pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width={viewW}
          height={viewH}
        >
          <image
            href="/trail-topo-reference.png"
            x={0}
            y={-48}
            width={viewW}
            height={viewH + 96}
            preserveAspectRatio="xMidYMid slice"
          />
        </pattern>
        <linearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
          <stop offset="28%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="52%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={viewW} height={viewH} fill="#ffffff" />
      <rect
        x={0}
        y={20}
        width={viewW}
        height={viewH - 20}
        fill={`url(#${patternId})`}
        opacity={0.92}
      />
      <rect
        x={0}
        y={0}
        width={viewW}
        height={viewH * 0.55}
        fill={`url(#${fadeId})`}
        pointerEvents="none"
      />
    </g>
  )
}