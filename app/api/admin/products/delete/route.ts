import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { getSupabaseErrorMessage } from "@/lib/supabase-errors"

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (!auth.user) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json().catch(() => ({}))
  const ids = Array.isArray(body?.ids)
    ? body.ids.map((id: unknown) => String(id || "").trim()).filter(Boolean)
    : body?.id
      ? [String(body.id).trim()]
      : []

  if (ids.length === 0) {
    return NextResponse.json({ error: "Falta el producto a eliminar" }, { status: 400 })
  }

  const supabase = await createClient({ role: "service_role" })
  const { error } = await supabase.from("products").delete().in("id", ids)

  if (error) {
    return NextResponse.json(
      { error: getSupabaseErrorMessage(error, "No se pudo eliminar el producto") },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true, deleted: ids.length })
}
