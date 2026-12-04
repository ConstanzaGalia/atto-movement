import { WHATSAPP_NUMBER } from "@/lib/brand"

export type BankDetails = {
  holder: string
  bank: string
  alias: string
  cbu: string
  cuit: string
}

export const EMPTY_BANK_DETAILS: BankDetails = {
  holder: "",
  bank: "",
  alias: "",
  cbu: "",
  cuit: "",
}

const LEGACY_TRANSFER_NOTE =
  "Te enviamos los datos de transferencia por WhatsApp al confirmar el pedido."

export function parseBankDetails(raw: string | null | undefined): BankDetails {
  if (!raw) return { ...EMPTY_BANK_DETAILS }
  try {
    const parsed = JSON.parse(raw) as Partial<BankDetails>
    return normalizeBankDetails(parsed)
  } catch {
    return { ...EMPTY_BANK_DETAILS }
  }
}

export function normalizeBankDetails(input: Partial<BankDetails> | null | undefined): BankDetails {
  const text = (value: unknown, max: number) => String(value || "").trim().slice(0, max)
  return {
    holder: text(input?.holder, 80),
    bank: text(input?.bank, 60),
    alias: text(input?.alias, 40),
    cbu: text(input?.cbu, 32).replace(/\s+/g, ""),
    cuit: text(input?.cuit, 16).replace(/\s+/g, ""),
  }
}

export function serializeBankDetails(input: Partial<BankDetails>): string {
  return JSON.stringify(normalizeBankDetails(input))
}

export function hasBankDetails(bank: BankDetails): boolean {
  return Boolean(bank.alias || bank.cbu)
}

/** La frase vieja prometía mandar los datos por WhatsApp. Si sigue igual, no se muestra. */
export function transferCustomerNote(value: string | null | undefined): string {
  const note = String(value || "").trim()
  if (!note || note === LEGACY_TRANSFER_NOTE) return ""
  return note.slice(0, 400)
}

export function formatCbu(cbu: string): string {
  const digits = cbu.replace(/\s+/g, "")
  return digits.replace(/(.{4})/g, "$1 ").trim()
}

export function shortOrderRef(orderId: string): string {
  return orderId.slice(0, 8).toUpperCase()
}

export function formatArs(amount: number): string {
  return `$ ${Number(amount || 0).toLocaleString("es-AR")}`
}

export function transferReceiptMessage(input: { orderId: string; amount: number }): string {
  return `Hola Atto, te envío el comprobante de la transferencia del pedido #${shortOrderRef(input.orderId)} por ${formatArs(input.amount)}.`
}

export function transferDetailsRequestMessage(orderId: string): string {
  return `Hola Atto, necesito los datos para transferir el pedido #${shortOrderRef(orderId)}.`
}

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}
