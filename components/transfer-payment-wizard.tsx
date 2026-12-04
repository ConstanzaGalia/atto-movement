"use client"

import { useState } from "react"
import { MessageCircle } from "lucide-react"
import {
  formatArs,
  formatCbu,
  hasBankDetails,
  shortOrderRef,
  transferDetailsRequestMessage,
  transferReceiptMessage,
  whatsappUrl,
  type BankDetails,
} from "@/lib/bank-details"

type TransferPaymentWizardProps = {
  amount: number
  bank: BankDetails
  note?: string
  orderId?: string
}

function StepIndex({ n }: { n: string }) {
  return <span className="font-mono text-xl font-bold leading-none">{n}</span>
}

export function TransferPaymentWizard({ amount, bank, note, orderId }: TransferPaymentWizardProps) {
  const [copied, setCopied] = useState<string | null>(null)
  const ready = hasBankDetails(bank)
  const ref = orderId ? shortOrderRef(orderId) : null

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600)
    } catch {
      setCopied(null)
    }
  }

  const copyAll = () => {
    const lines = [
      bank.holder ? `Titular: ${bank.holder}` : "",
      bank.bank ? `Banco: ${bank.bank}` : "",
      bank.alias ? `Alias: ${bank.alias}` : "",
      bank.cbu ? `CBU/CVU: ${bank.cbu}` : "",
      bank.cuit ? `CUIT/CUIL: ${bank.cuit}` : "",
      `Importe: ${formatArs(amount)}`,
      ref ? `Pedido: #${ref}` : "",
    ].filter(Boolean)
    void copy("all", lines.join("\n"))
  }

  const rows = [
    bank.holder ? { key: "holder", label: "Titular", display: bank.holder, value: bank.holder } : null,
    bank.bank ? { key: "bank", label: "Banco", display: bank.bank, value: bank.bank } : null,
    bank.alias ? { key: "alias", label: "Alias", display: bank.alias, value: bank.alias } : null,
    bank.cbu ? { key: "cbu", label: "CBU / CVU", display: formatCbu(bank.cbu), value: bank.cbu } : null,
    bank.cuit ? { key: "cuit", label: "CUIT / CUIL", display: bank.cuit, value: bank.cuit } : null,
  ].filter((row) => row !== null)

  return (
    <ol className="border border-surface-container-high bg-surface-container-lowest divide-y divide-surface-container-high">
      <li className="p-4 sm:p-5 space-y-2">
        <div className="flex items-center gap-3">
          <StepIndex n="01" />
          <p className="font-label-caps">Transferí este monto</p>
        </div>
        <p className="font-headline-md font-bold">{formatArs(amount)}</p>
        {ref && <p className="font-technical-micro text-atto-secondary">Pedido #{ref}</p>}
        <p className="font-technical-data text-atto-secondary normal-case">
          El pedido queda reservado hasta que acreditemos la transferencia.
        </p>
      </li>

      <li className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <StepIndex n="02" />
            <p className="font-label-caps">Datos para transferir</p>
          </div>
          {ready && (
            <button type="button" onClick={copyAll} className="font-technical-micro uppercase border-b border-black shrink-0">
              {copied === "all" ? "Copiado" : "Copiar todo"}
            </button>
          )}
        </div>
        {ready ? (
          <div>
            {rows.map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 border-b border-surface-container-high py-2">
                <div className="min-w-0">
                  <p className="font-technical-micro text-atto-secondary">{row.label}</p>
                  <p className="font-technical-data break-all">{row.display}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copy(row.key, row.value)}
                  className="font-technical-micro uppercase border-b border-black shrink-0"
                >
                  {copied === row.key ? "Copiado" : "Copiar"}
                </button>
              </div>
            ))}
            {note && <p className="font-technical-data text-atto-secondary normal-case pt-3">{note}</p>}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-technical-data text-atto-secondary normal-case">
              Todavía no están cargados los datos bancarios. Escribinos y te los pasamos.
            </p>
            {orderId && (
              <a
                href={whatsappUrl(transferDetailsRequestMessage(orderId))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex font-label-caps border-b border-black pb-0.5"
              >
                Pedir los datos por WhatsApp
              </a>
            )}
          </div>
        )}
      </li>

      <li className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-3">
          <StepIndex n="03" />
          <p className="font-label-caps">Enviá el comprobante</p>
        </div>
        {orderId ? (
          <>
            <p className="font-technical-data text-atto-secondary normal-case">
              Cuando hagas la transferencia, mandá el comprobante por WhatsApp con el número de pedido.
            </p>
            <a
              href={whatsappUrl(transferReceiptMessage({ orderId, amount }))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-black text-white font-label-caps px-5 py-3 hover:bg-neutral-800"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar comprobante por WhatsApp
            </a>
          </>
        ) : (
          <p className="font-technical-data text-atto-secondary normal-case">
            Al confirmar el pedido te pedimos que envíes el comprobante por WhatsApp.
          </p>
        )}
      </li>
    </ol>
  )
}
