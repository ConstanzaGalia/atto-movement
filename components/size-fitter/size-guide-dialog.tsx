"use client"

import { useState } from "react"
import { Ruler } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { VirtualFitter } from "@/components/size-fitter/virtual-fitter"

type SizeGuideDialogProps = {
  categorySlug?: string | null
  availableSizes?: string[]
  onApplySize?: (size: string) => void
}

export function SizeGuideDialog({
  categorySlug,
  availableSizes,
  onApplySize,
}: SizeGuideDialogProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 font-technical-micro text-atto-secondary hover:text-black underline underline-offset-4"
        >
          <Ruler className="h-3.5 w-3.5" />
          ¿Cuál es mi talle?
        </button>
      </DialogTrigger>
      <DialogContent
        className="max-w-[calc(100%-1rem)] sm:max-w-5xl max-h-[90vh] overflow-y-auto rounded-none p-4 sm:p-6"
        aria-describedby="fit-lab-desc"
      >
        <DialogHeader>
          <DialogTitle className="font-headline-sm uppercase">Fit Lab // Guía de talles</DialogTitle>
          <DialogDescription id="fit-lab-desc" className="font-technical-micro">
            Cargá tus medidas y el maniquí te recomienda el talle Atto para esta prenda.
          </DialogDescription>
        </DialogHeader>
        <VirtualFitter
          categorySlug={categorySlug}
          availableSizes={availableSizes}
          compact
          onApplySize={(size) => {
            onApplySize?.(size)
            setOpen(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
