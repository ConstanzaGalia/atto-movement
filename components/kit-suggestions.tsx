"use client"

import Image from "next/image"
import Link from "next/link"
import { Plus } from "lucide-react"
import {
  pickKitSuggestions,
  type KitCandidate,
} from "@/lib/kit-suggestions"

export function KitSuggestions({
  currentId,
  categorySlug,
  categoryName,
  selectedColor,
  candidates,
}: {
  currentId: string
  categorySlug?: string | null
  categoryName?: string | null
  selectedColor?: string | null
  candidates: KitCandidate[]
}) {
  const suggestions = pickKitSuggestions(
    { id: currentId, categorySlug, categoryName },
    candidates,
    selectedColor
  )

  if (suggestions.length === 0) return null

  return (
    <section className="lg:col-span-12 bg-surface-container-low px-4 sm:px-6 py-10 -mx-4 lg:mx-0 lg:px-8">
      <div className="flex items-end justify-between gap-4 mb-8 border-b border-surface-container-high pb-4">
        <div>
          <p className="font-technical-micro text-atto-secondary mb-1">
            CONFORMACIÓN // MATCH READY
          </p>
          <h2 className="font-headline-md uppercase text-black">
            Diseñado para completar el kit
          </h2>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {suggestions.map((item) => {
          const href = item.matchedColor
            ? `/producto/${item.id}?color=${encodeURIComponent(item.matchedColor)}`
            : `/producto/${item.id}`
          return (
            <Link
              key={item.id}
              href={href}
              className="group bg-white border border-surface-container-high p-3 hover:border-black transition-colors"
            >
              <div className="aspect-[3/4] relative bg-surface-container-low mb-3 overflow-hidden">
                <Image
                  src={item.matchedImage}
                  alt={item.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <p className="font-technical-micro text-atto-secondary mb-1">
                {item.categoryName || "GEAR"}
                {item.matchedColor ? ` // ${item.matchedColor}` : ""}
              </p>
              <h3 className="font-label-caps text-black mb-2 line-clamp-2">{item.name}</h3>
              <div className="flex items-center justify-between">
                <span className="font-technical-data font-bold">
                  $ {Number(item.price).toLocaleString("es-AR")} ARS
                </span>
                <span className="inline-flex items-center gap-1 bg-black text-white font-technical-micro px-2 py-1">
                  <Plus className="h-3 w-3" />
                  AGREGAR
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
