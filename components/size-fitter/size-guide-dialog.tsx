"use client"

import { useState } from "react"
import { Ruler } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { SizeWizard } from "@/components/size-fitter/size-wizard"
import type { GarmentKind } from "@/lib/size-guide"

type SizeGuideDialogProps = {
  availableSizes?: string[]
  productImage?: string | null
  productName?: string
  garmentKind?: GarmentKind
  onApplySize?: (size: string) => void
  variant?: "link" | "button"
}

export function SizeGuideDialog({
  availableSizes,
  productImage,
  productName,
  garmentKind,
  onApplySize,
  variant = "button",
}: SizeGuideDialogProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {variant === "link" ? (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 font-technical-micro text-atto-secondary hover:text-black underline underline-offset-4"
          >
            <Ruler className="h-3.5 w-3.5" />
            ¿Cuál es mi talle?
          </button>
        ) : (
          <button
            type="button"
            className="w-full inline-flex items-center justify-center gap-2 border border-surface-container-highest bg-surface-container-low px-4 py-3 font-label-caps text-black hover:border-black transition-colors"
          >
            <Ruler className="h-4 w-4" />
            ¿Cuál es mi talle?
          </button>
        )}
      </DialogTrigger>
      <DialogContent
        className="max-w-[calc(100%-1rem)] sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-none p-5 sm:p-8"
        aria-describedby="fit-lab-desc"
      >
        <DialogTitle className="sr-only">Guía de talles Atto</DialogTitle>
        <DialogDescription id="fit-lab-desc" className="sr-only">
          Completá altura, peso y forma corporal para obtener el talle sugerido.
        </DialogDescription>
        <SizeWizard
          availableSizes={availableSizes}
          productImage={productImage}
          productName={productName}
          garmentKind={garmentKind}
          onApplySize={
            onApplySize
              ? (size) => {
                  onApplySize(size)
                  setOpen(false)
                }
              : undefined
          }
        />
      </DialogContent>
    </Dialog>
  )
}
