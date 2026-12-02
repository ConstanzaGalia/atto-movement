/** Curvas de nivel estilo mapa topográfico (fondo decorativo). */
export function TrailTopoLayer({
  groundY,
  viewW,
}: {
  groundY: number
  viewW: number
}) {
  const contours: Array<{ d: string; index?: boolean }> = [
    {
      d: "M -30 178 C 42 150, 88 162, 128 148 C 168 134, 206 152, 252 138 C 298 124, 348 144, 408 132 C 468 120, 520 138, 580 128 C 640 118, 694 134, 748 126",
    },
    {
      d: "M -20 188 C 36 168, 78 176, 118 164 C 158 152, 198 168, 242 156 C 286 144, 332 160, 382 148 C 432 136, 488 154, 548 142 C 608 130, 668 148, 738 138",
    },
    {
      d: "M 24 172 C 52 158, 82 166, 108 156 C 134 146, 162 158, 194 148 C 226 138, 258 154, 296 144 C 334 134, 374 150, 422 140 C 470 130, 518 146, 568 136 C 618 126, 666 140, 714 132",
      index: true,
    },
    {
      d: "M 480 158 C 510 146, 542 152, 574 142 C 606 132, 638 148, 674 138 C 710 128, 744 142, 760 136",
    },
    {
      d: "M 90 164 C 118 152, 142 158, 162 150 C 182 142, 204 154, 228 146 C 252 138, 276 150, 300 142",
    },
    // Colina / doble cumbre (izquierda)
    {
      d: "M 48 176 C 56 158, 72 148, 88 156 C 104 164, 112 170, 128 160 C 144 150, 158 158, 176 168",
    },
    {
      d: "M 62 168 C 70 156, 82 152, 92 158 C 102 164, 108 168, 118 162 C 128 156, 138 162, 150 170",
    },
    // Montaña (centro-derecha)
    {
      d: "M 360 172 C 392 138, 428 128, 456 148 C 484 168, 498 176, 522 162 C 546 148, 578 156, 612 172",
    },
    {
      d: "M 400 164 C 422 144, 446 138, 466 152 C 486 166, 498 172, 518 158",
    },
    // Collado
    {
      d: "M 280 166 C 304 154, 328 158, 348 148 C 368 138, 388 154, 408 162 C 428 170, 448 158, 468 150",
    },
    {
      d: "M 120 180 C 136 170, 152 172, 166 164 C 180 156, 196 164, 212 174",
    },
    {
      d: "M 132 174 C 144 168, 156 170, 168 164 C 180 158, 194 166, 206 174",
    },
    {
      d: "M 552 164 C 572 154, 592 158, 612 152 C 632 146, 654 156, 676 166",
    },
    {
      d: "M 564 158 C 582 152, 600 154, 618 148 C 636 142, 656 150, 672 158",
    },
  ]

  return (
    <g aria-hidden="true">
      <rect x={0} y={groundY - 4} width={viewW} height={120} fill="#f6f7f4" opacity={0.85} />
      {contours.map((c, i) => (
        <path
          key={i}
          d={c.d}
          fill="none"
          stroke={c.index ? "#7d9178" : "#a8b9a4"}
          strokeWidth={c.index ? 1.35 : 0.95}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={c.index ? 0.95 : 0.78}
        />
      ))}
      <text
        x={viewW - 52}
        y={groundY - 10}
        fill="#7d9178"
        fontFamily="var(--font-ibm-plex-mono), ui-monospace, monospace"
        fontSize="9"
        fontWeight="500"
        letterSpacing="1.2"
      >
        432M
      </text>
      <text
        x={14}
        y={groundY - 10}
        fill="#9aab95"
        fontFamily="var(--font-ibm-plex-mono), ui-monospace, monospace"
        fontSize="8"
        fontWeight="500"
        letterSpacing="1"
      >
        CN 20M
      </text>
    </g>
  )
}