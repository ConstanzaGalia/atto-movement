import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { fetchActivePromotions } from "@/lib/promotions"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  const useServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabase = await createClient({
    role: useServiceRole ? "service_role" : "anon",
  })

  try {
    const promos = await fetchActivePromotions(supabase)
    return NextResponse.json(promos)
  } catch (error) {
    console.error("[promotions/active] Supabase error:", error)
    return NextResponse.json(
      { siteWide: null, siteWideUnits: [], byProduct: {}, bundles: [] },
      { status: 500 }
    )
  }
}
