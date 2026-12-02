"use client"

import { useEffect, useId, useRef } from "react"
import { TRAIL_PHRASE } from "@/lib/brand"
import { TRAIL_PHRASE_LINES } from "@/lib/trail-phrase-paths"
import { cn } from "@/lib/utils"

const CYCLE_MS = 7500
const RUN_RATIO = 0.72
const VIEW_W = 720
const VIEW_H = 190
const GROUND_Y = 158
const LINE1_COUNT = TRAIL_PHRASE_LINES[0].letters.length
const LINE2_LETTERS = TRAIL_PHRASE_LINES[1].letters
const RUN_START_X = LINE2_LETTERS[0].x1
const RUN_END_X = LINE2_LETTERS[LINE2_LETTERS.length - 1].x2
const RUNNER_LEAD = 42

function runEase(t: number) {
  const sine = -(Math.cos(Math.PI * t) - 1) / 2
  return t * 0.8 + sine * 0.2
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function joint(ox: number, oy: number, degFromDown: number, len: number) {
  const rad = (degFromDown * Math.PI) / 180
  return {
    x: ox + Math.sin(rad) * len,
    y: oy + Math.cos(rad) * len,
  }
}

function setLine(
  el: SVGLineElement | null,
  a: { x: number; y: number },
  b: { x: number; y: number }
) {
  if (!el) return
  el.setAttribute("x1", String(a.x))
  el.setAttribute("y1", String(a.y))
  el.setAttribute("x2", String(b.x))
  el.setAttribute("y2", String(b.y))
}

function poseRunner(svg: SVGGElement, now: number, striding: boolean) {
  const q = (part: string) => svg.querySelector(`[data-part="${part}"]`) as SVGElement | null
  const gait = striding ? (now / 1000) * Math.PI * 2 * 2.15 : 0.72
  const s = Math.sin(gait)
  const c = Math.cos(gait)
  const bob = striding ? -2.2 * s * s : 0
  const lean = 11 + (striding ? 2.4 * c : 0)
  q("bob")?.setAttribute("transform", `translate(0 ${bob})`)
  q("lean")?.setAttribute("transform", `rotate(${lean} 3 -40)`)

  const hip = { x: 3, y: -40 }
  const shoulder = { x: 8, y: -63 }

  const thighA = 34 * s
  const thighB = -34 * s
  const backA = 0.5 - 0.5 * Math.sin(gait - 0.35)
  const backB = 0.5 - 0.5 * Math.sin(gait + Math.PI - 0.35)
  const flexA = 14 + 50 * backA
  const flexB = 14 + 50 * backB

  const kneeA = joint(hip.x, hip.y, thighA, 18)
  const ankleA = joint(kneeA.x, kneeA.y, thighA - flexA, 17)
  const kneeB = joint(hip.x, hip.y, thighB, 18)
  const ankleB = joint(kneeB.x, kneeB.y, thighB - flexB, 17)

  const armA = -28 * s
  const armB = 28 * s
  const foldA = 68 + 8 * c
  const foldB = 68 - 8 * c
  const elbowJA = joint(shoulder.x, shoulder.y, armA, 13.5)
  const wristA = joint(elbowJA.x, elbowJA.y, armA + foldA, 12.5)
  const elbowJB = joint(shoulder.x, shoulder.y, armB, 13.5)
  const wristB = joint(elbowJB.x, elbowJB.y, armB + foldB, 12.5)

  setLine(q("thigh-a") as SVGLineElement, hip, kneeA)
  setLine(q("shin-a") as SVGLineElement, kneeA, ankleA)
  setLine(q("thigh-b") as SVGLineElement, hip, kneeB)
  setLine(q("shin-b") as SVGLineElement, kneeB, ankleB)
  setLine(q("arm-b") as SVGLineElement, shoulder, elbowJB)
  setLine(q("fore-b") as SVGLineElement, elbowJB, wristB)
  setLine(q("arm-a") as SVGLineElement, shoulder, elbowJA)
  setLine(q("fore-a") as SVGLineElement, elbowJA, wristA)

  q("shoe-a")?.setAttribute(
    "transform",
    `translate(${ankleA.x} ${ankleA.y}) rotate(${thighA - flexA})`
  )
  q("shoe-b")?.setAttribute(
    "transform",
    `translate(${ankleB.x} ${ankleB.y}) rotate(${thighB - flexB})`
  )
}

function letterDraw(p: number) {
  const stroke = clamp(p / 0.62, 0, 1)
  const fill = clamp((p - 0.5) / 0.42, 0, 1)
  return { stroke, fill }
}

export function TrailPhrase({ className }: { className?: string }) {
  const reactId = useId()
  const uid = reactId.replace(/[^a-zA-Z0-9_-]/g, "")
  const rootRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<SVGGElement>(null)
  const glyphsRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const runner = runnerRef.current
    const glyphs = glyphsRef.current
    if (!root || !runner || !glyphs) return

    const strokeEls = [...glyphs.querySelectorAll<SVGPathElement>("[data-stroke]")]
    const fillEls = [...glyphs.querySelectorAll<SVGPathElement>("[data-fill]")]
    const lengths = strokeEls.map((el) => el.getTotalLength())
    strokeEls.forEach((el, i) => {
      el.style.strokeDasharray = String(lengths[i])
      el.style.strokeDashoffset = String(lengths[i])
    })

    const letterMeta = TRAIL_PHRASE_LINES.flatMap((line) => line.letters)
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let raf = 0
    let start: number | null = null
    let playing = false

    const applyFrame = (progress: number, now: number, striding: boolean) => {
      const penX = RUN_START_X + progress * (RUN_END_X - RUN_START_X)
      runner.setAttribute(
        "transform",
        `translate(${penX + RUNNER_LEAD} ${GROUND_Y}) scale(1.22)`
      )
      poseRunner(runner, now, striding)

      letterMeta.forEach((letter, i) => {
        const isKicker = i < LINE1_COUNT
        const span = Math.max(18, letter.x2 - letter.x1)
        const local = isKicker
          ? 1
          : clamp((penX - (letter.x1 - 8)) / (span + 24), 0, 1)
        const { stroke, fill } = letterDraw(progress >= 1 || isKicker ? 1 : local)
        const len = lengths[i] ?? 0
        const strokeEl = strokeEls[i]
        const fillEl = fillEls[i]
        if (strokeEl) {
          strokeEl.style.strokeDashoffset = String(len * (1 - stroke))
          strokeEl.style.opacity = fill > 0.92 ? "0" : "1"
        }
        if (fillEl) fillEl.style.fillOpacity = String(fill)
      })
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
      applyFrame(runEase(linear), now, linear < 1)
      raf = requestAnimationFrame(tick)
    }

    const sync = () => {
      stopLoop()
      if (motion.matches) {
        applyFrame(1, 0, false)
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
      { threshold: 0.3 }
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
      className={cn("relative flex-1 min-h-[200px] lg:min-h-[240px] w-full", className)}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="absolute inset-0 h-full w-full overflow-visible text-black"
        preserveAspectRatio="xMinYMid meet"
        aria-hidden="true"
      >
        <text
          x="6"
          y="18"
          fill="#5f5e5e"
          fontFamily="var(--font-ibm-plex-mono), ui-monospace, monospace"
          fontSize="10"
          fontWeight="500"
          letterSpacing="1.6"
        >
          TRAIL NOTE // ATTO
        </text>

        <line
          x1="6"
          y1={GROUND_Y + 1}
          x2="710"
          y2={GROUND_Y + 1}
          stroke="#e7e8e9"
          strokeWidth="1"
        />

        <g ref={glyphsRef}>
          {TRAIL_PHRASE_LINES.flatMap((line, li) =>
            line.letters.map((letter, i) => {
              const key = `${uid}-${li}-${i}`
              return (
                <g key={key}>
                  <path d={letter.d} fill="#e7e8e9" fillOpacity={0.28} fillRule="nonzero" />
                  <path
                    data-stroke=""
                    d={letter.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    data-fill=""
                    d={letter.d}
                    fill="currentColor"
                    fillOpacity={0}
                    fillRule="nonzero"
                  />
                </g>
              )
            })
          )}
        </g>

        <g
          ref={runnerRef}
          transform={`translate(${RUN_START_X + RUNNER_LEAD} ${GROUND_Y}) scale(1.22)`}
        >
          <g data-part="bob">
            <g data-part="lean">
              <line
                data-part="thigh-b"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                data-part="shin-b"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <ellipse
                data-part="shoe-b"
                cx="6"
                cy="1.2"
                rx="8"
                ry="3.1"
                fill="currentColor"
              />
              <line
                data-part="arm-b"
                stroke="currentColor"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <line
                data-part="fore-b"
                stroke="currentColor"
                strokeWidth="5.6"
                strokeLinecap="round"
              />
              <path
                d="M6 -70 C12 -68 13 -54 8 -40 L-1 -41 C-2 -54 1 -68 6 -70Z"
                fill="currentColor"
              />
              <ellipse cx="10" cy="-76" rx="7.2" ry="8" fill="currentColor" />
              <path d="M4 -82 C7 -86 14 -85 16 -78 C12 -80 7 -80 4 -82Z" fill="currentColor" />
              <line
                data-part="thigh-a"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                data-part="shin-a"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <ellipse
                data-part="shoe-a"
                cx="6"
                cy="1.2"
                rx="8"
                ry="3.1"
                fill="currentColor"
              />
              <line
                data-part="arm-a"
                stroke="currentColor"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <line
                data-part="fore-a"
                stroke="currentColor"
                strokeWidth="5.6"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}
