"use client"

import { DotLottieReact } from "@lottiefiles/dotlottie-react"
import { cn } from "@/lib/utils"

/** Imagen topográfica estática + capa Lottie de curvas animadas. */
export function TrailTopoBackground({
  className,
  animate,
}: {
  className?: string
  animate?: boolean
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/trail-topo-reference.jpg)" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.5) 32%, rgba(255,255,255,0.15) 58%, transparent 100%)",
        }}
      />
      {animate ? (
        <div className="absolute inset-[-6%] mix-blend-multiply opacity-[0.14]">
          <DotLottieReact
            src="/topo-trail-animated.lottie"
            loop
            autoplay
            style={{ width: "100%", height: "100%" }}
            renderConfig={{ autoResize: true }}
          />
        </div>
      ) : null}
    </div>
  )
}