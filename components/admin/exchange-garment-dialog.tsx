"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  EXCHANGE_METHOD_LABELS,
  remainingQuantity,
  type ExchangeQuote,
  type ExchangeSettlementMethod,
} from "@/lib/exchanges"

type ProductOption = { id: string; name: string; sku: string | null; price: number }
type VariantOption = { id: string; color: string; stock: number }
type SizeOption = { id: string; size: string; stock: number }

export type ExchangeSourceItem = {
  id: string
  product_name: string
  product_price: number
  quantity: number
  quantity_exchanged?: number | null
  variant_color: string | null
  variant_size: string | null
}

function money(value: number) {
  return `$ ${Number(value).toLocaleString("es-AR")}`
}

export function ExchangeGarmentDialog({
  open,
  onOpenChange,
  orderId,
  item,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderId: string
  item: ExchangeSourceItem | null
  onDone: () => void
}) {
  const supabase = createClient()
  const remaining = item ? remainingQuantity(item.quantity, item.quantity_exchanged) : 0
  const [products, setProducts] = useState<ProductOption[]>([])
  const [pickProductId, setPickProductId] = useState("")
  const [variants, setVariants] = useState<VariantOption[]>([])
  const [pickVariantId, setPickVariantId] = useState("")
  const [sizes, setSizes] = useState<SizeOption[]>([])
  const [pickSizeId, setPickSizeId] = useState("")
  const [qty, setQty] = useState("1")
  const [method, setMethod] = useState<ExchangeSettlementMethod>("pending")
  const [giftCardCode, setGiftCardCode] = useState("")
  const [notes, setNotes] = useState("")
  const [quote, setQuote] = useState<ExchangeQuote | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setPickProductId("")
    setPickVariantId("")
    setPickSizeId("")
    setVariants([])
    setSizes([])
    setQty("1")
    setMethod("pending")
    setGiftCardCode("")
    setNotes("")
    setQuote(null)
    const load = async () => {
      const { data } = await supabase.from("products").select("id, name, sku, price").order("name")
      setProducts((data as ProductOption[]) || [])
    }
    load()
  }, [open, item?.id])

  useEffect(() => {
    if (!pickProductId) {
      setVariants([])
      setPickVariantId("")
      setSizes([])
      setPickSizeId("")
      return
    }
    const loadVariants = async () => {
      const { data } = await supabase
        .from("product_variants")
        .select("id, color, stock")
        .eq("product_id", pickProductId)
        .order("color")
      setVariants((data as VariantOption[]) || [])
      setPickVariantId("")
      setSizes([])
      setPickSizeId("")
    }
    loadVariants()
  }, [pickProductId])

  useEffect(() => {
    if (!pickVariantId) {
      setSizes([])
      setPickSizeId("")
      return
    }
    const loadSizes = async () => {
      const { data } = await supabase
        .from("product_variant_sizes")
        .select("id, size, stock")
        .eq("variant_id", pickVariantId)
        .order("size")
      setSizes((data as SizeOption[]) || [])
      setPickSizeId("")
    }
    loadSizes()
  }, [pickVariantId])

  useEffect(() => {
    if (!open || !item || !pickProductId) {
      setQuote(null)
      return
    }
    const quantity = Number(qty)
    if (!Number.isInteger(quantity) || quantity < 1) {
      setQuote(null)
      return
    }
    let cancelled = false
    setQuoting(true)
    fetch("/api/admin/orders/exchange/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderItemId: item.id, toProductId: pickProductId, quantity }),
    })
      .then(async (res) => {
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) {
          setQuote(null)
          return
        }
        setQuote(data.quote as ExchangeQuote)
      })
      .finally(() => {
        if (!cancelled) setQuoting(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, item, pickProductId, qty])

  const delta = quote?.delta ?? 0
  const needsMethod = Math.abs(delta) >= 0.009

  const submit = async () => {
    if (!item) return
    const quantity = Number(qty)
    if (!pickSizeId || !Number.isInteger(quantity) || quantity < 1) {
      alert("Elegí producto, color, talle y cantidad")
      return
    }
    const size = sizes.find((s) => s.id === pickSizeId)
    if (size && size.stock < quantity) {
      alert(`Stock disponible: ${size.stock}`)
      return
    }
    if (needsMethod && method === "gift_card" && !giftCardCode.trim()) {
      alert("Ingresá el código de la gift card")
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/admin/orders/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          orderItemId: item.id,
          toVariantSizeId: pickSizeId,
          quantity,
          settlementMethod: needsMethod ? method : "pending",
          giftCardCode,
          notes,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || "No se pudo registrar el cambio")
        return
      }
      if (data.moneyError) {
        alert(`El stock se movió, pero la plata quedó pendiente: ${data.moneyError}`)
      }
      onOpenChange(false)
      onDone()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-none max-w-[calc(100%-2rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display uppercase">Cambiar prenda</DialogTitle>
          <DialogDescription>
            El crédito es lo que pagó el cliente. La prenda nueva se cotiza al precio de hoy.
          </DialogDescription>
        </DialogHeader>

        {item && (
          <div className="space-y-4 font-technical-data">
            <div className="border border-outline-variant p-3 space-y-1">
              <p className="font-technical-micro text-outline uppercase">Sale</p>
              <p className="font-bold uppercase">{item.product_name}</p>
              <p className="text-atto-secondary">
                {item.variant_color ? `${item.variant_color} · ` : ""}
                {item.variant_size ? `Talle ${item.variant_size} · ` : ""}
                Pagó {money(Number(item.product_price))} · {remaining} u.
              </p>
            </div>

            <div>
              <Label className="mb-1 block">Cantidad</Label>
              <Input
                type="number"
                min={1}
                max={remaining}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="rounded-none"
              />
            </div>

            <div>
              <Label className="mb-1 block">Prenda nueva</Label>
              <Select value={pickProductId || undefined} onValueChange={setPickProductId}>
                <SelectTrigger className="rounded-none">
                  <SelectValue placeholder="Elegir producto" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {pickProductId && (
              <div>
                <Label className="mb-1 block">Color</Label>
                <Select value={pickVariantId || undefined} onValueChange={setPickVariantId}>
                  <SelectTrigger className="rounded-none">
                    <SelectValue placeholder="Elegir color" />
                  </SelectTrigger>
                  <SelectContent>
                    {variants.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.color}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {pickVariantId && (
              <div>
                <Label className="mb-1 block">Talle</Label>
                <Select value={pickSizeId || undefined} onValueChange={setPickSizeId}>
                  <SelectTrigger className="rounded-none">
                    <SelectValue placeholder="Elegir talle" />
                  </SelectTrigger>
                  <SelectContent>
                    {sizes.map((s) => (
                      <SelectItem key={s.id} value={s.id} disabled={s.stock < 1}>
                        {s.size} ({s.stock})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="border border-outline-variant p-3 space-y-1">
              <p className="font-technical-micro text-outline uppercase">Plata</p>
              {quoting && <p className="text-atto-secondary">Cotizando…</p>}
              {quote && (
                <>
                  <p>Pagó {money(quote.creditTotal)}</p>
                  <p>
                    Prenda nueva {money(quote.chargeTotal)}
                    {quote.chargeLabel ? ` · ${quote.chargeLabel}` : ""}
                    {quote.chargeUnit < quote.catalogPrice - 0.009 && (
                      <span className="text-atto-secondary line-through ml-2">{money(quote.catalogPrice * quote.quantity)}</span>
                    )}
                  </p>
                  <p className="font-bold">
                    {quote.delta > 0.009
                      ? `Diferencia a cobrar ${money(quote.delta)}`
                      : quote.delta < -0.009
                        ? `Diferencia a devolver ${money(Math.abs(quote.delta))}`
                        : "Sin diferencia"}
                  </p>
                </>
              )}
            </div>

            {needsMethod && (
              <>
                <div>
                  <Label className="mb-1 block">Cómo se cierra</Label>
                  <Select value={method} onValueChange={(v) => setMethod(v as ExchangeSettlementMethod)}>
                    <SelectTrigger className="rounded-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Dejar pendiente</SelectItem>
                      <SelectItem value="cash">{EXCHANGE_METHOD_LABELS.cash}</SelectItem>
                      <SelectItem value="transfer">{EXCHANGE_METHOD_LABELS.transfer}</SelectItem>
                      <SelectItem value="mercadopago">{EXCHANGE_METHOD_LABELS.mercadopago}</SelectItem>
                      <SelectItem value="account_credit">{EXCHANGE_METHOD_LABELS.account_credit}</SelectItem>
                      <SelectItem value="gift_card">{EXCHANGE_METHOD_LABELS.gift_card}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {method === "gift_card" && (
                  <div>
                    <Label className="mb-1 block">Código gift card</Label>
                    <Input
                      value={giftCardCode}
                      onChange={(e) => setGiftCardCode(e.target.value)}
                      className="rounded-none uppercase"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <Label className="mb-1 block">Notas</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-none" />
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={submitting || !pickSizeId}
              className="bg-black text-white px-4 py-2 font-label-caps disabled:opacity-50"
            >
              {submitting ? "Guardando…" : "Confirmar cambio"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
