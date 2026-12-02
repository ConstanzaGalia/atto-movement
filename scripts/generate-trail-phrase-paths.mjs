import fs from "node:fs"
import opentype from "opentype.js"

const fontPath = process.env.TRAIL_FONT_PATH || "/tmp/Montserrat-Bold.ttf"
const font = opentype.parse(fs.readFileSync(fontPath))

/** Misma frase y jerarquía que el bloque home (Montserrat Bold, no ExtraBold). */
const LAYOUT = [
  { text: "Y vos,", fontSize: 40, x: 6, y: 48, tracking: -0.02 },
  { text: "¿elegís salir...?", fontSize: 48, x: 6, y: 132, tracking: -0.018 },
]

function lineToGlyphs({ text, fontSize, x, y, tracking }) {
  const letters = []
  let penX = x
  const trackPx = tracking * fontSize

  for (const ch of [...text]) {
    const glyph = font.charToGlyph(ch)
    const path = glyph.getPath(penX, y, fontSize)
    const d = path.toPathData(2)
    const bb = path.getBoundingBox()
    const x1 = bb.x1
    const x2 = bb.x2
    letters.push({ ch, d, x1, x2 })
    const advance = (glyph.advanceWidth * fontSize) / font.unitsPerEm + trackPx
    penX += advance
  }

  return { text, width: Math.round((penX - x) * 100) / 100, letters }
}

const lines = LAYOUT.map(lineToGlyphs)
const out = `export type TrailGlyph = {
  ch: string
  d: string
  x1: number
  x2: number
}

export type TrailLine = {
  text: string
  width: number
  letters: TrailGlyph[]
}

export const TRAIL_PHRASE_LINES: TrailLine[] = ${JSON.stringify(lines, null, 2)}
`

fs.writeFileSync(new URL("../lib/trail-phrase-paths.ts", import.meta.url), out)
console.log("Wrote lib/trail-phrase-paths.ts", lines.map((l) => `${l.text} (${l.letters.length} glyphs)`).join(" | "))