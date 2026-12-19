import assert from "node:assert/strict"
import { test } from "node:test"
import {
  applyHeroMobileMap,
  editableHeroSlides,
  heroSlideSources,
  heroStoragePath,
  heroVideoContentType,
  isSeedHeroUrl,
  nextHeroSlotIndex,
  parseHeroMobileMap,
  publishedHeroSlides,
} from "./hero-images.ts"

test("las semillas del collage y del banner no se publican", () => {
  assert.equal(isSeedHeroUrl("/collage1.jpeg"), true)
  assert.equal(isSeedHeroUrl("/hero-atto-desktop.png?v=1"), true)
  assert.equal(isSeedHeroUrl("/mock/gear-01.jpg"), true)
  assert.equal(isSeedHeroUrl("https://cdn.example.com/hero/foto.jpg"), false)

  const slides = publishedHeroSlides([
    { slot_index: 1, image_url: "/collage1.jpeg", alt_text: null, visible_on_mobile: true, display_order: 1 },
    { slot_index: 2, image_url: "/hero-atto-mobile.png", alt_text: null, visible_on_mobile: true, display_order: 2 },
    {
      slot_index: 7,
      image_url: "https://cdn.example.com/storage/v1/object/public/product-images/hero/a.jpg",
      alt_text: "Correr",
      visible_on_mobile: true,
      display_order: 3,
    },
  ])

  assert.equal(slides.length, 1)
  assert.equal(slides[0].alt_text, "Correr")
  assert.equal(slides[0].media_type, "image")
  assert.equal(slides[0].mobile_image_url, null)
})

test("la foto vertical del celular se conserva y cae a la horizontal si falta", () => {
  const slides = publishedHeroSlides([
    {
      slot_index: 1,
      image_url: "https://cdn.example.com/desk.jpg",
      mobile_image_url: "https://cdn.example.com/phone.jpg",
      display_order: 1,
      media_type: "image",
    },
  ])
  assert.equal(slides[0].mobile_image_url, "https://cdn.example.com/phone.jpg")
  assert.deepEqual(heroSlideSources(slides[0]), {
    desktop: "https://cdn.example.com/desk.jpg",
    mobile: "https://cdn.example.com/phone.jpg",
  })
  assert.equal(
    heroSlideSources({ image_url: "https://cdn.example.com/desk.jpg", mobile_image_url: null }).mobile,
    "https://cdn.example.com/desk.jpg"
  )
})

test("el mapa de verticales se aplica por id o por slot", () => {
  const map = parseHeroMobileMap('{"slide-1":"https://cdn.example.com/m1.jpg","4":"https://cdn.example.com/m4.jpg"}')
  const slides = applyHeroMobileMap(
    [
      {
        id: "slide-1",
        slot_index: 1,
        image_url: "https://cdn.example.com/d1.jpg",
        mobile_image_url: null,
        alt_text: null,
        visible_on_mobile: true,
        display_order: 1,
        media_type: "image",
      },
      {
        slot_index: 4,
        image_url: "https://cdn.example.com/d4.jpg",
        mobile_image_url: null,
        alt_text: null,
        visible_on_mobile: true,
        display_order: 2,
        media_type: "image",
      },
    ],
    map
  )
  assert.equal(slides[0].mobile_image_url, "https://cdn.example.com/m1.jpg")
  assert.equal(slides[1].mobile_image_url, "https://cdn.example.com/m4.jpg")
})

test("ordena, deja un solo video y corta en 8", () => {
  const rows = [
    { slot_index: 2, image_url: "https://cdn.example.com/b.jpg", display_order: 2, media_type: "image" },
    { slot_index: 9, image_url: "https://cdn.example.com/video.mp4", display_order: 1, media_type: "video" },
    { slot_index: 10, image_url: "https://cdn.example.com/otro.mp4", display_order: 3, media_type: "video" },
    ...Array.from({ length: 8 }, (_, index) => ({
      slot_index: 20 + index,
      image_url: `https://cdn.example.com/${index}.jpg`,
      display_order: 10 + index,
      media_type: "image",
    })),
  ]

  const slides = publishedHeroSlides(rows)
  assert.equal(slides.length, 8)
  assert.equal(slides[0].image_url, "https://cdn.example.com/video.mp4")
  assert.equal(slides.filter((slide) => slide.media_type === "video").length, 1)
  assert.equal(slides.some((slide) => slide.image_url.endsWith("otro.mp4")), false)
})

test("el admin conserva videos de más para poder borrarlos", () => {
  const slides = editableHeroSlides([
    { slot_index: 1, image_url: "https://cdn.example.com/a.mp4", display_order: 1, media_type: "video" },
    { slot_index: 2, image_url: "https://cdn.example.com/b.mp4", display_order: 2, media_type: "video" },
    { slot_index: 3, image_url: "/collage2.jpeg", display_order: 3 },
  ])
  assert.equal(slides.length, 2)
})

test("el siguiente slot no choca con la lista vacía ni con huecos", () => {
  assert.equal(nextHeroSlotIndex([]), 1)
  assert.equal(nextHeroSlotIndex([1, 6, 4]), 7)
})

test("acepta mp4 y webm, y solo borra archivos del hero", () => {
  assert.equal(heroVideoContentType("clip.MP4", ""), "video/mp4")
  assert.equal(heroVideoContentType("clip.mov", "video/quicktime"), null)
  assert.equal(heroVideoContentType("clip.webm", "video/webm"), "video/webm")
  assert.equal(
    heroStoragePath("https://proyecto.supabase.co/storage/v1/object/public/product-images/hero/clip.mp4"),
    "hero/clip.mp4"
  )
  assert.equal(
    heroStoragePath("https://proyecto.supabase.co/storage/v1/object/public/product-images/products/foto.jpg"),
    null
  )
  assert.equal(heroStoragePath("https://proyecto.supabase.co/storage/v1/object/public/product-images/hero/../products/foto.jpg"), null)
})
