import type { SupabaseClient } from "@supabase/supabase-js"
import { roundMoney, type SettlementMethod } from "@/lib/payments"

type AdminClient = SupabaseClient

/** Baja el saldo de la cuenta y deja el instrumento con el que Juli cobró. */
export async function recordAccountPayment(
  supabase: AdminClient,
  input: {
    customerAccountId: string
    amount: number
    paymentMethod: SettlementMethod
    notes?: string | null
    orderId?: string | null
    createdBy?: string | null
  }
) {
  const amount = roundMoney(input.amount)
  if (amount <= 0) return { ok: true as const, balance: null }

  const { data: credit, error: fetchError } = await supabase
    .from("credit_accounts")
    .select("id, balance")
    .eq("customer_account_id", input.customerAccountId)
    .maybeSingle()

  if (fetchError) return { ok: false as const, error: fetchError.message }
  if (!credit) return { ok: false as const, error: "Cuenta corriente no encontrada" }

  const newBalance = Math.max(0, roundMoney(Number(credit.balance) - amount))
  const { error: insertError } = await supabase.from("credit_movements").insert({
    credit_account_id: credit.id,
    type: "payment",
    amount,
    order_id: input.orderId || null,
    notes: input.notes || "Pago a cuenta",
    payment_method: input.paymentMethod,
    created_by: input.createdBy || null,
  })
  if (insertError) return { ok: false as const, error: insertError.message }

  const { error: updateError } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance, updated_at: new Date().toISOString() })
    .eq("id", credit.id)
  if (updateError) return { ok: false as const, error: updateError.message }

  return { ok: true as const, balance: newBalance }
}

/** Revierte el cobro de un pedido que se había descontado de la cuenta corriente. */
export async function reverseAccountOrderPayment(supabase: AdminClient, orderId: string) {
  const { data: movements, error } = await supabase
    .from("credit_movements")
    .select("id, amount, credit_account_id")
    .eq("order_id", orderId)
    .eq("type", "payment")

  if (error) return { ok: false as const, error: error.message }

  for (const movement of movements || []) {
    const { data: credit } = await supabase
      .from("credit_accounts")
      .select("id, balance")
      .eq("id", movement.credit_account_id)
      .maybeSingle()
    if (credit) {
      const restored = roundMoney(Number(credit.balance) + Number(movement.amount))
      await supabase
        .from("credit_accounts")
        .update({ balance: restored, updated_at: new Date().toISOString() })
        .eq("id", credit.id)
    }
    await supabase.from("credit_movements").delete().eq("id", movement.id)
  }

  return { ok: true as const }
}

/** Suma saldo a cobrar por un cambio de prenda. */
export async function recordAccountCharge(
  supabase: AdminClient,
  input: {
    customerAccountId: string
    amount: number
    notes?: string | null
    orderId?: string | null
    createdBy?: string | null
  }
) {
  const amount = roundMoney(input.amount)
  if (amount <= 0) return { ok: true as const, balance: null }

  const { data: credit, error: fetchError } = await supabase
    .from("credit_accounts")
    .select("id, balance, enabled")
    .eq("customer_account_id", input.customerAccountId)
    .maybeSingle()

  if (fetchError) return { ok: false as const, error: fetchError.message }
  if (!credit) return { ok: false as const, error: "Cuenta corriente no encontrada" }
  if (!credit.enabled) return { ok: false as const, error: "Cuenta corriente no habilitada" }

  const newBalance = roundMoney(Number(credit.balance) + amount)
  const { error: insertError } = await supabase.from("credit_movements").insert({
    credit_account_id: credit.id,
    type: "charge",
    amount,
    order_id: input.orderId || null,
    notes: input.notes || "Cargo por cambio de prenda",
    created_by: input.createdBy || null,
  })
  if (insertError) return { ok: false as const, error: insertError.message }

  const { error: updateError } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance, updated_at: new Date().toISOString() })
    .eq("id", credit.id)
  if (updateError) return { ok: false as const, error: updateError.message }

  return { ok: true as const, balance: newBalance }
}

/** Baja el saldo (puede quedar a favor) por un cambio más barato. */
export async function recordAccountAdjustment(
  supabase: AdminClient,
  input: {
    customerAccountId: string
    amount: number
    notes?: string | null
    orderId?: string | null
    createdBy?: string | null
  }
) {
  const amount = roundMoney(input.amount)
  if (amount <= 0) return { ok: true as const, balance: null }

  const { data: credit, error: fetchError } = await supabase
    .from("credit_accounts")
    .select("id, balance")
    .eq("customer_account_id", input.customerAccountId)
    .maybeSingle()

  if (fetchError) return { ok: false as const, error: fetchError.message }
  if (!credit) return { ok: false as const, error: "Cuenta corriente no encontrada" }

  const newBalance = roundMoney(Number(credit.balance) - amount)
  const { error: insertError } = await supabase.from("credit_movements").insert({
    credit_account_id: credit.id,
    type: "adjustment",
    amount,
    order_id: input.orderId || null,
    notes: input.notes || "Ajuste por cambio de prenda",
    created_by: input.createdBy || null,
  })
  if (insertError) return { ok: false as const, error: insertError.message }

  const { error: updateError } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance, updated_at: new Date().toISOString() })
    .eq("id", credit.id)
  if (updateError) return { ok: false as const, error: updateError.message }

  return { ok: true as const, balance: newBalance }
}
