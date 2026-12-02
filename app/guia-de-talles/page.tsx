import { AttoTelemetryBar } from "@/components/atto/atto-telemetry-bar"
import { SizeChartTable } from "@/components/size-fitter/size-wizard"
import { SizeGuideDialog } from "@/components/size-fitter/size-guide-dialog"
import { WHATSAPP_URL } from "@/lib/brand"
import { SHORTS_SPECS_FITTED } from "@/lib/size-guide"
import Link from "next/link"

export const metadata = {
  title: "Guía de talles Atto",
  description:
    "Guía de talles de remeras y shorts Atto en centímetros. Completá altura, peso y forma corporal para obtener el talle sugerido.",
}

export default function GuiaDeTallesPage() {
  return (
    <div className="min-h-screen">
      <AttoTelemetryBar
        left="GUÍA DE TALLES // REMERAS Y SHORTS"
        right={
          <>
            <span className="hidden sm:inline">CURVA S–XL EN CM</span>
            <span className="text-black font-bold">PROVEEDOR</span>
          </>
        }
      />

      <div className="px-atto py-8 lg:py-12">
        <div className="max-w-4xl mx-auto space-y-10">
          <header className="max-w-2xl">
            <p className="font-technical-micro text-atto-secondary mb-3">ATTO // TALLE</p>
            <h1 className="font-headline-lg uppercase text-black mb-4">Guía de talles</h1>
            <p className="text-body-lg text-atto-secondary leading-relaxed mb-6">
              Medidas del proveedor en centímetros: remeras y shorts. En cada prenda también
              podés abrir el probador y te sugerimos el talle con tu altura, peso y forma.
            </p>
            <div className="max-w-sm">
              <SizeGuideDialog />
            </div>
          </header>

          <SizeChartTable kind="remeras" />
          <SizeChartTable kind="shorts" title="Shorts — corte amplio" />
          <SizeChartTable
            kind="shorts"
            title="Shorts — corte más ceñido"
            specs={SHORTS_SPECS_FITTED}
          />

          <section className="border border-surface-container-high bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-technical-micro text-atto-secondary mb-1">SI TODAVÍA DUDÁS</p>
              <p className="font-headline-sm uppercase text-black">Te lo confirmamos por WhatsApp</p>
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
