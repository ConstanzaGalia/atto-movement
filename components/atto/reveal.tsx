"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type RevealProps = {
  children: ReactNode
  className?: string
  delay?: number
  eager?: boolean
}

export function Reveal({ children, className, delay = 0, eager = false }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    if (eager) {
      const frame = window.requestAnimationFrame(() => setVisible(true))
      return () => window.cancelAnimationFrame(frame)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setVisible(true)
        observer.disconnect()
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [eager])

  const style: CSSProperties | undefined = delay
    ? { animationDelay: `${delay}ms` }
    : undefined

  return (
    <div
      ref={ref}
      className={cn("atto-reveal", visible && "atto-reveal-visible", className)}
      style={style}
    >
      {children}
    </div>
  )
}
