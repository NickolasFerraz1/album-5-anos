import type { CSSProperties } from 'react'
import type { TextStyle } from './types'

export const FONTS: { family: string; label: string }[] = [
  { family: 'Caveat', label: 'Caveat (manuscrita)' },
  { family: 'Dancing Script', label: 'Dancing Script' },
  { family: 'Homemade Apple', label: 'Homemade Apple' },
  { family: 'Great Vibes', label: 'Great Vibes' },
  { family: 'Shadows Into Light', label: 'Shadows Into Light' },
  { family: 'Indie Flower', label: 'Indie Flower' },
  { family: 'Patrick Hand', label: 'Patrick Hand' },
  { family: 'Playfair Display', label: 'Playfair Display' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond' },
  { family: 'Lora', label: 'Lora' },
  { family: 'Montserrat', label: 'Montserrat' },
]

export const INK_SWATCHES = ['#f4ede1', '#ffffff', '#f2c6cf', '#e8b04b', '#c8102e', '#8fb3d9', '#9cc5a1', '#1b1b1b', '#5a1726']

export const LINE_HEIGHT = 1.2

export function defaultTextStyle(inkColor: string): TextStyle {
  return { font: 'Caveat', color: inkColor, size: 5, bold: false, italic: false, align: 'center' }
}

export function fontCss(s: TextStyle): CSSProperties {
  return {
    fontFamily: `'${s.font}', cursive`,
    fontSize: `${s.size}cqw`,
    color: s.color,
    fontWeight: s.bold ? 700 : 400,
    fontStyle: s.italic ? 'italic' : 'normal',
    textAlign: s.align,
    lineHeight: LINE_HEIGHT,
  }
}

const REF = 1000 // largura de referência da página em px para medir
let measurer: HTMLDivElement | null = null

/**
 * Valida se o texto cabe na caixa (w x h em unidades de página).
 * Como tudo escala em cqw, medir numa página de 1000px vale para qualquer tela.
 */
export function textFits(text: string, style: TextStyle, w: number, h: number): boolean {
  if (!measurer) {
    measurer = document.createElement('div')
    Object.assign(measurer.style, {
      position: 'absolute',
      left: '-99999px',
      top: '0',
      visibility: 'hidden',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'break-word',
      boxSizing: 'border-box',
      padding: '0',
    })
    document.body.appendChild(measurer)
  }
  const m = measurer
  m.style.width = `${w * REF}px`
  m.style.fontFamily = `'${style.font}', cursive`
  m.style.fontSize = `${(style.size * REF) / 100}px`
  m.style.fontWeight = style.bold ? '700' : '400'
  m.style.fontStyle = style.italic ? 'italic' : 'normal'
  m.style.lineHeight = String(LINE_HEIGHT)
  m.textContent = text + (text.endsWith('\n') ? ' ' : '')
  const safety = 0.96
  return m.scrollHeight <= h * REF * safety + 0.5 && m.scrollWidth <= w * REF + 0.5
}

export async function preloadFonts() {
  if (!('fonts' in document)) return
  await Promise.allSettled(
    FONTS.flatMap((f) => [document.fonts.load(`400 20px '${f.family}'`), document.fonts.load(`700 20px '${f.family}'`)]),
  )
}

function luminance(hex: string): number {
  const m = hex.replace('#', '').match(/.{2}/g)
  if (!m || m.length < 3) return 0
  const [r, g, b] = m.slice(0, 3).map((h) => {
    const c = parseInt(h, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Cor de escrita legível sobre o fundo: mantém a do álbum se tiver contraste, senão troca. */
export function inkFor(bg: string, ink: string): string {
  const a = luminance(bg)
  const b = luminance(ink)
  const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  if (contrast >= 3) return ink
  return a > 0.4 ? '#2b2420' : '#f4ede1'
}
