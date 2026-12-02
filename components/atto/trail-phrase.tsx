"use client"

import { useEffect, useId, useRef } from "react"
import { TRAIL_PHRASE } from "@/lib/brand"
import { cn } from "@/lib/utils"

const TRAIL_PATH =
  "M 40 258 C 100 256, 130 232, 175 210 C 220 188, 255 176, 300 184 C 348 194, 380 218, 428 204 C 478 188, 512 150, 560 136 C 600 124, 638 132, 676 122 C 696 116, 708 108, 714 104"

const CYCLE_MS = 9000
const RUN_RATIO = 0.7
const VIEW_W = 720
const VIEW_H = 300
const START = { x: 40, y: 258 }

function easeInOutSine(t: number) {
  return -(Math.cos(Math.PI * t) - 1) / 2
}

type Limbs = {
  frontLeg: SVGGElement
  backLeg: SVGGElement
  frontArm: SVGGElement
  backArm: SVGGElement
}

function poseRunner(
  path: SVGPathElement,
  runner: SVGGElement,
  dist: number,
  limbs: Limbs,
  now: number,
  striding: boolean
) {
  const length = path.getTotalLength()
  const d = Math.max(0, Math.min(length, dist))
  const pt = path.getPointAtLength(d)
  const atEnd = d + 3 >= length
  const look = path.getPointAtLength(atEnd ? Math.max(0, d - 3) : d + 3)
  const raw = atEnd
    ? Math.atan2(pt.y - look.y, pt.x - look.x)
    : Math.atan2(look.y - pt.y, look.x - pt.x)
  const deg = Math.max(-26, Math.min(26, ((raw * 180) / Math.PI) * 0.7))
  runner.setAttribute("transform", `translate(${pt.x} ${pt.y}) rotate(${deg})`)

  const swing = striding ? Math.sin(now / 85) : 0.35
  const a = swing * 30
  limbs.frontLeg.setAttribute("transform", `rotate(${a})`)
  limbs.backLeg.setAttribute("transform", `rotate(${-a})`)
  limbs.frontArm.setAttribute("transform", `rotate(${-a * 0.8})`)
  limbs.backArm.setAttribute("transform", `rotate(${a * 0.8})`)
}

export function TrailPhrase({ className }: { className?: string }) {
  const reactId = useId()
  const clipId = `trail-phrase-clip-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`
  const rootRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const runnerRef = useRef<SVGGElement>(null)
  const clipRef = useRef<SVGRectElement>(null)
  const frontLegRef = useRef<SVGGElement>(null)
  const backLegRef = useRef<SVGGElement>(null)
  const frontArmRef = useRef<SVGGElement>(null)
  const backArmRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const path = pathRef.current
    const runner = runnerRef.current
    const clip = clipRef.current
    const root = rootRef.current
    const frontLeg = frontLegRef.current
    const backLeg = backLegRef.current
    const frontArm = frontArmRef.current
    const backArm = backArmRef.current
    if (!path || !runner || !clip || !root || !frontLeg || !backLeg || !frontArm || !backArm) {
      return
    }
    const limbs: Limbs = { frontLeg, backLeg, frontArm, backArm }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let raf = 0
    let start: number | null = null
    let playing = false

    const applyFrame = (progress: number, now: number, striding: boolean) => {
      const length = path.getTotalLength()
      path.style.strokeDasharray = String(length)
      path.style.strokeDashoffset = String(length * (1 - progress))
      const x = path.getPointAtLength(progress * length).x
      clip.setAttribute("width", String(progress >= 1 ? VIEW_W : Math.max(0, x + 18)))
      poseRunner(path, runner, progress * length, limbs, now, striding)
    }

    const stopLoop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      start = null
    }

    const tick = (now: number) => {
      if (!playing || motion.matches) {
        raf = 0
        return
      }
      if (start === null) start = now
      const cycle = ((now - start) % CYCLE_MS) / CYCLE_MS
      const linear = cycle < RUN_RATIO ? cycle / RUN_RATIO : 1
      applyFrame(easeInOutSine(linear), now, linear < 1)
      raf = requestAnimationFrame(tick)
    }

    const sync = () => {
      stopLoop()
      if (motion.matches) {
        applyFrame(0.82, 0, false)
        return
      }
      if (playing) {
        raf = requestAnimationFrame(tick)
        return
      }
      applyFrame(0, 0, false)
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        playing = entry.isIntersecting
        sync()
      },
      { threshold: 0.35 }
    )
    io.observe(root)
    motion.addEventListener("change", sync)
    sync()

    return () => {
      stopLoop()
      io.disconnect()
      motion.removeEventListener("change", sync)
    }
  }, [])

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={`TRAIL NOTE // ATTO. ${TRAIL_PHRASE}`}
      className={cn("relative flex-1 min-h-[260px] lg:min-h-[300px] w-full", className)}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="absolute inset-0 h-full w-full overflow-visible text-black"
        preserveAspectRatio="xMinYMid meet"
        aria-hidden="true"
      >
        <path
          d="M -20 168 L 72 102 L 132 132 L 214 62 L 298 108 L 392 42 L 486 90 L 574 54 L 652 86 L 740 60"
          fill="none"
          stroke="#e1e3e4"
          strokeWidth="1.2"
        />
        <path
          d="M -20 204 L 86 152 L 164 178 L 248 118 L 338 160 L 428 96 L 528 134 L 628 108 L 740 122"
          fill="none"
          stroke="#e7e8e9"
          strokeWidth="1"
        />

        <path
          d={TRAIL_PATH}
          fill="none"
          stroke="#e7e8e9"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          ref={pathRef}
          d={TRAIL_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle cx={START.x} cy={START.y} r="2.4" fill="currentColor" />
        <rect x="709" y="99" width="6" height="6" fill="currentColor" transform="rotate(45 712 102)" />

        <text
          x="24"
          y="28"
          fill="#5f5e5e"
          fontFamily="var(--font-ibm-plex-mono), ui-monospace, monospace"
          fontSize="10"
          fontWeight="500"
          letterSpacing="1.6"
        >
          TRAIL NOTE // ATTO
        </text>

        <defs>
          <clipPath id={clipId}>
            <rect ref={clipRef} x="0" y="36" width="0" height="120" />
          </clipPath>
        </defs>
        <text
          clipPath={`url(#${clipId})`}
          fill="currentColor"
          fontFamily="var(--font-montserrat), Montserrat, sans-serif"
          fontWeight="800"
          letterSpacing="-0.04em"
        >
          <tspan x="24" y="86" fontSize="54">
            Y vos,
          </tspan>
          <tspan x="24" y="136" fontSize="40">
            ¿elegís salir...?
          </tspan>
        </text>

        <g ref={runnerRef} transform={`translate(${START.x} ${START.y})`}>
          <g transform="scale(1.7)">
            <g transform="translate(-11 -26)">
            <circle
              cx="13"
              cy="5"
              r="3.4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path
              d="M12.2 8.5 L10.4 17.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <g transform="translate(11.6 10.2)">
              <g ref={backArmRef}>
                <path
                  d="M0 0 L-5.4 5.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            </g>
            <g transform="translate(11.6 10.2)">
              <g ref={frontArmRef}>
                <path
                  d="M0 0 L5.8 4.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            </g>
            <g transform="translate(10.4 17.8)">
              <g ref={backLegRef}>
                <path
                  d="M0 0 L-4.4 8.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
            </g>
            <g transform="translate(10.4 17.8)">
              <g ref={frontLegRef}>
                <path
                  d="M0 0 L5.2 8.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>
          </g>
        </g>
      </svg>
    </div>
  )
}
