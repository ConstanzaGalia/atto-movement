/**
 * Silueta masculina trail (gorra + zancada) — asset ilustrado, 2 micro-poses.
 */

const W = 76
const H = 94
const X = -10
const Y = -92

export function TrailRunnerFigure({ frame }: { frame: "a" | "b" }) {
  const pose =
    frame === "a"
      ? `translate(0 0) scale(1 1)`
      : `translate(1.5 2) scale(1.04 0.94)`

  return (
    <g transform={pose} style={{ mixBlendMode: "multiply" }}>
      <image
        href="/trail-runner-silhouette.jpg"
        x={X}
        y={Y}
        width={W}
        height={H}
        preserveAspectRatio="xMidYMax meet"
      />
    </g>
  )
}