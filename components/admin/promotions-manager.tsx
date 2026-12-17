"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createClient } from "@/lib/supabase/client"
import {
  AdminPageHeader,
  AdminDataTable,
  AdminTableHead,
  AdminTh,
  AdminTd,
  AdminStatusBadge,
} from "@/components/admin/ui"
import { bundleBadgeLabel, bundleBenefit, quoteCart, type BundlePromo } from "@/lib/promotions-pricing"

type Benefit = "percentage" | "fixed" | "two_for_one" | "three_for_two" | "custom"

type Promotion = {
  id: string
  name: string
  type: "site_wide" | "product_specific"
  mechanic: "unit" | "bundle" | null
  discount_type: "percentage" | "fixed"
  discount_value: number
  buy_quantity: number | null
  discounted_quantity: number | null
  starts_at: string
  ends_at: string | null
  is_active: boolean
  created_at: string
}

type Product = { id: string; name: string }

function benefitFromPromo(promo: Promotion | null): Benefit {
  if (!promo || promo.mechanic !== "bundle") {
    return promo?.discount_type === "fixed" ? "fixed" : "percentage"
  }
  const pct = Number(promo.discount_value)
  if (promo.buy_quantity === 2 && promo.discounted_quantity === 1 && pct >= 99.995) return "two_for_one"
  if (promo.buy_quantity === 3 && promo.discounted_quantity === 1 && pct >= 99.995) return "three_for_two"
  return "custom"
}

function toDatetimeLocal(value: string | null | undefined): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function dealFromBenefit(
  benefit: Benefit,
  discountValue: number,
  buyQuantity: number,
  discountedQuantity: number
) {
  if (benefit === "two_for_one") {
    return { mechanic: "bundle" as const, discount_type: "percentage" as const, discount_value: 100, buy_quantity: 2, discounted_quantity: 1 }
  }
  if (benefit === "three_for_two") {
    return { mechanic: "bundle" as const, discount_type: "percentage" as const, discount_value: 100, buy_quantity: 3, discounted_quantity: 1 }
  }
  if (benefit === "custom") {
    return {
      mechanic: "bundle" as const,
      discount_type: "percentage" as const,
      discount_value: discountValue,
      buy_quantity: buyQuantity,
      discounted_quantity: discountedQuantity,
    }
  }
  return {
    mechanic: "unit" as const,
    discount_type: benefit,
    discount_value: discountValue,
    buy_quantity: null,
    discounted_quantity: null,
  }
}

function formatDiscount(promo: Promotion) {
  if (promo.mechanic === "bundle" && promo.buy_quantity && promo.discounted_quantity) {
    return bundleBadgeLabel({
      buy_quantity: promo.buy_quantity,
      discounted_quantity: promo.discounted_quantity,
      discount_value: Number(promo.discount_value),
    })
  }
  if (promo.discount_type === "percentage") return `${promo.discount_value}%`
  return `$${Number(promo.discount_value).toLocaleString("es-AR")}`
}

function bundlePreview(promo: Pick<BundlePromo, "buy_quantity" | "discounted_quantity" | "discount_value">): string {
  const count = Math.max(promo.buy_quantity, 2)
  const prices = Array.from({ length: count }, (_, index) => 12000 - index * 2000).filter((price) => price > 0)
  const quote = quoteCart(
    {
      siteWide: null,
      siteWideUnits: [],
      byProduct: {},
      bundles: [
        {
          id: "preview",
          name: "Promo",
          buy_quantity: promo.buy_quantity,
          discounted_quantity: promo.discounted_quantity,
          discount_value: promo.discount_value,
          product_ids: null,
        },
      ],
    },
    prices.map((price, index) => ({
      key: String(index),
      productId: String(index),
      unitPrice: price,
      quantity: 1,
    }))
  )
  const listed = prices.map((price) => `$${price.toLocaleString("es-AR")}`).join(" + ")
  return `${listed} → pagás $${quote.subtotal.toLocaleString("es-AR")}. ${bundleBenefit(promo)}.`
}

export function PromotionsManager() {
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [promoType, setPromoType] = useState<"site_wide" | "product_specific">("site_wide")
  const [benefit, setBenefit] = useState<Benefit>("percentage")
  const [discountValue, setDiscountValue] = useState("10")
  const [buyQuantity, setBuyQuantity] = useState("2")
  const [discountedQuantity, setDiscountedQuantity] = useState("1")
  const [name, setName] = useState("")
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set())

  const supabase = createClient()

  const fetchPromotions = async () => {
    const { data } = await supabase.from("promotions").select("*").order("created_at", { ascending: false })
    if (data) setPromotions(data)
  }

  const fetchProducts = async () => {
    const { data } = await supabase.from("products").select("id, name").order("name")
    if (data) setProducts(data)
  }

  useEffect(() => {
    fetchPromotions()
    fetchProducts()
  }, [])

  useEffect(() => {
    if (!isDialogOpen) return
    setFormError(null)
    if (editingPromo) {
      setName(editingPromo.name)
      setPromoType(editingPromo.type)
      setBenefit(benefitFromPromo(editingPromo))
      setDiscountValue(String(editingPromo.discount_value ?? 0))
      setBuyQuantity(String(editingPromo.buy_quantity ?? 2))
      setDiscountedQuantity(String(editingPromo.discounted_quantity ?? 1))
      setStartsAt(toDatetimeLocal(editingPromo.starts_at))
      setEndsAt(toDatetimeLocal(editingPromo.ends_at))
      setIsActive(editingPromo.is_active)
      if (editingPromo.type === "product_specific") {
        supabase
          .from("promotion_products")
          .select("product_id")
          .eq("promotion_id", editingPromo.id)
          .then(({ data }) => {
            setSelectedProductIds(new Set((data ?? []).map((row) => row.product_id)))
          })
      } else {
        setSelectedProductIds(new Set())
      }
    } else {
      setName("")
      setPromoType("site_wide")
      setBenefit("percentage")
      setDiscountValue("10")
      setBuyQuantity("2")
      setDiscountedQuantity("1")
      setStartsAt("")
      setEndsAt("")
      setIsActive(true)
      setSelectedProductIds(new Set())
    }
  }, [editingPromo, isDialogOpen])

  const isBundle = benefit === "two_for_one" || benefit === "three_for_two" || benefit === "custom"
  const deal = dealFromBenefit(
    benefit,
    Number(discountValue),
    Number(buyQuantity),
    Number(discountedQuantity)
  )

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError("Poné un nombre para la promo.")
      return
    }
    if (deal.mechanic === "unit") {
      if (!Number.isFinite(deal.discount_value) || deal.discount_value < 0) {
        setFormError("El valor del descuento tiene que ser 0 o más.")
        return
      }
      if (deal.discount_type === "percentage" && deal.discount_value > 100) {
        setFormError("El porcentaje no puede pasar de 100.")
        return
      }
    } else {
      if (
        !Number.isInteger(deal.buy_quantity) ||
        !deal.buy_quantity ||
        deal.buy_quantity < 2 ||
        !Number.isInteger(deal.discounted_quantity) ||
        !deal.discounted_quantity ||
        deal.discounted_quantity < 1 ||
        deal.discounted_quantity >= deal.buy_quantity
      ) {
        setFormError("La cantidad bonificada tiene que ser menor que las prendas del grupo.")
        return
      }
      if (deal.discount_value < 0 || deal.discount_value > 100) {
        setFormError("El porcentaje tiene que estar entre 0 y 100. 100 es gratis.")
        return
      }
    }
    if (promoType === "product_specific" && selectedProductIds.size === 0) {
      setFormError("Elegí al menos una prenda.")
      return
    }

    setIsSubmitting(true)
    const startsAtISO = startsAt ? new Date(startsAt).toISOString() : new Date().toISOString()
    const endsAtISO = endsAt ? new Date(endsAt).toISOString() : null
    const payload = {
      name: trimmedName,
      type: promoType,
      mechanic: deal.mechanic,
      discount_type: deal.discount_type,
      discount_value: deal.discount_value,
      buy_quantity: deal.buy_quantity,
      discounted_quantity: deal.discounted_quantity,
      starts_at: startsAtISO,
      ends_at: endsAtISO,
      is_active: isActive,
    }

    try {
      let promotionId = editingPromo?.id
      if (editingPromo) {
        const { error } = await supabase
          .from("promotions")
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq("id", editingPromo.id)
        if (error) throw error
        await supabase.from("promotion_products").delete().eq("promotion_id", editingPromo.id)
      } else {
        const { data: inserted, error } = await supabase
          .from("promotions")
          .insert(payload)
          .select("id")
          .single()
        if (error) throw error
        promotionId = inserted.id
      }

      if (promotionId && promoType === "product_specific" && selectedProductIds.size > 0) {
        const { error } = await supabase.from("promotion_products").insert(
          Array.from(selectedProductIds).map((product_id) => ({
            promotion_id: promotionId,
            product_id,
          }))
        )
        if (error) throw error
      }

      await fetchPromotions()
      setIsDialogOpen(false)
      setEditingPromo(null)
    } catch (err) {
      console.error("Error saving promotion:", err)
      setFormError("No se pudo guardar la promo. Revisá los datos e intentá de nuevo.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta promoción?")) return
    await supabase.from("promotions").delete().eq("id", id)
    await fetchPromotions()
  }

  const formatDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("es-AR", { dateStyle: "short" }) : "-")

  const openCreate = () => {
    setEditingPromo(null)
    setIsDialogOpen(true)
  }

  const openEdit = (promo: Promotion) => {
    setEditingPromo(promo)
    setIsDialogOpen(true)
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="OPS // PROMOS"
        title="Promociones"
        description="Descuento por prenda, o promo por cantidad: 2x1, 3x2 y porcentaje sobre la más barata. Las prendas con descuento de productos específicos no entran en el 2x1/3x2 de toda la web."
        action={
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) setEditingPromo(null)
            }}
          >
            <DialogTrigger asChild>
              <button
                type="button"
                onClick={openCreate}
                className="border border-black bg-black px-3 py-2 font-label-caps text-white hover:bg-transparent hover:text-black"
              >
                + Promo
              </button>
            </DialogTrigger>
            <DialogContent className="rounded-none max-w-[calc(100%-2rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-display uppercase">
                  {editingPromo ? "Editar promoción" : "Nueva promoción"}
                </DialogTitle>
                <DialogDescription>
                  El nombre sale en el banner. En cada prenda se ve la etiqueta, y el descuento se aplica en el carrito.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label>Nombre</Label>
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    placeholder="Ej: 2x1 de verano"
                  />
                </div>
                <div>
                  <Label>Alcance</Label>
                  <Select value={promoType} onValueChange={(value) => setPromoType(value as "site_wide" | "product_specific")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="site_wide">Toda la web</SelectItem>
                      <SelectItem value="product_specific">Productos específicos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Beneficio</Label>
                  <Select value={benefit} onValueChange={(value) => setBenefit(value as Benefit)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">Porcentaje en cada prenda</SelectItem>
                      <SelectItem value="fixed">Monto fijo en cada prenda</SelectItem>
                      <SelectItem value="two_for_one">2x1, la más barata gratis</SelectItem>
                      <SelectItem value="three_for_two">3x2, la más barata gratis</SelectItem>
                      <SelectItem value="custom">Cada N, las más baratas con %</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {benefit === "percentage" || benefit === "fixed" ? (
                  <div>
                    <Label>{benefit === "percentage" ? "Porcentaje" : "Monto"}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={benefit === "percentage" ? 100 : undefined}
                      step={0.01}
                      required
                      value={discountValue}
                      onChange={(event) => setDiscountValue(event.target.value)}
                      placeholder={benefit === "percentage" ? "20" : "5000"}
                    />
                  </div>
                ) : null}

                {benefit === "custom" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <Label>Cada cuántas</Label>
                      <Input
                        type="number"
                        min={2}
                        step={1}
                        required
                        value={buyQuantity}
                        onChange={(event) => setBuyQuantity(event.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Más baratas</Label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        required
                        value={discountedQuantity}
                        onChange={(event) => setDiscountedQuantity(event.target.value)}
                      />
                    </div>
                    <div>
                      <Label>% off</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step={0.01}
                        required
                        value={discountValue}
                        onChange={(event) => setDiscountValue(event.target.value)}
                        placeholder="100 = gratis"
                      />
                    </div>
                  </div>
                ) : null}

                {isBundle && deal.mechanic === "bundle" && deal.buy_quantity && deal.discounted_quantity ? (
                  <p className="border border-black bg-surface-container-low px-3 py-2 font-technical-data text-black">
                    Etiqueta: {bundleBadgeLabel(deal)}. {bundlePreview(deal)}
                  </p>
                ) : null}

                <div>
                  <Label>Vigencia desde</Label>
                  <Input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                  />
                </div>
                <div>
                  <Label>Vigencia hasta (opcional)</Label>
                  <Input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(event) => setEndsAt(event.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked={isActive} onCheckedChange={(checked) => setIsActive(Boolean(checked))} />
                  <Label>Activa</Label>
                </div>
                {promoType === "product_specific" && (benefit === "percentage" || benefit === "fixed") ? (
                  <p className="border border-black bg-surface-container-low px-3 py-2 font-technical-data text-black">
                    Estas prendas no entran en un 2x1 o 3x2 de toda la web. Pagan solo este descuento.
                  </p>
                ) : null}

                {promoType === "product_specific" && (
                  <div>
                    <Label className="mb-2 block">Productos incluidos</Label>
                    <div className="border rounded-md p-2 max-h-48 overflow-y-auto space-y-2">
                      {products.map((product) => (
                        <label key={product.id} className="flex items-center gap-2 cursor-pointer">
                          <Checkbox
                            checked={selectedProductIds.has(product.id)}
                            onCheckedChange={(checked) => {
                              setSelectedProductIds((prev) => {
                                const next = new Set(prev)
                                if (checked) next.add(product.id)
                                else next.delete(product.id)
                                return next
                              })
                            }}
                          />
                          <span className="text-sm">{product.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {formError ? <p className="text-sm text-red-700">{formError}</p> : null}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setIsDialogOpen(false)} className="border border-black px-3 py-2 font-label-caps">
                    Cancelar
                  </button>
                  <button type="submit" disabled={isSubmitting} className="bg-black text-white px-3 py-2 font-label-caps disabled:opacity-50">
                    {isSubmitting ? "Guardando…" : "Guardar"}
                  </button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="md:hidden space-y-3">
        {promotions.map((promo) => (
          <div key={promo.id} className="border border-outline-variant bg-white p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display font-bold uppercase tracking-tight">{promo.name}</p>
                <p className="font-technical-micro text-atto-secondary mt-1">
                  {promo.type === "site_wide" ? "Site-wide" : "Productos"} · {formatDiscount(promo)}
                </p>
                <p className="font-technical-micro text-outline normal-case mt-1">
                  {formatDate(promo.starts_at)} → {formatDate(promo.ends_at)}
                </p>
              </div>
              <AdminStatusBadge status={promo.is_active ? "active" : "inactive"} label={promo.is_active ? "Activa" : "Off"} />
            </div>
            <div className="flex gap-3">
              <button type="button" className="font-technical-micro uppercase border-b border-black" onClick={() => openEdit(promo)}>
                Editar
              </button>
              <button
                type="button"
                className="font-technical-micro uppercase text-atto-secondary border-b border-outline"
                onClick={() => handleDelete(promo.id)}
              >
                Borrar
              </button>
            </div>
          </div>
        ))}
      </div>

      <AdminDataTable desktopOnly>
        <AdminTableHead>
          <AdminTh>Nombre</AdminTh>
          <AdminTh>Tipo</AdminTh>
          <AdminTh>Dto.</AdminTh>
          <AdminTh>Vigencia</AdminTh>
          <AdminTh>Estado</AdminTh>
          <AdminTh></AdminTh>
        </AdminTableHead>
        <tbody>
          {promotions.map((promo) => (
            <tr key={promo.id} className="hover:bg-surface-container-low/80">
              <AdminTd className="font-bold uppercase">{promo.name}</AdminTd>
              <AdminTd>{promo.type === "site_wide" ? "Site-wide" : "Productos"}</AdminTd>
              <AdminTd>{formatDiscount(promo)}</AdminTd>
              <AdminTd className="normal-case">
                {formatDate(promo.starts_at)} → {formatDate(promo.ends_at)}
              </AdminTd>
              <AdminTd>
                <AdminStatusBadge status={promo.is_active ? "active" : "inactive"} label={promo.is_active ? "Activa" : "Off"} />
              </AdminTd>
              <AdminTd>
                <div className="flex gap-3 justify-end">
                  <button type="button" className="font-technical-micro uppercase border-b border-black" onClick={() => openEdit(promo)}>
                    Editar
                  </button>
                  <button
                    type="button"
                    className="font-technical-micro uppercase text-atto-secondary border-b border-outline"
                    onClick={() => handleDelete(promo.id)}
                  >
                    Borrar
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
        </tbody>
      </AdminDataTable>
      {promotions.length === 0 && (
        <p className="font-technical-data text-atto-secondary uppercase">Sin promociones</p>
      )}
    </div>
  )
}
