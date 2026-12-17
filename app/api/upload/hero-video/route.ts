import { randomUUID } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { requireAdmin } from "@/lib/auth/admin"
import { HERO_VIDEO_MAX_BYTES, heroStoragePath, heroVideoContentType } from "@/lib/hero-images"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const { response } = await requireAdmin()
    if (response) return response

    const body = await request.json()
    const supabase = await createClient({ role: "service_role" })

    if (body?.action === "delete") {
      const path = typeof body.url === "string" ? heroStoragePath(body.url) : null
      if (!path) {
        return NextResponse.json({ error: "No se puede borrar ese archivo" }, { status: 400 })
      }
      const { error } = await supabase.storage.from("product-images").remove([path])
      if (error) {
        return NextResponse.json({ error: "No se pudo borrar el archivo" }, { status: 500 })
      }
      return NextResponse.json({ ok: true })
    }

    const fileName = typeof body?.fileName === "string" ? body.fileName : ""
    const mime = typeof body?.contentType === "string" ? body.contentType : ""
    const contentType = heroVideoContentType(fileName, mime)
    const size = body?.size

    if (!contentType) {
      return NextResponse.json({ error: "El video tiene que ser MP4 o WebM." }, { status: 400 })
    }
    if (typeof size !== "number" || size <= 0 || size > HERO_VIDEO_MAX_BYTES) {
      return NextResponse.json({ error: "El video supera el máximo de 40 MB." }, { status: 400 })
    }

    const extension = contentType === "video/webm" ? "webm" : "mp4"
    const path = `hero/${randomUUID()}.${extension}`
    const { data, error } = await supabase.storage.from("product-images").createSignedUploadUrl(path)

    if (error || !data) {
      return NextResponse.json({ error: "No se pudo preparar la subida del video." }, { status: 500 })
    }

    const { data: pub } = supabase.storage.from("product-images").getPublicUrl(data.path)

    return NextResponse.json({
      path: data.path,
      token: data.token,
      publicUrl: pub.publicUrl,
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "No se pudo preparar la subida del video." }, { status: 500 })
  }
}
