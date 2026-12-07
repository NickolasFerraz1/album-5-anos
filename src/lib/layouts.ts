import { isValidPlacement, obstaclesFor, PAGE_H, photoHeight, toBox, type Box } from './geometry'
import type { AlbumElement, PhotoElement, PhotoProps } from './types'

/** Célula do molde: centro (x,y), tamanho máximo (cw x ch) e inclinação. A foto é encaixada na célula. */
interface Cell {
  x: number
  y: number
  cw: number
  ch: number
  r: number
}

/** Moldes por quantidade de fotos na página — estilo "colado", levemente torto e simétrico. */
export const TEMPLATES: Record<number, Cell[]> = {
  1: [{ x: 0.5, y: PAGE_H / 2, cw: 0.78, ch: 1.0, r: -2 }],
  2: [
    { x: 0.42, y: 0.35, cw: 0.66, ch: 0.56, r: -6 },
    { x: 0.58, y: 0.98, cw: 0.66, ch: 0.56, r: 5 },
  ],
  3: [
    { x: 0.31, y: 0.27, cw: 0.5, ch: 0.42, r: -6 },
    { x: 0.69, y: 0.66, cw: 0.5, ch: 0.42, r: 5 },
    { x: 0.31, y: 1.06, cw: 0.5, ch: 0.42, r: -4 },
  ],
  4: [
    { x: 0.27, y: 0.36, cw: 0.44, ch: 0.56, r: -5 },
    { x: 0.73, y: 0.36, cw: 0.44, ch: 0.56, r: 4 },
    { x: 0.27, y: 0.98, cw: 0.44, ch: 0.56, r: 4 },
    { x: 0.73, y: 0.98, cw: 0.44, ch: 0.56, r: -5 },
  ],
}

const SCALES = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.34]

function fitInCell(cell: Cell, scale: number, props: PhotoProps): Box {
  const k = photoHeight(1, props) // altura por unidade de largura
  const w = Math.min(cell.cw, cell.ch / k) * scale
  return { x: cell.x, y: cell.y, w, h: photoHeight(w, props), rotation: cell.r }
}

/** Distribui as fotos no molde da quantidade delas, desviando dos textos. */
export function arrangePhotos(elements: AlbumElement[]): Map<string, Box> | null {
  const photos = elements.filter((e): e is PhotoElement => e.kind === 'photo')
  const texts = elements.filter((e) => e.kind === 'text').map(toBox)
  const tpl = TEMPLATES[photos.length]
  if (!tpl) return null
  for (const scale of SCALES) {
    const placed: Box[] = []
    const out = new Map<string, Box>()
    let ok = true
    for (let i = 0; i < photos.length && ok; i++) {
      const b = fitInCell(tpl[i], scale, photos[i].props)
      if (!isValidPlacement(b, [...texts, ...placed])) ok = false
      placed.push(b)
      out.set(photos[i].id, b)
    }
    if (ok) return out
  }
  return null
}

/**
 * Sugere onde colar uma nova foto.
 * Se as fotos que já estão na página ainda estão na posição automática, redistribui todas
 * no molde novo (fica simétrico). Senão, procura um espaço livre sem mexer no que foi ajustado à mão.
 */
export function suggestPhoto(existing: AlbumElement[], newEl: PhotoElement): Map<string, Box> | null {
  const photos = existing.filter((e): e is PhotoElement => e.kind === 'photo')
  if (photos.every((p) => p.props.auto)) {
    const all = arrangePhotos([...existing, newEl])
    if (all) return all
  }
  const others = obstaclesFor('photo', existing)
  for (const scale of SCALES) {
    for (const n of [photos.length + 1, 4, 3, 2, 1]) {
      for (const cell of TEMPLATES[n] ?? []) {
        const b = fitInCell(cell, scale, newEl.props)
        if (isValidPlacement(b, others)) return new Map([[newEl.id, b]])
      }
    }
  }
  for (const scale of [0.5, 0.4, 0.32, 0.26]) {
    for (let y = 0.15; y < PAGE_H; y += 0.05) {
      for (let x = 0.15; x < 0.9; x += 0.05) {
        const b = fitInCell({ x, y, cw: 0.7, ch: 0.7, r: 0 }, scale, newEl.props)
        if (isValidPlacement(b, others)) return new Map([[newEl.id, b]])
      }
    }
  }
  return null
}

/** Acha um espaço livre para uma caixa de texto nova. */
export function suggestTextBox(existing: AlbumElement[]): Box | null {
  const others = existing.map(toBox)
  for (const [w, h] of [
    [0.8, 0.14],
    [0.6, 0.12],
    [0.45, 0.1],
    [0.32, 0.08],
  ]) {
    const ys: number[] = []
    for (let y = PAGE_H - 0.1; y > 0.05; y -= 0.025) ys.push(y)
    for (const y of ys) {
      for (const x of [0.5, 0.35, 0.65, 0.25, 0.75]) {
        const b = { x, y, w, h, rotation: 0 }
        if (isValidPlacement(b, others)) return b
      }
    }
  }
  return null
}

/**
 * Acha onde colar um adesivo novo: primeiro "pendurado" no canto de uma foto (estilo scrapbook),
 * depois em qualquer espaço livre.
 */
export function suggestStickerBox(existing: AlbumElement[], aspect: number): Box | null {
  const others = obstaclesFor('sticker', existing)
  const photos = existing.filter((e): e is PhotoElement => e.kind === 'photo')
  // palavras (largas) ganham altura de uma linha; desenhos ficam ~1/5 da página
  const h0 = aspect >= 1.2 ? 0.12 : 0.2
  for (const k of [1, 0.8, 0.6, 0.45]) {
    const w = Math.min(0.5, h0 * aspect) * k
    const h = w / aspect
    const rotation = aspect >= 1.2 ? -4 : 10
    const spots: [number, number][] = []
    for (const p of photos) {
      const r = (p.rotation * Math.PI) / 180
      for (const [sx, sy] of [
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
        [-0.5, -0.5],
      ]) {
        const lx = sx * p.w * 0.92
        const ly = sy * p.h * 0.92
        spots.push([p.x + lx * Math.cos(r) - ly * Math.sin(r), p.y + lx * Math.sin(r) + ly * Math.cos(r)])
      }
    }
    for (let y = 0.15; y < PAGE_H - 0.08; y += 0.05) for (const x of [0.5, 0.3, 0.7, 0.18, 0.82]) spots.push([x, y])
    for (const [x, y] of spots) {
      const b = { x, y, w, h, rotation }
      if (isValidPlacement(b, others)) return b
    }
  }
  return null
}
