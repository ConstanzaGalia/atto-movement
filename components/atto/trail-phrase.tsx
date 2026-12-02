"use client"

import { useEffect, useId, useRef } from "react"
import { TRAIL_PHRASE } from "@/lib/brand"
import { TRAIL_PHRASE_LINES } from "@/lib/trail-phrase-paths"
import { TrailRunnerFigure } from "@/components/atto/trail-runner-figure"
import { TrailTopoLayer } from "@/components/atto/trail-topo-layer"
import { cn } from "@/lib/utils"

const CYCLE_MS = 7800
const RUN_RATIO = 0.74
const VIEW_W = 720
const VIEW_H = 214
const GROUND_Y = 172
const LINE1_COUNT = TRAIL_PHRASE_LINES[0].letters.length
const LINE2_LETTERS = TRAIL_PHRASE_LINES[1].letters
const RUN_START_X = LINE2_LETTERS[0].x1
const RUN_END_X = LINE2_LETTERS[LINE2_LETTERS.length - 1].x2
const RUNNER_LEAD = 52
const RUNNER_SCALE = 1.08

function runEase(t: number) {
  const sine = -(Math.cos(Math.PI * t) - 1) / 2
  return t * 0.78 + sine * 0.22
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function letterDraw(p: number) {
  const stroke = clamp(p / 0.62, 0, 1)
  const fill = clamp((p - 0.5) / 0.42, 0, 1)
  return { stroke, fill }
}

function poseRunner(root: SVGGElement, now: number, striding: boolean) {
  const gait = striding ? (now / 1000) * Math.PI * 2 * 2.25 : 0.55
  const s = Math.sin(gait)
  const bob = striding ? -3.5 * Math.abs(s) : 0
  const lean = 6 + (striding ? 2.8 * s : 0)
  const bobEl = root.querySelector('[data-part="bob"]')
  bobEl?.setAttribute("transform", `translate(0 ${bob}) rotate(${lean} 12 -34)`)

  const useA = s >= 0
  root.querySelector('[data-frame="a"]')?.setAttribute("opacity", useA ? "1" : "0")
  root.querySelector('[data-frame="b"]')?.setAttribute("opacity", useA ? "0" : "1")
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
        `translate(${penX + RUNNER_LEAD} ${GROUND_Y}) scale(${RUNNER_SCALE})`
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
      className={cn(
        "relative flex-1 min-h-[220px] lg:min-h-[260px] w-full overflow-hidden rounded-sm",
        className
      )}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="absolute inset-0 h-full w-full text-black"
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

        <TrailTopoLayer
          patternId={`topo-${uid}`}
          groundY={GROUND_Y}
          viewW={VIEW_W}
          viewH={VIEW_H}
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
          transform={`translate(${RUN_START_X + RUNNER_LEAD} ${GROUND_Y}) scale(${RUNNER_SCALE})`}
        >
          <g data-part="bob">
            <g data-frame="a" opacity={1}>
              <TrailRunnerFigure frame="a" />
            </g>
            <g data-frame="b" opacity={0}>
              <TrailRunnerFigure frame="b" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}