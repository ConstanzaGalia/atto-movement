import { cn } from "@/lib/utils"

export function HeroPicture({
  desktopSrc,
  mobileSrc,
  alt,
  priority = false,
  className,
}: {
  desktopSrc: string
  mobileSrc: string
  alt: string
  priority?: boolean
  className?: string
}) {
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={desktopSrc} />
      <img
        src={mobileSrc}
        alt={alt}
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
        fetchPriority={priority ? "high" : "auto"}
      />
    </picture>
  )
}
