import Link from "next/link"
import { AttoTelemetryBar } from "@/components/atto/atto-telemetry-bar"
import { VirtualFitter } from "@/components/size-fitter/virtual-fitter"
import { SIZE_CHARTS } from "@/lib/size-guide"
import { WHATSAPP_URL } from "@/lib/brand"

export const metadata = {
  title: "Fit Lab — Guía de talles Atto",
  description:
    "Probador virtual de talles Atto: cargá busto, cintura, cadera y altura y obtené el talle recomendado para trail gear y prendas de la colección.",
}

export default function GuiaDeTallesPage() {
  return (
    <div className="min-h-screen">
      <AttoTelemetryBar
        left="FIT LAB: SIZE MATRIX ONLINE"
        right={
          <>
            <span className="hidden sm:inline">CURVA S–XL + TALLE ÚNICO</span>
            <span className="text-black font-bold">BODY SPEC</span>
          </>
        }
      />

      <div className="px-atto py-8 lg:py-12">
        <div className="max-w-7xl mx-auto space-y-10">
          <header className="max-w-3xl">
            <p className="font-technical-micro text-atto-secondary mb-3">ATTO LABS // FIT PROTOCOL</p>
            <h1 className="font-headline-lg uppercase text-black mb-4 break-words">
              Probador virtual de talles
            </h1>
            <p className="text-body-lg text-atto-secondary leading-relaxed">
              Cargá tus medidas y el maniquí técnico se ajusta en vivo. Cruzamos busto, cintura y
              cadera con la curva Atto para recomendarte el talle — sin foto, sin app extra.
            </p>
          </header>

          <VirtualFitter />

          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.values(SIZE_CHARTS)
              .filter((chart) => chart.family !== "onesize")
              .map((chart) => (
                <div
                  key={chart.family}
                  className="bg-surface-container-low border border-surface-container-high p-5"
                >
                  <p className="font-technical-micro text-atto-secondary mb-2">
                    {chart.family.toUpperCase()}
                  </p>
                  <h2 className="font-label-caps text-black mb-2">{chart.label}</h2>
                  <p className="text-body-md text-atto-secondary leading-relaxed">{chart.hint}</p>
                </div>
              ))}
          </section>

          <section className="border border-surface-container-high bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-technical-micro text-atto-secondary mb-1">SI TODAVÍA DUDÁS</p>
              <p className="font-headline-sm uppercase text-black">
                Te confirmamos el calce por WhatsApp
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/tienda"
                className="inline-flex bg-black text-white font-label-caps px-5 py-3 hover:bg-neutral-800"
              >
                IR A LA COLECCIÓN
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex border border-black font-label-caps px-5 py-3 hover:bg-surface-container-low"
              >
                CANAL WHATSAPP
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
