import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { CheckCircle } from "lucide-react"
import { TransferPaymentWizard } from "@/components/transfer-payment-wizard"
import { transferCustomerNote } from "@/lib/bank-details"
import { WHATSAPP_URL } from "@/lib/brand"
import { getSiteSettings } from "@/lib/site-settings"

const PAYMENT_COPY: Record<string, string> = {
  paid: "El pago quedó registrado.",
  on_account: "El pedido quedó cargado en cuenta corriente.",
  awaiting_transfer: "Transferí con los datos de abajo. El pedido queda reservado hasta que acreditemos el pago.",
  unpaid: "El pago todavía está pendiente. Te avisamos por email cuando se acredite.",
}

export default async function PedidoConfirmadoPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string; t?: string }>
}) {
  const { orderId, t: token } = await searchParams

  const admin = await createClient({ role: "service_role" })
  let order: {
    id: string
    total_amount: number
    customer_email: string
    payment_status: string
    gift_card_amount?: number | null
  } | null = null

  if (orderId && token) {
    const { data } = await admin
      .from("orders")
      .select("id, total_amount, customer_email, payment_status, gift_card_amount")
      .eq("id", orderId)
      .eq("view_token", token)
      .maybeSingle()
    order = data
  }

  if (!order && orderId) {
    const session = await createClient()
    const {
      data: { user },
    } = await session.auth.getUser()
    if (user) {
      const { data } = await admin
        .from("orders")
        .select("id, total_amount, customer_email, payment_status, gift_card_amount")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle()
      order = data
    }
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center px-atto">
        <div className="text-center border border-surface-container-high bg-surface-container-lowest p-10 space-y-4">
          <p className="font-technical-data text-atto-secondary uppercase">
            No se encontró información del pedido
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/pedido/consultar" className="inline-flex bg-black text-white font-label-caps px-6 py-3">
              PEDIR EL ENLACE
            </Link>
            <Link href="/tienda" className="inline-flex border border-black font-label-caps px-6 py-3">
              VOLVER A LA TIENDA
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const paymentCopy = PAYMENT_COPY[order.payment_status] || "Recibimos tu pedido."
  const payable = Math.max(0, Number(order.total_amount) - Number(order.gift_card_amount || 0))
  const showTransfer = order.payment_status === "awaiting_transfer" && payable > 0
  const settings = showTransfer ? await getSiteSettings(admin) : null

  return (
    <div className="min-h-screen flex items-center justify-center px-atto py-16">
      <div className={`w-full text-center space-y-6 border border-surface-container-high bg-surface-container-lowest p-6 sm:p-8 ${showTransfer ? "max-w-lg" : "max-w-md"}`}>
        <div className="flex justify-center">
          <CheckCircle className="h-16 w-16 text-black" />
        </div>
        <p className="font-technical-micro text-atto-secondary">DISPATCH // CONFIRMED</p>
        <h1 className="font-headline-md uppercase">Pedido confirmado</h1>
        <div className="border border-surface-container-high p-5 text-left space-y-3">
          <p className="font-technical-micro text-atto-secondary normal-case">{paymentCopy}</p>
          <div className="space-y-2 font-technical-data">
            <div className="flex justify-between uppercase">
              <span className="text-atto-secondary">Pedido</span>
              <span className="font-bold">#{order.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="flex justify-between uppercase">
              <span className="text-atto-secondary">{showTransfer ? "A transferir" : "Total"}</span>
              <span className="font-bold">
                $ {(showTransfer ? payable : Number(order.total_amount)).toLocaleString("es-AR")} ARS
              </span>
            </div>
            <div className="flex justify-between uppercase">
              <span className="text-atto-secondary">Email</span>
              <span className="normal-case">{order.customer_email}</span>
            </div>
          </div>
        </div>
        {showTransfer && settings && (
          <div className="text-left">
            <TransferPaymentWizard
              amount={payable}
              orderId={order.id}
              bank={settings.bank_details}
              note={transferCustomerNote(settings.transfer_instructions)}
            />
          </div>
        )}
        <p className="font-technical-micro text-atto-secondary normal-case">
          Guardá esta página. Si la perdés, pedí el enlace de nuevo con tu email.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {!showTransfer && (
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center bg-black text-white font-label-caps px-6 py-3 hover:bg-neutral-800"
            >
              COORDINAR POR WHATSAPP
            </a>
          )}
          <Link
            href="/pedido/consultar"
            className="inline-flex items-center justify-center border border-black font-label-caps px-6 py-3 hover:bg-surface-container-low"
          >
            PEDIR EL ENLACE
          </Link>
        </div>
      </div>
    </div>
  )
}
