import { cn } from "@/lib/utils"

export const attoCarouselNavBase =
  "z-10 flex size-11 items-center justify-center rounded-none border bg-white/90 text-black shadow-none transition-all duration-200 hover:bg-black hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"

export function attoHeroNavClass(direction: "prev" | "next") {
  return cn(
    attoCarouselNavBase,
    "absolute top-1/2 -translate-y-1/2 border-white hover:border-black",
    direction === "prev" ? "left-3 hover:-translate-x-0.5" : "right-3 hover:translate-x-0.5"
  )
}

export function attoProductNavClass(direction: "prev" | "next") {
  return cn(
    attoCarouselNavBase,
    "border-black hover:border-black",
    direction === "prev"
      ? "left-2 md:left-4 hover:-translate-x-0.5"
      : "right-2 md:right-4 hover:translate-x-0.5"
  )
}
