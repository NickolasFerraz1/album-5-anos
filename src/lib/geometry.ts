import type { AlbumElement, PhotoElement, PhotoProps, Shape } from './types'

/** Página = 1 de largura x PAGE_H de altura (proporção 3:4). */
export const PAGE_H = 4 / 3
export const PAGE_MARGIN = 0.025
export const MAX_PHOTOS = 4

export interface Box {
  x: number
  y: number
  w: number
  h: number
  rotation: number
}

type Vec = [number, number]

function corners(b: Box): Vec[] {
  const r = (b.rotation * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  const hw = b.w / 2
  const hh = b.h / 2
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([px, py]) => [b.x + px * c - py * s, b.y + px * s + py * c] as Vec)
}

function axes(b: Box): Vec[] {
  const r = (b.rotation * Math.PI) / 180
  return [
    [Math.cos(r), Math.sin(r)],
    [-Math.sin(r), Math.cos(r)],
  ]
}

/** Separating Axis Theorem entre dois retângulos rotacionados. */
export function overlaps(a: Box, b: Box, gap = 0.004): boolean {
  const shrink = (k: Box): Box => ({ ...k, w: Math.max(0, k.w - gap), h: Math.max(0, k.h - gap) })
  const ca = corners(shrink(a))
  const cb = corners(shrink(b))
  for (const ax of [...axes(a), ...axes(b)]) {
    const pa = ca.map(([x, y]) => x * ax[0] + y * ax[1])
    const pb = cb.map(([x, y]) => x * ax[0] + y * ax[1])
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false
  }
  return true
}

export function aabb(b: Box) {
  const cs = corners(b)
  const xs = cs.map((c) => c[0])
  const ys = cs.map((c) => c[1])
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

export function insidePage(b: Box, m = PAGE_MARGIN): boolean {
  const a = aabb(b)
  return a.minX >= m - 1e-6 && a.minY >= m - 1e-6 && a.maxX <= 1 - m + 1e-6 && a.maxY <= PAGE_H - m + 1e-6
}

export function isValidPlacement(b: Box, others: Box[]): boolean {
  return b.w > 0.05 && b.h > 0.03 && insidePage(b) && !others.some((o) => overlaps(b, o))
}

// ---------- Geometria da foto ----------

export function captionStrip(w: number, props: Pick<PhotoProps, 'shape' | 'caption' | 'date'>): number {
  const hasText = !!props.caption || !!props.date
  if (props.shape === 'polaroid') return hasText ? 0.26 * w : 0.18 * w
  return hasText ? 0.24 * w : 0
}

export function imageAspect(props: Pick<PhotoProps, 'shape' | 'aspect'>): number {
  if (props.shape === 'rect' || props.shape === 'rounded') return props.aspect
  return 1
}

export function framePad(w: number, shape: Shape): number {
  return shape === 'polaroid' ? 0.06 * w : 0
}

/** Altura total do cartão da foto (imagem + moldura + faixa de legenda) para uma largura. */
export function photoHeight(w: number, props: PhotoProps): number {
  const pad = framePad(w, props.shape)
  const imgW = w - 2 * pad
  return pad + imgW / imageAspect(props) + captionStrip(w, props)
}

export function withPhotoSize(el: PhotoElement, w: number): PhotoElement {
  return { ...el, w, h: photoHeight(w, el.props) }
}

// ---------- Assistente de simetria (snap) ----------

export interface Guide {
  axis: 'x' | 'y'
  value: number
}

const SNAP = 0.018

export function snapMove(b: Box, others: Box[]): { box: Box; guides: Guide[] } {
  const guides: Guide[] = []
  const a = aabb(b)
  const halfW = (a.maxX - a.minX) / 2
  const halfH = (a.maxY - a.minY) / 2

  const xTargets: { pos: number; guide: number }[] = [
    { pos: 0.5, guide: 0.5 },
    { pos: PAGE_MARGIN + halfW, guide: PAGE_MARGIN },
    { pos: 1 - PAGE_MARGIN - halfW, guide: 1 - PAGE_MARGIN },
  ]
  const yTargets: { pos: number; guide: number }[] = [
    { pos: PAGE_H / 2, guide: PAGE_H / 2 },
    { pos: PAGE_MARGIN + halfH, guide: PAGE_MARGIN },
    { pos: PAGE_H - PAGE_MARGIN - halfH, guide: PAGE_H - PAGE_MARGIN },
  ]
  for (const o of others) {
    const oa = aabb(o)
    xTargets.push(
      { pos: o.x, guide: o.x },
      { pos: 1 - o.x, guide: 1 - o.x }, // espelho horizontal
      { pos: oa.minX + halfW, guide: oa.minX },
      { pos: oa.maxX - halfW, guide: oa.maxX },
    )
    yTargets.push(
      { pos: o.y, guide: o.y },
      { pos: PAGE_H - o.y, guide: PAGE_H - o.y }, // espelho vertical
      { pos: oa.minY + halfH, guide: oa.minY },
      { pos: oa.maxY - halfH, guide: oa.maxY },
    )
  }
  let { x, y } = b
  let best = SNAP
  for (const t of xTargets) {
    const d = Math.abs(t.pos - b.x)
    if (d < best) {
      best = d
      x = t.pos
      guides[0] = { axis: 'x', value: t.guide }
    }
  }
  best = SNAP
  for (const t of yTargets) {
    const d = Math.abs(t.pos - b.y)
    if (d < best) {
      best = d
      y = t.pos
      guides[1] = { axis: 'y', value: t.guide }
    }
  }
  return { box: { ...b, x, y }, guides: guides.filter(Boolean) }
}

export function snapRotation(deg: number, others: Box[]): number {
  const norm = ((((deg + 180) % 360) + 360) % 360) - 180
  const targets = [0, 90, -90, 180, -180, 45, -45, 135, -135]
  for (const o of others) targets.push(o.rotation, -o.rotation)
  let best = 2.5
  let out = norm
  for (const t of targets) {
    const d = Math.abs(t - norm)
    if (d < best) {
      best = d
      out = t
    }
  }
  return Math.round(out * 10) / 10
}

export function snapWidth(w: number, others: { kind: string; w: number }[], kind: string): number {
  for (const o of others) if (o.kind === kind && Math.abs(o.w - w) < 0.012) return o.w
  return w
}

/**
 * Quem pode encostar em quem: adesivo pode ficar por cima da foto (como num scrapbook),
 * mas nunca cobre texto nem outro adesivo. Foto e texto continuam sem se sobrepor.
 */
export function blocks(a: string, b: string): boolean {
  return !((a === 'sticker' && b === 'photo') || (a === 'photo' && b === 'sticker'))
}

export function obstaclesFor(kind: string, others: AlbumElement[]): Box[] {
  return others.filter((o) => blocks(kind, o.kind)).map(toBox)
}

export function toBox(e: AlbumElement): Box {
  return { x: e.x, y: e.y, w: e.w, h: e.h, rotation: e.rotation }
}
