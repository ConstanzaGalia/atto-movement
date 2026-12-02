"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { BodySilhouette } from "@/components/size-fitter/body-silhouette"
import { Slider } from "@/components/ui/slider"
import { WHATSAPP_URL } from "@/lib/brand"
import {
  DEFAULT_FIT_PROFILE,
  FIT_LABELS,
  FIT_STORAGE_KEY,
  HOW_TO_MEASURE,
  MEASUREMENT_BOUNDS,
  SIZE_CHARTS,
  VERDICT_LABELS,
  chartRowsForAvailableSizes,
  familyFromCategorySlug,
  findRowForSize,
  parseFitProfile,
  recommendSize,
  type FitPreference,
  type FitProfile,
  type GarmentFamily,
} from "@/lib/size-guide"

type VirtualFitterProps = {
  categorySlug?: string | null
  availableSizes?: string[]
  compact?: boolean
  onApplySize?: (size: string) => void
}

const FAMILIES: GarmentFamily[] = ["tops", "bottoms", "dresses", "outerwear", "onesize"]

function loadProfile(): FitProfile {
  if (typeof window === "undefined") return DEFAULT_FIT_PROFILE
  try {
    const raw = window.localStorage.getItem(FIT_STORAGE_KEY)
    const parsed = raw ? parseFitProfile(JSON.parse(raw)) : null
    return parsed ?? DEFAULT_FIT_PROFILE
  } catch {
    return DEFAULT_FIT_PROFILE
  }
}

export function VirtualFitter({
  categorySlug,
  availableSizes,
  compact = false,
  onApplySize,
}: VirtualFitterProps) {
  const lockedFamily = categorySlug ? familyFromCategorySlug(categorySlug) : null
  const [profile, setProfile] = useState<FitProfile>(DEFAULT_FIT_PROFILE)
  const [family, setFamily] = useState<GarmentFamily>(lockedFamily ?? "tops")
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const stored = loadProfile()
    setProfile(stored)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (lockedFamily) setFamily(lockedFamily)
  }, [lockedFamily])

  useEffect(() => {
    if (!hydrated) return
    window.localStorage.setItem(FIT_STORAGE_KEY, JSON.stringify(profile))
  }, [profile, hydrated])

  const chart = SIZE_CHARTS[family]
  const tableRows = useMemo(
    () => chartRowsForAvailableSizes(chart, availableSizes),
    [chart, availableSizes]
  )
  const recommendation = useMemo(
    () => recommendSize(profile, family, availableSizes),
    [profile, family, availableSizes]
  )
  const overlayRow = findRowForSize(recommendation.size, family) ?? tableRows[0] ?? chart.rows[0]

  const update = <K extends keyof FitProfile>(key: K, value: FitProfile[K]) => {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className={compact ? "space-y-6" : "space-y-10"}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-5 border border-surface-container-high bg-white">
          <div className="flex items-center justify-between px-4 py-3 border-b border-surface-container-high">
            <span className="font-technical-micro text-black">MANIQUÍ // LIVE FIT</span>
            <span className="font-technical-micro text-atto-secondary">ATTO-PERF</span>
          </div>
          <div className="p-3 sm:p-4 max-w-sm mx-auto lg:max-w-none pb-2 pr-12 sm:pr-4">
            <BodySilhouette
              measurements={profile}
              garment={overlayRow}
              family={family}
              sizeLabel={recommendation.size}
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          {!lockedFamily && (
            <div>
              <p className="font-label-caps text-black mb-2.5">TIPO DE PRENDA</p>
              <div className="flex flex-wrap gap-2 overflow-x-auto">
                {FAMILIES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFamily(item)}
                    className={`px-3 py-2 font-technical-data uppercase border transition-colors ${
                      family === item
                        ? "bg-black text-white border-black"
                        : "bg-white border-surface-container-high hover:border-black"
                    }`}
                  >
                    {SIZE_CHARTS[item].label.split(",")[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-surface-container-lowest border border-surface-container-high p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-label-caps text-black">TUS MEDIDAS</p>
              <p className="font-technical-micro text-atto-secondary">
                {chart.label.toUpperCase()}
              </p>
            </div>

            {(Object.keys(MEASUREMENT_BOUNDS) as Array<keyof typeof MEASUREMENT_BOUNDS>).map(
              (key) => {
                const bound = MEASUREMENT_BOUNDS[key]
                return (
                  <label key={key} className="block">
                    <span className="flex items-center justify-between mb-2">
                      <span className="font-technical-micro text-black">{bound.label}</span>
                      <span className="font-technical-data font-bold">
                        {profile[key]} {bound.unit}
                      </span>
                    </span>
                    <Slider
                      min={bound.min}
                      max={bound.max}
                      step={bound.step}
                      value={[profile[key]]}
                      onValueChange={([value]) => update(key, value)}
                      aria-label={bound.label}
                    />
                  </label>
                )
              }
            )}

            <div>
              <p className="font-technical-micro text-black mb-2.5">PREFERENCIA DE CALCE</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(FIT_LABELS) as FitPreference[]).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => update("fit", fit)}
                    className={`py-2.5 font-technical-data font-bold uppercase transition-colors ${
                      profile.fit === fit
                        ? "bg-black text-white"
                        : "bg-surface-container-low text-black hover:bg-black hover:text-white"
                    }`}
                  >
                    {FIT_LABELS[fit]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-black text-white p-5 sm:p-6" aria-live="polite">
            <p className="font-technical-micro text-white/70 mb-2">RESULTADO // FIT MATCH</p>
            <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
              <p className="font-headline-md uppercase leading-none">Talle {recommendation.size}</p>
              <span className="font-technical-micro border border-white/40 px-2 py-1">
                {VERDICT_LABELS[recommendation.verdict]} // CONF {recommendation.confidence.toUpperCase()}
              </span>
            </div>
            <p className="font-technical-data text-white/90 mb-2">{recommendation.summary}</p>
            <p className="font-technical-micro text-white/60 leading-relaxed">{recommendation.detail}</p>
            {recommendation.alternate && (
              <p className="font-technical-micro text-white mt-3">
                Alternativa: talle {recommendation.alternate}
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-5">
              {onApplySize && recommendation.size !== "—" && (
                <button
                  type="button"
                  onClick={() => onApplySize(recommendation.size)}
                  className="bg-white text-black font-label-caps px-4 py-2.5 hover:bg-neutral-200"
                >
                  USAR ESTE TALLE
                </button>
              )}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-white/40 font-label-caps px-4 py-2.5 hover:bg-white hover:text-black"
              >
                CONSULTAR CALCE
              </a>
              {compact && (
                <Link
                  href="/guia-de-talles"
                  className="border border-white/40 font-label-caps px-4 py-2.5 hover:bg-white hover:text-black"
                >
                  VER GUÍA COMPLETA
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto border border-surface-container-high bg-white">
        <table className="w-full min-w-[520px] text-left">
          <caption className="sr-only">Tabla de talles {chart.label}</caption>
          <thead>
            <tr className="bg-surface-container-low font-technical-micro text-atto-secondary">
              <th className="px-4 py-3">Talle</th>
              <th className="px-4 py-3">Busto</th>
              <th className="px-4 py-3">Cintura</th>
              <th className="px-4 py-3">Cadera</th>
              <th className="px-4 py-3 hidden sm:table-cell">Nota</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((row) => {
              const active = row.size === recommendation.size
              return (
                <tr
                  key={`${row.size}-${row.notes ?? "row"}`}
                  className={active ? "bg-black text-white" : "border-t border-surface-container-high"}
                >
                  <td className="px-4 py-3 font-technical-data font-bold">{row.size}</td>
                  <td className="px-4 py-3 font-technical-data">
                    {row.bustMin}–{row.bustMax}
                  </td>
                  <td className="px-4 py-3 font-technical-data">
                    {row.waistMin}–{row.waistMax}
                  </td>
                  <td className="px-4 py-3 font-technical-data">
                    {row.hipsMin}–{row.hipsMax}
                  </td>
                  <td className="px-4 py-3 font-technical-micro hidden sm:table-cell">
                    {row.notes ?? (active ? "Match actual" : "—")}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {!compact && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOW_TO_MEASURE.map((item, index) => (
            <div key={item.id} className="bg-surface-container-low p-5 border border-surface-container-high">
              <p className="font-technical-micro text-atto-secondary mb-1">
                0{index + 1} // {item.title.toUpperCase()}
              </p>
              <h3 className="font-label-caps text-black mb-2">{item.title}</h3>
              <p className="text-body-md text-atto-secondary leading-relaxed">{item.body}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
