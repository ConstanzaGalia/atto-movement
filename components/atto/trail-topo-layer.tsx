import { cn } from "@/lib/utils"

/** Fondo topográfico continuo (sin capas extra ni cortes). */
export function TrailTopoBackground({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-white", className)} aria-hidden>
      <img
        src="/trail-topo-reference.jpg"
        alt=""
        className="absolute left-1/2 top-1/2 h-[112%] w-[112%] max-w-none -translate-x-1/2 -translate-y-[48%] object-cover"
        draggable={false}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.93) 0%, rgba(255,255,255,0.55) 32%, rgba(255,255,255,0.08) 62%, rgba(255,255,255,0.12) 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.75) 0%, transparent 6%, transparent 94%, rgba(255,255,255,0.85) 100%)",
        }}
      />
    </div>
  )
}