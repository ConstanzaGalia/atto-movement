"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  ChestShapeFigure,
  HipShapeFigure,
  PreviewFigure,
  WaistShapeFigure,
} from "@/components/size-fitter/body-shapes"
import { Slider } from "@/components/ui/slider"
import { WHATSAPP_URL } from "@/lib/brand"
import {
  AGE_BOUNDS,
  CHEST_OPTIONS,
  DEFAULT_FIT_PROFILE,
  FIT_LABELS,
  FIT_STORAGE_KEY,
  HEIGHT_BOUNDS,
  HIP_OPTIONS,
  OFFICIAL_SPECS,
  WAIST_OPTIONS,
  WEIGHT_BOUNDS,
  parseFitProfile,
  recommendSize,
  type ChestShape,
  type FitPreference,
  type FitProfile,
  type HipShape,
  type WaistShape,
} from "@/lib/size-guide"

type Step = "medidas" | "edad" | "pecho" | "cintura" | "cadera" | "resultado"

const STEPS: Step[] = ["medidas", "edad", "pecho", "cintura", "cadera", "resultado"]

type SizeWizardProps = {
  availableSizes?: string[]
  productImage?: string | null
  productName?: string
  onApplySize?: (size: string) => void
}

function loadProfile(): FitProfile {
  if (typeof window === "undefined") return DEFAULT_FIT_PROFILE
  try {
    const raw = window.localStorage.getItem(FIT_STORAGE_KEY)
    return (raw ? parseFitProfile(JSON.parse(raw)) : null) ?? DEFAULT_FIT_PROFILE
  } catch {
    return DEFAULT_FIT_PROFILE
  }
}

const underlineInput =
  "w-full border-0 border-b border-black bg-transparent px-0 py-2 text-2xl font-medium outline-none focus-visible:ring-0 rounded-none"

export function SizeWizard({
  availableSizes,
  productImage,
  productName,
  onApplySize,
}: SizeWizardProps) {
  const [profile, setProfile] = useState<FitProfile>(DEFAULT_FIT_PROFILE)
  const [step, setStep] = useState<Step>("medidas")
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setProfile(loadProfile())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    window.localStorage.setItem(FIT_STORAGE_KEY, JSON.stringify(profile))
  }, [profile, hydrated])

  const recommendation = useMemo(
    () => recommendSize(profile, availableSizes),
    [profile, availableSizes]
  )

  const stepIndex = STEPS.indexOf(step)
  const canContinue =
    step !== "edad" || (profile.age != null && profile.age >= AGE_BOUNDS.min)

  const update = <K extends keyof FitProfile>(key: K, value: FitProfile[K]) => {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  const goNext = () => {
    const next = STEPS[stepIndex + 1]
    if (next) setStep(next)
  }

  const goBack = () => {
    const prev = STEPS[stepIndex - 1]
    if (prev) setStep(prev)
  }

  return (
    <div className="flex flex-col min-h-[420px]">
      {step === "medidas" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center flex-1">
          <div className="flex items-end justify-center min-h-[180px] md:min-h-[280px] bg-white">
            {productImage ? (
              <img
                src={productImage}
                alt={productName || "Prenda"}
                className="max-h-[240px] md:max-h-[360px] w-auto object-contain"
              />
            ) : (
              <div className="w-36 md:w-52">
                <PreviewFigure chest={profile.chest} waist={profile.waist} hips={profile.hips} />
              </div>
            )}
          </div>
          <div className="space-y-6">
            <div>
              <h2 className="font-headline-sm uppercase text-black mb-1">Tus medidas</h2>
              <p className="text-body-md text-atto-secondary">
                Encontrá el talle según personas con medidas similares
              </p>
            </div>
            <label className="block">
              <span className="font-technical-micro text-atto-secondary">Altura</span>
              <span className="flex items-baseline gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={HEIGHT_BOUNDS.min}
                  max={HEIGHT_BOUNDS.max}
                  value={profile.height}
                  onChange={(e) => update("height", Number(e.target.value) || HEIGHT_BOUNDS.min)}
                  className={underlineInput}
                />
                <span className="font-technical-micro text-atto-secondary">cm</span>
              </span>
            </label>
            <label className="block">
              <span className="font-technical-micro text-atto-secondary">Peso</span>
              <span className="flex items-baseline gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={WEIGHT_BOUNDS.min}
                  max={WEIGHT_BOUNDS.max}
                  value={profile.weight}
                  onChange={(e) => update("weight", Number(e.target.value) || WEIGHT_BOUNDS.min)}
                  className={underlineInput}
                />
                <span className="font-technical-micro text-atto-secondary">kg</span>
              </span>
            </label>
            <div>
              <p className="font-technical-micro text-atto-secondary mb-3">
                ¿Cómo querés que ajuste?
              </p>
              <div className="flex items-center justify-between mb-2">
                <span className="font-technical-micro">Ajustado</span>
                <span className="font-technical-micro font-bold uppercase">
                  {FIT_LABELS[profile.fit]}
                </span>
                <span className="font-technical-micro">Holgado</span>
              </div>
              <Slider
                min={0}
                max={2}
                step={1}
                value={[{ fitted: 0, regular: 1, relaxed: 2 }[profile.fit]]}
                onValueChange={([value]) =>
                  update("fit", (["fitted", "regular", "relaxed"] as FitPreference[])[value])
                }
                aria-label="Preferencia de calce"
              />
            </div>
          </div>
        </div>
      )}

      {step === "edad" && (
        <div className="max-w-md mx-auto w-full py-8 space-y-6">
          <div className="text-center">
            <h2 className="font-headline-sm uppercase text-black mb-2">Edad</h2>
            <p className="text-body-md text-atto-secondary">
              La distribución de peso cambia con la edad
            </p>
          </div>
          <label className="block">
            <span className="font-technical-micro text-atto-secondary">Edad</span>
            <span className="flex items-baseline gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={AGE_BOUNDS.min}
                max={AGE_BOUNDS.max}
                value={profile.age ?? ""}
                placeholder="0"
                onChange={(e) => {
                  const next = e.target.value
                  update("age", next === "" ? null : Number(next))
                }}
                className={underlineInput}
              />
              <span className="font-technical-micro text-atto-secondary">años</span>
            </span>
          </label>
        </div>
      )}

      {step === "pecho" && (
        <ShapeStep
          title="Pecho"
          subtitle="Seleccioná la imagen que más se ajuste a tu pecho"
          options={CHEST_OPTIONS}
          value={profile.chest}
          onChange={(id) => update("chest", id)}
          render={(id) => <ChestShapeFigure variant={id} />}
        />
      )}

      {step === "cintura" && (
        <ShapeStep
          title="Cintura"
          subtitle="Seleccioná la imagen que más se ajuste a tu cintura"
          options={WAIST_OPTIONS}
          value={profile.waist}
          onChange={(id) => update("waist", id)}
          render={(id) => <WaistShapeFigure variant={id} />}
        />
      )}

      {step === "cadera" && (
        <ShapeStep
          title="Cadera"
          subtitle="Seleccioná la imagen que más se parezca a tu cadera"
          options={HIP_OPTIONS}
          value={profile.hips}
          onChange={(id) => update("hips", id)}
          render={(id) => <HipShapeFigure variant={id} />}
        />
      )}

      {step === "resultado" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center flex-1 py-4">
          <div className="flex justify-center">
            <div className="w-48">
              <PreviewFigure chest={profile.chest} waist={profile.waist} hips={profile.hips} />
            </div>
          </div>
          <div className="space-y-4">
            <p className="font-technical-micro text-atto-secondary">TALLE SUGERIDO</p>
            <p className="font-headline-lg uppercase text-black leading-none">{recommendation.size}</p>
            <p className="text-body-md text-atto-secondary leading-relaxed">{recommendation.summary}</p>
            <p className="font-technical-micro text-atto-secondary leading-relaxed">
              {recommendation.detail}
            </p>
            {recommendation.spec && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm pt-2">
                <SpecLine label="Pecho" value={`${recommendation.spec.chest} cm`} />
                <SpecLine label="Hombro" value={`${recommendation.spec.shoulder} cm`} />
                <SpecLine label="Manga" value={`${recommendation.spec.sleeve} cm`} />
                <SpecLine label="Largo" value={`${recommendation.spec.length} cm`} />
              </dl>
            )}
            {recommendation.alternate && (
              <p className="font-technical-micro">Alternativa: {recommendation.alternate}</p>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              {onApplySize && recommendation.size !== "—" && (
                <button
                  type="button"
                  onClick={() => onApplySize(recommendation.size)}
                  className="bg-black text-white font-label-caps px-5 py-3 hover:bg-neutral-800"
                >
                  USAR ESTE TALLE
                </button>
              )}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-black font-label-caps px-5 py-3 hover:bg-surface-container-low"
              >
                CONSULTAR
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 pt-4 flex items-center justify-between gap-3">
        {stepIndex > 0 ? (
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1 font-technical-micro text-atto-secondary hover:text-black"
          >
            <ChevronLeft className="h-4 w-4" />
            VOLVER
          </button>
        ) : (
          <span />
        )}
        {step !== "resultado" && (
          <button
            type="button"
            onClick={goNext}
            disabled={!canContinue}
            className="inline-flex items-center gap-2 bg-black text-white font-label-caps px-5 py-3 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            CONTINUAR
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}

export function SizeChartTable({ highlight }: { highlight?: string }) {
  return (
    <div className="overflow-x-auto border border-surface-container-high bg-white">
      <table className="w-full min-w-[520px] text-left">
        <caption className="sr-only">Guía de talles del proveedor en centímetros</caption>
        <thead>
          <tr className="bg-surface-container-low font-technical-micro text-atto-secondary">
            <th className="px-4 py-3">Medida</th>
            {OFFICIAL_SPECS.map((row) => (
              <th key={row.size} className="px-4 py-3">
                {row.size}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-technical-data">
          <SpecRow label="Pecho" cells={OFFICIAL_SPECS.map((row) => `${row.chest} cm`)} highlight={highlight} />
          <SpecRow label="Manga" cells={OFFICIAL_SPECS.map((row) => `${row.sleeve} cm`)} highlight={highlight} />
          <SpecRow label="Hombro" cells={OFFICIAL_SPECS.map((row) => `${row.shoulder} cm`)} highlight={highlight} />
          <SpecRow label="Largo" cells={OFFICIAL_SPECS.map((row) => `${row.length} cm`)} highlight={highlight} />
          <SpecRow
            label="Altura"
            cells={OFFICIAL_SPECS.map((row) => `${row.heightMin}–${row.heightMax} cm`)}
            highlight={highlight}
          />
          <SpecRow
            label="Peso"
            cells={OFFICIAL_SPECS.map((row) => `${row.weightMin}–${row.weightMax} kg`)}
            highlight={highlight}
          />
        </tbody>
      </table>
      <p className="px-4 py-3 font-technical-micro text-atto-secondary">
        Medidas de la prenda en centímetros. Puede haber 1–3 cm de diferencia por medición manual.
        Bajá un talle para un calce más slim, o subí para un look oversized.
      </p>
    </div>
  )
}

function SpecRow({
  label,
  cells,
  highlight,
}: {
  label: string
  cells: string[]
  highlight?: string
}) {
  return (
    <tr className="border-t border-surface-container-high">
      <td className="px-4 py-3 font-technical-micro text-atto-secondary">{label}</td>
      {OFFICIAL_SPECS.map((row, index) => (
        <td
          key={row.size}
          className={`px-4 py-3 ${highlight === row.size ? "bg-black text-white font-bold" : ""}`}
        >
          {cells[index]}
        </td>
      ))}
    </tr>
  )
}

function SpecLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-technical-micro text-atto-secondary">{label}</dt>
      <dd className="font-technical-data font-bold">{value}</dd>
    </div>
  )
}

function ShapeStep<T extends string>({
  title,
  subtitle,
  options,
  value,
  onChange,
  render,
}: {
  title: string
  subtitle: string
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
  render: (id: T) => ReactNode
}) {
  return (
    <div className="space-y-6 py-2">
      <div className="text-center">
        <h2 className="font-headline-sm uppercase text-black mb-2">{title}</h2>
        <p className="text-body-md text-atto-secondary">{subtitle}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-6">
        {options.map((option) => {
          const selected = option.id === value
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              className={`flex flex-col items-center gap-2 p-2 transition-colors ${
                selected ? "bg-surface-container-low" : "hover:bg-surface-container-low/60"
              }`}
            >
              {render(option.id)}
              <span className="font-technical-micro text-atto-secondary">
                {option.label}
                {selected ? " ✓" : ""}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
