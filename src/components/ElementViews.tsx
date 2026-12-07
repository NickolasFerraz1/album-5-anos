import type { CSSProperties } from 'react'
import { captionStrip, framePad } from '../lib/geometry'
import { formatDateBR } from '../lib/date'
import { fontCss } from '../lib/text'
import { StickerSvg } from '../lib/stickers'
import type { AlbumElement, PhotoElement, StickerElement, TextElement } from '../lib/types'

const cq = (v: number) => `${v * 100}cqw`

export const DATE_SIZE = 2.4 // cqw

/** Área útil da legenda (em unidades de página), descontando a linha da data. */
export function captionArea(el: PhotoElement) {
  const pad = framePad(el.w, el.props.shape)
  const strip = captionStrip(el.w, el.props)
  const inner = 0.012
  const dateH = el.props.date ? (DATE_SIZE / 100) * 1.3 : 0
  return { w: el.w - 2 * pad - 2 * inner, h: Math.max(0, strip - dateH - 2 * inner) }
}

export function PhotoView({ el, url }: { el: PhotoElement; url?: string }) {
  const p = el.props
  const pad = framePad(el.w, p.shape)
  const strip = captionStrip(el.w, p)
  const imgW = el.w - 2 * pad
  const imgH = el.h - pad - strip
  const area = captionArea(el)

  const frame: CSSProperties =
    p.shape === 'polaroid'
      ? { background: '#fbf9f4', boxShadow: '0 0.6cqw 1.6cqw rgba(0,0,0,.45)' }
      : {}
  const imgStyle: CSSProperties = {
    position: 'absolute',
    left: cq(pad),
    top: cq(pad),
    width: cq(imgW),
    height: cq(imgH),
  }
  const shapeClass = `photo-img shape-${p.shape}`

  return (
    <div className="photo-card" style={frame}>
      <div className={shapeClass} style={imgStyle}>
        {url ? <img src={url} alt="" draggable={false} /> : <div className="photo-loading" />}
      </div>
      {p.tape && p.shape !== 'heart' && p.shape !== 'circle' && <div className="tape" />}
      {strip > 0 && (
        <div
          className="caption-strip"
          style={{ left: cq(pad + 0.012), top: cq(el.h - strip + 0.012), width: cq(area.w), height: cq(strip - 0.024) }}
        >
          {p.caption && (
            <div className="caption-text" style={{ ...fontCss(p.caption), height: cq(area.h) }}>
              {p.caption.text}
            </div>
          )}
          {p.date && (
            <div
              className="caption-date"
              style={{
                fontSize: `${DATE_SIZE}cqw`,
                color: p.caption?.color ?? (p.shape === 'polaroid' ? '#333' : undefined),
              }}
            >
              {formatDateBR(p.date)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TextView({ el, placeholder }: { el: TextElement; placeholder?: boolean }) {
  const empty = !el.props.text
  return (
    <div className="text-box" style={fontCss(el.props)}>
      {empty && placeholder ? <span className="placeholder">Escreva aqui…</span> : el.props.text}
    </div>
  )
}

export function StickerView({ el }: { el: StickerElement }) {
  return <StickerSvg {...el.props} />
}

export function ElementView({ el, url, placeholder }: { el: AlbumElement; url?: string; placeholder?: boolean }) {
  if (el.kind === 'photo') return <PhotoView el={el} url={url} />
  if (el.kind === 'text') return <TextView el={el} placeholder={placeholder} />
  return <StickerView el={el} />
}
