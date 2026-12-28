"use client"

import { useState, useEffect } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { createClient } from "@/lib/supabase/client"
import {
  AdminPageHeader,
  AdminDataTable,
  AdminTableHead,
  AdminTh,
  AdminTd,
  AdminStatusBadge,
} from "@/components/admin/ui"
import { AdminCreateOrderDialog } from "@/components/admin/admin-create-order-dialog"
import { ExchangeGarmentDialog, type ExchangeSourceItem } from "@/components/admin/exchange-garment-dialog"
import {
  isSettlementMethod,
  orderPaymentLabel,
  paymentMethodLabel,
  PAYMENT_STATUS_LABELS,
  type SettlementMethod,
} from "@/lib/payments"
import {
  EXCHANGE_METHOD_LABELS,
  remainingQuantity,
  type ExchangeSettlementMethod,
} from "@/lib/exchanges"

type Order = {
  id: string
  customer_name: string
  customer_email: string
  customer_phone: string | null
  shipping_address: string
  total_amount: number
  status: string
  notes: string | null
  created_at: string
  payment_status?: string
  payment_method?: string
  settlement_method?: string | null
  settled_via?: string | null
  payment_notes?: string | null
  paid_at?: string | null
  shipping_cost?: number
  shipping_carrier?: string | null
  tracking_number?: string | null
  internal_notes?: string | null
  gift_card_amount?: number
}

type OrderItem = {
  id: string
  product_name: string
  product_price: number
  quantity: number
  quantity_exchanged?: number | null
  source_exchange_id?: string | null
  subtotal: number
  variant_color: string | null
  variant_size: string | null
}

type OrderExchange = {
  id: string
  quantity: number
  from_product_name: string
  from_variant_color: string | null
  from_variant_size: string | null
  from_unit_price: number
  to_product_name: string
  to_variant_color: string | null
  to_variant_size: string | null
  credit_amount: number
  charge_amount: number
  delta: number
  settlement_method: ExchangeSettlementMethod
  settlement_status: string
  created_at: string
}

const PAYMENT_LABELS = PAYMENT_STATUS_LABELS

function defaultSettlement(order: Order): SettlementMethod {
  if (isSettlementMethod(order.settlement_method)) return order.settlement_method
  if (isSettlementMethod(order.payment_method)) return order.payment_method
  return "transfer"
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  preparing: "Preparando",
  delivered: "Entregado",
  cancelled: "Cancelado",
}

export function OrdersManager() {
  const [isLoading, setIsLoading] = useState(true)
  const [orders, setOrders] = useState<Order[]>([])
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState("all")
  const [paymentFilter, setPaymentFilter] = useState("all")
  const [methodFilter, setMethodFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [settlementMethod, setSettlementMethod] = useState<SettlementMethod>("transfer")
  const [paymentNotes, setPaymentNotes] = useState("")
  const [internalNotes, setInternalNotes] = useState("")
  const [carrier, setCarrier] = useState("")
  const [tracking, setTracking] = useState("")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [exchanges, setExchanges] = useState<OrderExchange[]>([])
  const [pendingByOrder, setPendingByOrder] = useState<Record<string, number>>({})
  const [exchangeItem, setExchangeItem] = useState<ExchangeSourceItem | null>(null)
  const [settleMethod, setSettleMethod] = useState<ExchangeSettlementMethod>("cash")
  const [settleGiftCode, setSettleGiftCode] = useState("")

  const supabase = createClient()

  const fetchOrders = async () => {
    setIsLoading(true)
    let query = supabase.from("orders").select("*").order("created_at", { ascending: false })

    if (statusFilter !== "all") query = query.eq("status", statusFilter)
    if (paymentFilter !== "all") query = query.eq("payment_status", paymentFilter)

    const { data } = await query
    let rows = (data as Order[]) || []
    if (methodFilter !== "all") {
      rows = rows.filter((o) => {
        if (methodFilter === "gift_card") {
          return o.payment_method === "gift_card" || Number(o.gift_card_amount || 0) > 0
        }
        return o.payment_method === methodFilter || o.settlement_method === methodFilter
      })
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      rows = rows.filter(
        (o) =>
          o.customer_name?.toLowerCase().includes(q) ||
          o.customer_email?.toLowerCase().includes(q) ||
          o.customer_phone?.toLowerCase().includes(q) ||
          o.id.toLowerCase().includes(q)
      )
    }
    setOrders(rows)
    if (rows.length) {
      const { data: pendingRows, error: pendingError } = await supabase
        .from("order_exchanges")
        .select("order_id, delta, settlement_status")
        .in(
          "order_id",
          rows.map((o) => o.id)
        )
        .in("settlement_status", ["pending_collect", "pending_refund"])
      const pending: Record<string, number> = {}
      if (!pendingError) {
        for (const row of pendingRows || []) {
          pending[row.order_id] = (pending[row.order_id] || 0) + Number(row.delta)
        }
      }
      setPendingByOrder(pending)
    } else {
      setPendingByOrder({})
    }
    setIsLoading(false)
  }

  useEffect(() => {
    fetchOrders()
  }, [statusFilter, paymentFilter, methodFilter])

  const handleViewOrder = async (order: Order) => {
    setSelectedOrder(order)
    setSettlementMethod(defaultSettlement(order))
    setPaymentNotes(order.payment_notes || "")
    setInternalNotes(order.internal_notes || "")
    setCarrier(order.shipping_carrier || "")
    setTracking(order.tracking_number || "")
    const [{ data }, exchangeResult] = await Promise.all([
      supabase.from("order_items").select("*").eq("order_id", order.id).order("created_at"),
      supabase.from("order_exchanges").select("*").eq("order_id", order.id).order("created_at"),
    ])
    if (data) setOrderItems(data)
    setExchanges(exchangeResult.error ? [] : (exchangeResult.data as OrderExchange[]) || [])
    setIsDialogOpen(true)
  }

  const handleStatusChange = async (orderId: string, newStatus: string, oldStatus: string) => {
    const response = await fetch("/api/orders/update-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, newStatus, oldStatus }),
    })
    if (!response.ok) {
      alert("Error al actualizar el estado del pedido")
      return
    }
    await fetchOrders()
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: newStatus })
    }
  }

  const markPayment = async (paymentStatus: string) => {
    if (!selectedOrder) return
    const response = await fetch("/api/orders/update-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: selectedOrder.id,
        paymentStatus,
        paymentNotes,
        settlementMethod: paymentStatus === "paid" ? settlementMethod : undefined,
      }),
    })
    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      alert(err.error || "Error al actualizar cobro")
      return
    }
    await fetchOrders()
    setSelectedOrder({
      ...selectedOrder,
      payment_status: paymentStatus,
      payment_notes: paymentNotes,
      settlement_method: paymentStatus === "paid" ? settlementMethod : null,
      settled_via:
        paymentStatus === "paid"
          ? selectedOrder.payment_status === "on_account"
            ? "account"
            : "direct"
          : null,
    })
  }

  const saveInternalNotes = async () => {
    if (!selectedOrder) return
    await fetch("/api/orders/update-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: selectedOrder.id, internalNotes }),
    })
    setSelectedOrder({ ...selectedOrder, internal_notes: internalNotes })
  }

  const saveShipping = async (notifyCustomer: boolean) => {
    if (!selectedOrder) return
    const response = await fetch("/api/orders/update-shipping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: selectedOrder.id,
        shippingCarrier: carrier,
        trackingNumber: tracking,
        notifyCustomer,
      }),
    })
    if (!response.ok) {
      alert("Error al guardar envío")
      return
    }
    setSelectedOrder({
      ...selectedOrder,
      shipping_carrier: carrier,
      tracking_number: tracking,
    })
    await fetchOrders()
  }

  const refreshSelectedOrder = async (order: Order) => {
    const [{ data }, exchangeResult] = await Promise.all([
      supabase.from("order_items").select("*").eq("order_id", order.id).order("created_at"),
      supabase.from("order_exchanges").select("*").eq("order_id", order.id).order("created_at"),
    ])
    if (data) setOrderItems(data)
    setExchanges(exchangeResult.error ? [] : (exchangeResult.data as OrderExchange[]) || [])
    await fetchOrders()
  }

  const settleExchange = async (exchangeId: string) => {
    if (settleMethod === "gift_card" && !settleGiftCode.trim()) {
      alert("Ingresá el código de la gift card")
      return
    }
    const res = await fetch("/api/admin/orders/exchange/settle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exchangeId,
        settlementMethod: settleMethod,
        giftCardCode: settleGiftCode,
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      alert(data.error || "No se pudo cerrar el cambio")
      return
    }
    setSettleGiftCode("")
    if (selectedOrder) await refreshSelectedOrder(selectedOrder)
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="OPS // ORDERS"
        title="Pedidos"
        description="Logística y cobranza. Marcá transferencias y cargá tracking."
        action={
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="border border-black bg-black px-3 py-2 font-label-caps text-white hover:bg-transparent hover:text-black"
          >
            + Pedido
          </button>
        }
      />

      <AdminCreateOrderDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreated={fetchOrders}
      />
      <ExchangeGarmentDialog
        open={Boolean(exchangeItem)}
        onOpenChange={(next) => {
          if (!next) setExchangeItem(null)
        }}
        orderId={selectedOrder?.id || ""}
        item={exchangeItem}
        onDone={() => {
          setExchangeItem(null)
          if (selectedOrder) refreshSelectedOrder(selectedOrder)
        }}
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <Input
          placeholder="Buscar nombre, email, tel…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
          className="rounded-none w-full sm:max-w-xs font-technical-data"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="rounded-none w-full sm:w-44 font-technical-data">
            <SelectValue placeholder="Logística" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas logística</SelectItem>
            <SelectItem value="pending">Pendientes</SelectItem>
            <SelectItem value="preparing">Preparando</SelectItem>
            <SelectItem value="delivered">Entregados</SelectItem>
            <SelectItem value="cancelled">Cancelados</SelectItem>
          </SelectContent>
        </Select>
        <Select value={paymentFilter} onValueChange={setPaymentFilter}>
          <SelectTrigger className="rounded-none w-full sm:w-44 font-technical-data">
            <SelectValue placeholder="Cobro" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos cobros</SelectItem>
            <SelectItem value="awaiting_transfer">Espera transfer</SelectItem>
            <SelectItem value="paid">Pagados</SelectItem>
            <SelectItem value="on_account">Cta. cte.</SelectItem>
            <SelectItem value="unpaid">Sin pagar</SelectItem>
            <SelectItem value="refunded">Reembolsados</SelectItem>
          </SelectContent>
        </Select>
        <Select value={methodFilter} onValueChange={setMethodFilter}>
          <SelectTrigger className="rounded-none w-full sm:w-48 font-technical-data">
            <SelectValue placeholder="Método" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los métodos</SelectItem>
            <SelectItem value="transfer">Transferencia</SelectItem>
            <SelectItem value="mercadopago">Mercado Pago</SelectItem>
            <SelectItem value="cash">Efectivo</SelectItem>
            <SelectItem value="account_credit">Cuenta corriente</SelectItem>
            <SelectItem value="gift_card">Gift card</SelectItem>
            <SelectItem value="mixed">Mixto</SelectItem>
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={fetchOrders}
          className="border border-black px-4 py-2 font-label-caps hover:bg-black hover:text-white transition-colors w-full sm:w-auto"
        >
          Filtrar
        </button>
      </div>

      {isLoading ? (
        <p className="font-technical-data text-atto-secondary uppercase">Cargando…</p>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {orders.map((order) => (
              <div key={order.id} className="border border-outline-variant bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-bold uppercase tracking-tight truncate">
                      {order.customer_name}
                    </p>
                    <p className="font-technical-micro text-atto-secondary normal-case truncate">
                      {order.customer_email}
                    </p>
                    <p className="font-technical-micro text-outline mt-1">
                      {new Date(order.created_at).toLocaleDateString("es-AR")}
                      {order.settlement_method && order.settlement_method !== order.payment_method
                        ? ` · cobro ${paymentMethodLabel(order.settlement_method)}`
                        : ""}
                    </p>
                  </div>
                  <p className="font-technical-data font-bold shrink-0">
                    $ {Number(order.total_amount).toLocaleString("es-AR")}
                  </p>
                </div>
                {pendingByOrder[order.id] != null && (
                  <AdminStatusBadge
                    status={pendingByOrder[order.id] > 0 ? "pending_collect" : "pending_refund"}
                    label={
                      pendingByOrder[order.id] > 0
                        ? `Cambio $ ${pendingByOrder[order.id].toLocaleString("es-AR")}`
                        : `Cambio $ ${Math.abs(pendingByOrder[order.id]).toLocaleString("es-AR")}`
                    }
                  />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <AdminStatusBadge
                    status={order.payment_method || "transfer"}
                    label={orderPaymentLabel(order.payment_method, order.gift_card_amount)}
                  />
                  <AdminStatusBadge
                    status={order.payment_status || "awaiting_transfer"}
                    label={PAYMENT_LABELS[order.payment_status || "awaiting_transfer"]}
                  />
                  <Select
                    value={order.status}
                    onValueChange={(v) => handleStatusChange(order.id, v, order.status)}
                  >
                    <SelectTrigger className="rounded-none h-8 w-full max-w-[11rem] font-technical-micro">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pendiente</SelectItem>
                      <SelectItem value="preparing">Preparando</SelectItem>
                      <SelectItem value="delivered">Entregado</SelectItem>
                      <SelectItem value="cancelled">Cancelado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <button
                  type="button"
                  onClick={() => handleViewOrder(order)}
                  className="font-technical-micro uppercase border-b border-black"
                >
                  Ver pedido
                </button>
              </div>
            ))}
          </div>

          <AdminDataTable desktopOnly>
            <AdminTableHead>
              <AdminTh>Fecha</AdminTh>
              <AdminTh>Cliente</AdminTh>
              <AdminTh>Total</AdminTh>
              <AdminTh>Método</AdminTh>
              <AdminTh>Cobro</AdminTh>
              <AdminTh>Logística</AdminTh>
              <AdminTh></AdminTh>
            </AdminTableHead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-surface-container-low/80">
                  <AdminTd>{new Date(order.created_at).toLocaleDateString("es-AR")}</AdminTd>
                  <AdminTd>
                    <div className="normal-case">
                      <p className="font-bold uppercase">{order.customer_name}</p>
                      <p className="text-atto-secondary">{order.customer_email}</p>
                    </div>
                  </AdminTd>
                  <AdminTd>
                    $ {Number(order.total_amount).toLocaleString("es-AR")}
                    {pendingByOrder[order.id] != null && (
                      <p className="text-atto-secondary">
                        Cambio {pendingByOrder[order.id] > 0 ? "a cobrar" : "a devolver"} $ {Math.abs(pendingByOrder[order.id]).toLocaleString("es-AR")}
                      </p>
                    )}
                  </AdminTd>
                  <AdminTd>
                    <p>{orderPaymentLabel(order.payment_method, order.gift_card_amount)}</p>
                    {order.settlement_method && order.settlement_method !== order.payment_method && (
                      <p className="text-atto-secondary">Cobro: {paymentMethodLabel(order.settlement_method)}</p>
                    )}
                  </AdminTd>
                  <AdminTd>
                    <AdminStatusBadge
                      status={order.payment_status || "awaiting_transfer"}
                      label={PAYMENT_LABELS[order.payment_status || "awaiting_transfer"]}
                    />
                  </AdminTd>
                  <AdminTd>
                    <Select
                      value={order.status}
                      onValueChange={(v) => handleStatusChange(order.id, v, order.status)}
                    >
                      <SelectTrigger className="rounded-none h-8 w-36 font-technical-micro">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pendiente</SelectItem>
                        <SelectItem value="preparing">Preparando</SelectItem>
                        <SelectItem value="delivered">Entregado</SelectItem>
                        <SelectItem value="cancelled">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                  </AdminTd>
                  <AdminTd>
                    <button
                      type="button"
                      onClick={() => handleViewOrder(order)}
                      className="font-technical-micro uppercase border-b border-black"
                    >
                      Ver
                    </button>
                  </AdminTd>
                </tr>
              ))}
            </tbody>
          </AdminDataTable>
        </>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="rounded-none max-w-[calc(100%-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display uppercase">
              Pedido {selectedOrder ? selectedOrder.id.slice(0, 8) : ""}
            </DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-5 font-technical-data">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                <p>
                  <span className="text-atto-secondary">Cliente</span>
                  <br />
                  {selectedOrder.customer_name}
                </p>
                <p>
                  <span className="text-atto-secondary">Email</span>
                  <br />
                  {selectedOrder.customer_email}
                </p>
                <p>
                  <span className="text-atto-secondary">Tel</span>
                  <br />
                  {selectedOrder.customer_phone || "—"}
                </p>
                <p>
                  <span className="text-atto-secondary">Método</span>
                  <br />
                  {orderPaymentLabel(selectedOrder.payment_method, selectedOrder.gift_card_amount)}
                  {selectedOrder.settlement_method &&
                    selectedOrder.settlement_method !== selectedOrder.payment_method && (
                      <span className="text-atto-secondary">
                        {" "}
                        · cobrado con {paymentMethodLabel(selectedOrder.settlement_method)}
                      </span>
                    )}
                </p>
                <p className="col-span-2">
                  <span className="text-atto-secondary">Dirección</span>
                  <br />
                  {selectedOrder.shipping_address}
                </p>
              </div>

              <div className="space-y-2 border border-outline-variant p-3">
                <p className="font-technical-micro text-outline uppercase">Ítems</p>
                {orderItems.map((item) => {
                  const remaining = remainingQuantity(item.quantity, item.quantity_exchanged)
                  const fullyExchanged = remaining < 1 && !item.source_exchange_id
                  return (
                    <div key={item.id} className="flex justify-between gap-2 items-start">
                      <div>
                        <span className={fullyExchanged ? "line-through text-atto-secondary" : ""}>
                          {item.product_name} × {item.source_exchange_id ? item.quantity : remaining}
                          {!item.source_exchange_id && item.quantity_exchanged
                            ? ` (de ${item.quantity})`
                            : ""}
                        </span>
                        {(item.variant_color || item.variant_size) && (
                          <p className="text-atto-secondary">
                            {item.variant_color || ""}
                            {item.variant_color && item.variant_size ? " · " : ""}
                            {item.variant_size ? `Talle ${item.variant_size}` : ""}
                          </p>
                        )}
                        {item.source_exchange_id && (
                          <p className="text-atto-secondary">Entró por cambio</p>
                        )}
                        {selectedOrder.status !== "cancelled" && remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => setExchangeItem(item)}
                            className="font-technical-micro uppercase border-b border-black mt-1"
                          >
                            Cambiar
                          </button>
                        )}
                      </div>
                      <span>$ {Number(item.product_price * (item.source_exchange_id ? item.quantity : remaining)).toLocaleString("es-AR")}</span>
                    </div>
                  )
                })}
                <div className="flex justify-between border-t pt-2 font-bold">
                  <span>Envío</span>
                  <span>$ {Number(selectedOrder.shipping_cost || 0).toLocaleString("es-AR")}</span>
                </div>
                {(selectedOrder.gift_card_amount || 0) > 0 && (
                  <div className="flex justify-between text-atto-secondary">
                    <span>Gift card</span>
                    <span>- $ {Number(selectedOrder.gift_card_amount).toLocaleString("es-AR")}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span>$ {Number(selectedOrder.total_amount).toLocaleString("es-AR")}</span>
                </div>
              </div>

              {exchanges.length > 0 && (
                <div className="space-y-3 border border-outline-variant p-3">
                  <p className="font-technical-micro text-outline uppercase">Cambios</p>
                  {exchanges.map((ex) => (
                    <div key={ex.id} className="space-y-2 border-t border-outline-variant pt-2 first:border-0 first:pt-0">
                      <p>
                        {ex.from_product_name}
                        {ex.from_variant_size ? ` ${ex.from_variant_size}` : ""} → {ex.to_product_name}
                        {ex.to_variant_size ? ` ${ex.to_variant_size}` : ""} × {ex.quantity}
                      </p>
                      <p className="text-atto-secondary">
                        Pagó $ {Number(ex.credit_amount).toLocaleString("es-AR")} · nueva $ {Number(ex.charge_amount).toLocaleString("es-AR")}
                        {ex.delta > 0.009
                          ? ` · a cobrar $ ${Number(ex.delta).toLocaleString("es-AR")}`
                          : ex.delta < -0.009
                            ? ` · a devolver $ ${Math.abs(Number(ex.delta)).toLocaleString("es-AR")}`
                            : " · parejo"}
                      </p>
                      <AdminStatusBadge
                        status={ex.settlement_status}
                        label={
                          ex.settlement_status === "settled"
                            ? `Cerrado · ${EXCHANGE_METHOD_LABELS[ex.settlement_method]}`
                            : ex.settlement_status === "pending_collect"
                              ? "Pendiente a cobrar"
                              : "Pendiente a devolver"
                        }
                      />
                      {ex.settlement_status !== "settled" && (
                        <div className="space-y-2">
                          <Select
                            value={settleMethod}
                            onValueChange={(v) => setSettleMethod(v as ExchangeSettlementMethod)}
                          >
                            <SelectTrigger className="rounded-none font-technical-data">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Efectivo</SelectItem>
                              <SelectItem value="transfer">Transferencia</SelectItem>
                              <SelectItem value="mercadopago">Mercado Pago</SelectItem>
                              <SelectItem value="account_credit">Cuenta corriente</SelectItem>
                              <SelectItem value="gift_card">Gift card</SelectItem>
                            </SelectContent>
                          </Select>
                          {settleMethod === "gift_card" && (
                            <Input
                              placeholder="Código gift card"
                              value={settleGiftCode}
                              onChange={(e) => setSettleGiftCode(e.target.value)}
                              className="rounded-none uppercase"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => settleExchange(ex.id)}
                            className="border border-black px-3 py-2 font-label-caps"
                          >
                            Cerrar diferencia
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 border border-outline-variant p-3">
                <p className="font-technical-micro text-outline uppercase">Cobro</p>
                <AdminStatusBadge
                  status={selectedOrder.payment_status || "awaiting_transfer"}
                  label={PAYMENT_LABELS[selectedOrder.payment_status || "awaiting_transfer"]}
                />
                {selectedOrder.payment_status === "on_account" && (
                  <p className="text-atto-secondary">
                    Al marcarlo pagado se descuenta este pedido de la cuenta corriente. No lo cargues otra vez en la ficha.
                  </p>
                )}
                <Select value={settlementMethod} onValueChange={(v) => setSettlementMethod(v as SettlementMethod)}>
                  <SelectTrigger className="rounded-none font-technical-data">
                    <SelectValue placeholder="Cobrado con" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="transfer">Cobrado con transferencia</SelectItem>
                    <SelectItem value="mercadopago">Cobrado con Mercado Pago</SelectItem>
                    <SelectItem value="cash">Cobrado con efectivo</SelectItem>
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Ref. transferencia / notas de pago"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="rounded-none"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => markPayment("paid")}
                    className="bg-black text-white px-3 py-2 font-label-caps"
                  >
                    Marcar pagado
                  </button>
                  <button
                    type="button"
                    onClick={() => markPayment("awaiting_transfer")}
                    className="border border-black px-3 py-2 font-label-caps"
                  >
                    Espera transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => markPayment("refunded")}
                    className="border border-outline px-3 py-2 font-label-caps text-atto-secondary"
                  >
                    Reembolso
                  </button>
                </div>
              </div>

              <div className="space-y-2 border border-outline-variant p-3">
                <p className="font-technical-micro text-outline uppercase">Envío / tracking</p>
                <Input
                  placeholder="Carrier"
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="rounded-none"
                />
                <Input
                  placeholder="Tracking"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  className="rounded-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => saveShipping(false)}
                    className="border border-black px-3 py-2 font-label-caps"
                  >
                    Guardar
                  </button>
                  <button
                    type="button"
                    onClick={() => saveShipping(true)}
                    className="bg-black text-white px-3 py-2 font-label-caps"
                  >
                    Guardar + email
                  </button>
                </div>
              </div>

              <div className="space-y-2 border border-outline-variant p-3">
                <p className="font-technical-micro text-outline uppercase">Notas internas</p>
                <Textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} className="rounded-none" />
                <button
                  type="button"
                  onClick={saveInternalNotes}
                  className="border border-black px-3 py-2 font-label-caps"
                >
                  Guardar notas
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-technical-micro text-outline">Logística:</span>
                <AdminStatusBadge status={selectedOrder.status} label={STATUS_LABELS[selectedOrder.status]} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
