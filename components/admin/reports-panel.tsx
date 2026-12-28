"use client"

import { useEffect, useMemo, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Input } from "@/components/ui/input"
import { AdminPageHeader, AdminKpiStrip, AdminDataTable, AdminTableHead, AdminTh, AdminTd } from "@/components/admin/ui"
import {
  addCollectionAmount,
  addCreditCollection,
  orderPaymentLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  roundMoney,
  sortedMoneyRows,
  splitOrderCollection,
  splitOrderSale,
} from "@/lib/payments"
import { remainingQuantity } from "@/lib/exchanges"

type Order = {
  id: string
  total_amount: number
  gift_card_amount?: number | null
  payment_status: string
  payment_method: string
  settlement_method?: string | null
  settled_via?: string | null
  status: string
  created_at: string
  paid_at?: string | null
  customer_name: string
}

type CreditPayment = {
  amount: number
  payment_method: string | null
}

type OrderItem = {
  product_name: string
  quantity: number
  quantity_exchanged?: number | null
  source_exchange_id?: string | null
  product_price: number
  subtotal: number
  order_id: string
}

type ExchangeRow = {
  delta: number
  settlement_status: string
  settlement_method: string
  created_at: string
  settled_at: string | null
}

function monthStart() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10)
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function ReportsPanel() {
  const supabase = createClient()
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [orders, setOrders] = useState<Order[]>([])
  const [items, setItems] = useState<OrderItem[]>([])
  const [creditPayments, setCreditPayments] = useState<CreditPayment[]>([])
  const [collectedOrders, setCollectedOrders] = useState<Order[]>([])
  const [exchanges, setExchanges] = useState<ExchangeRow[]>([])

  const load = async () => {
    const fromIso = new Date(from).toISOString()
    const toDate = new Date(to)
    toDate.setHours(23, 59, 59, 999)
    const { data } = await supabase
      .from("orders")
      .select(
        "id, total_amount, gift_card_amount, payment_status, payment_method, settlement_method, settled_via, status, created_at, paid_at, customer_name"
      )
      .gte("created_at", fromIso)
      .lte("created_at", toDate.toISOString())
      .order("created_at", { ascending: false })
    const rows = (data as Order[]) || []
    setOrders(rows)
    if (rows.length) {
      const { data: itemRows } = await supabase
        .from("order_items")
        .select("product_name, quantity, quantity_exchanged, source_exchange_id, product_price, subtotal, order_id")
        .in(
          "order_id",
          rows.map((o) => o.id)
        )
      setItems((itemRows as OrderItem[]) || [])
    } else {
      setItems([])
    }

    const { data: collected } = await supabase
      .from("orders")
      .select(
        "id, total_amount, gift_card_amount, payment_status, payment_method, settlement_method, settled_via, status, created_at, paid_at, customer_name"
      )
      .eq("payment_status", "paid")
      .gte("paid_at", fromIso)
      .lte("paid_at", toDate.toISOString())
    const collectedRows = ((collected as Order[]) || []).filter((order) => order.status !== "cancelled")
    const legacyPaid = rows.filter(
      (order) => order.payment_status === "paid" && order.status !== "cancelled" && !order.paid_at
    )
    const seen = new Set(collectedRows.map((order) => order.id))
    setCollectedOrders([...collectedRows, ...legacyPaid.filter((order) => !seen.has(order.id))])

    const { data: payments } = await supabase
      .from("credit_movements")
      .select("amount, payment_method, type, created_at")
      .eq("type", "payment")
      .gte("created_at", fromIso)
      .lte("created_at", toDate.toISOString())
    setCreditPayments((payments as CreditPayment[]) || [])

    const { data: exchangeRows, error: exchangeError } = await supabase
      .from("order_exchanges")
      .select("delta, settlement_status, settlement_method, created_at, settled_at")
      .eq("settlement_status", "settled")
    const inRange = exchangeError
      ? []
      : ((exchangeRows as ExchangeRow[]) || []).filter((row) => {
          const when = row.settled_at || row.created_at
          return when >= fromIso && when <= toDate.toISOString()
        })
    setExchanges(inRange)
  }

  useEffect(() => {
    load()
  }, [])

  const paidOrders = useMemo(
    () => orders.filter((o) => o.payment_status === "paid" && o.status !== "cancelled"),
    [orders]
  )

  const netSales = paidOrders.reduce((s, o) => s + Number(o.total_amount), 0)
  const avgTicket = paidOrders.length ? netSales / paidOrders.length : 0

  const bySaleMethod = useMemo(() => {
    const map = new Map<string, number>()
    for (const order of paidOrders) splitOrderSale(order, map)
    return sortedMoneyRows(map)
  }, [paidOrders])

  const exchangeNet = useMemo(
    () => exchanges.reduce((sum, row) => sum + Number(row.delta), 0),
    [exchanges]
  )

  const byCollection = useMemo(() => {
    const map = new Map<string, number>()
    for (const order of collectedOrders) splitOrderCollection(order, map)
    for (const payment of creditPayments) addCreditCollection(map, payment.payment_method, Number(payment.amount))
    for (const row of exchanges) {
      const amount = roundMoney(Number(row.delta))
      if (amount <= 0) continue
      addCollectionAmount(map, row.settlement_method, amount)
    }
    return sortedMoneyRows(map)
  }, [collectedOrders, creditPayments, exchanges])

  const topProducts = useMemo(() => {
    const paidIds = new Set(paidOrders.map((o) => o.id))
    const map = new Map<string, { qty: number; total: number }>()
    for (const item of items) {
      if (!paidIds.has(item.order_id)) continue
      const qty = item.source_exchange_id
        ? item.quantity
        : remainingQuantity(item.quantity, item.quantity_exchanged)
      if (qty < 1) continue
      const cur = map.get(item.product_name) || { qty: 0, total: 0 }
      cur.qty += qty
      cur.total += roundMoney(Number(item.product_price) * qty)
      map.set(item.product_name, cur)
    }
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10)
  }, [items, paidOrders])

  const exportCsv = () => {
    const header = [
      "id",
      "fecha",
      "cliente",
      "total",
      "gift_card",
      "estado_cobro",
      "metodo_pedido",
      "cobrado_con",
      "status",
    ]
    const lines = [
      header.join(","),
      ...orders.map((o) =>
        [
          o.id,
          o.created_at,
          `"${(o.customer_name || "").replaceAll('"', '""')}"`,
          o.total_amount,
          o.gift_card_amount || 0,
          paymentStatusLabel(o.payment_status),
          orderPaymentLabel(o.payment_method, o.gift_card_amount),
          o.settlement_method ? paymentMethodLabel(o.settlement_method) : "",
          o.status,
        ].join(",")
      ),
    ]
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `atto-pedidos-${from}_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="OPS // REPORTES"
        title="Reportes"
        description="Ventas netas = pedidos pagados, sin cancelados. Los cambios de prenda entran aparte. La gift card se parte del resto."
        action={
          <button type="button" onClick={exportCsv} className="border border-black px-3 py-2 font-label-caps">
            Export CSV
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-end">
        <div className="w-full sm:w-auto">
          <label className="font-technical-micro text-outline uppercase block mb-1">Desde</label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-none w-full" />
        </div>
        <div className="w-full sm:w-auto">
          <label className="font-technical-micro text-outline uppercase block mb-1">Hasta</label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-none w-full" />
        </div>
        <button type="button" onClick={load} className="bg-black text-white px-4 py-2 font-label-caps w-full sm:w-auto">
          Actualizar
        </button>
      </div>

      <AdminKpiStrip
        className="md:grid-cols-5"
        items={[
          { label: "Ventas netas", value: `$ ${netSales.toLocaleString("es-AR")}` },
          { label: "Pedidos pagos", value: String(paidOrders.length) },
          { label: "Ticket prom.", value: `$ ${Math.round(avgTicket).toLocaleString("es-AR")}` },
          { label: "Pedidos periodo", value: String(orders.length) },
          {
            label: "Ajustes por cambios",
            value: `$ ${exchangeNet.toLocaleString("es-AR")}`,
          },
        ]}
      />

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div>
            <p className="font-technical-micro text-outline uppercase mb-2">Ventas por método del pedido</p>
            <AdminDataTable compact>
              <AdminTableHead>
                <AdminTh>Método</AdminTh>
                <AdminTh>Total</AdminTh>
              </AdminTableHead>
              <tbody>
                {bySaleMethod.map((row) => (
                  <tr key={row.method}>
                    <AdminTd>{row.label}</AdminTd>
                    <AdminTd>$ {row.amount.toLocaleString("es-AR")}</AdminTd>
                  </tr>
                ))}
              </tbody>
            </AdminDataTable>
          </div>
          <div>
            <p className="font-technical-micro text-outline uppercase mb-2">Cobros por instrumento</p>
            <AdminDataTable compact>
              <AdminTableHead>
                <AdminTh>Instrumento</AdminTh>
                <AdminTh>Entró</AdminTh>
              </AdminTableHead>
              <tbody>
                {byCollection.map((row) => (
                  <tr key={row.method}>
                    <AdminTd>{row.label}</AdminTd>
                    <AdminTd>$ {row.amount.toLocaleString("es-AR")}</AdminTd>
                  </tr>
                ))}
              </tbody>
            </AdminDataTable>
          </div>
        </div>
        <div>
          <p className="font-technical-micro text-outline uppercase mb-2">Top productos</p>
          <AdminDataTable compact>
            <AdminTableHead>
              <AdminTh>Producto</AdminTh>
              <AdminTh>Qty</AdminTh>
              <AdminTh>Total</AdminTh>
            </AdminTableHead>
            <tbody>
              {topProducts.map((p) => (
                <tr key={p.name}>
                  <AdminTd className="normal-case max-w-[140px] sm:max-w-[180px] truncate">{p.name}</AdminTd>
                  <AdminTd>{p.qty}</AdminTd>
                  <AdminTd>$ {p.total.toLocaleString("es-AR")}</AdminTd>
                </tr>
              ))}
            </tbody>
          </AdminDataTable>
        </div>
      </div>
    </div>
  )
}
