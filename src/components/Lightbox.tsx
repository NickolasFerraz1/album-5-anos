import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { formatDateBR } from '../lib/date'
import type { PhotoElement } from '../lib/types'
import { useAlbum } from '../store'
import { Icon } from './Icon'

const MAX_ZOOM = 5

/** Foto em tela cheia (modo leitura): pinça / duplo toque / roda do mouse para zoom, arrastar para mover. */
export function Lightbox() {
  const id = useAlbum((s) => s.lightboxId)
  const elements = useAlbum((s) => s.elements)
  const pages = useAlbum((s) => s.pages)
  const urls = useAlbum((s) => s.urls)
  const { setLightbox, setPageIndex } = useAlbum.getState()

  // todas as fotos do álbum, na ordem de leitura (página, depois de cima para baixo)
  const photos = useMemo(() => {
    const order = new Map(pages.map((p, i) => [p.id, i]))
    return Object.values(elements)
      .filter((e): e is PhotoElement => e.kind === 'photo' && order.has(e.page_id))
      .sort((a, b) => order.get(a.page_id)! - order.get(b.page_id)! || a.y - b.y || a.x - b.x)
  }, [elements, pages])
  const idx = photos.findIndex((p) => p.id === id)
  const photo = photos[idx]

  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const stageRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; mid: { x: number; y: number }; v: typeof view; start: { x: number; y: number }; t: number } | null>(
    null,
  )
  const lastTap = useRef(0)

  useEffect(() => setView({ s: 1, x: 0, y: 0 }), [id])

  const close = () => {
    if (photo) setPageIndex(pages.findIndex((p) => p.id === photo.page_id) + 1)
    setLightbox(null)
  }
  const go = (d: number) => {
    const next = photos[idx + d]
    if (next) setLightbox(next.id)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!id || !photo) return null

  const clamp = (v: typeof view) => {
    const r = stageRef.current?.getBoundingClientRect()
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s))
    if (!r || s === 1) return { s, x: 0, y: 0 }
    const mx = ((s - 1) * r.width) / 2
    const my = ((s - 1) * r.height) / 2
    return { s, x: Math.max(-mx, Math.min(mx, v.x)), y: Math.max(-my, Math.min(my, v.y)) }
  }

  /** zoom mantendo fixo o ponto (px,py) da tela */
  const zoomAt = (s: number, px: number, py: number, base = view) => {
    const r = stageRef.current!.getBoundingClientRect()
    const cx = px - (r.left + r.width / 2)
    const cy = py - (r.top + r.height / 2)
    const k = s / base.s
    return clamp({ s, x: cx - (cx - base.x) * k, y: cy - (cy - base.y) * k })
  }

  const down = (e: RPointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    const mid = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0]
    const dist = pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0
    gesture.current = { dist, mid, v: view, start: { x: e.clientX, y: e.clientY }, t: Date.now() }
  }

  const move = (e: RPointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    const pts = [...pointers.current.values()]
    if (pts.length === 2 && g.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      const z = zoomAt(g.v.s * (dist / g.dist), g.mid.x, g.mid.y, g.v)
      setView(clamp({ ...z, x: z.x + mid.x - g.mid.x, y: z.y + mid.y - g.mid.y }))
    } else if (pts.length === 1 && g.v.s > 1) {
      setView(clamp({ ...g.v, x: g.v.x + e.clientX - g.start.x, y: g.v.y + e.clientY - g.start.y }))
    }
  }

  const up = (e: RPointerEvent) => {
    const g = gesture.current
    const wasPinch = pointers.current.size === 2
    pointers.current.delete(e.pointerId)
    if (!g || wasPinch) {
      gesture.current = null
      return
    }
    gesture.current = null
    const dx = e.clientX - g.start.x
    const dy = e.clientY - g.start.y
    const isTap = Math.hypot(dx, dy) < 10 && Date.now() - g.t < 300
    if (isTap) {
      const now = Date.now()
      if (now - lastTap.current < 320) {
        setView(view.s > 1 ? { s: 1, x: 0, y: 0 } : zoomAt(2.5, e.clientX, e.clientY))
        lastTap.current = 0
      } else lastTap.current = now
      return
    }
    if (view.s === 1) {
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
      else if (dy > 100 && Math.abs(dy) > Math.abs(dx)) close()
    }
  }

  const page = pages.findIndex((p) => p.id === photo.page_id) + 1
  const cap = photo.props.caption
  const url = urls[photo.props.path]

  return (
    <div className="lightbox">
      <div className="lb-top">
        <span>
          {idx + 1} / {photos.length} <span className="muted">· página {page}</span>
        </span>
        <button className="icon-btn" onClick={close} aria-label="Fechar">
          <Icon name="close" />
        </button>
      </div>
      <div
        className="lb-stage"
        ref={stageRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => setView(zoomAt(view.s * Math.pow(1.0015, -e.deltaY), e.clientX, e.clientY))}
      >
        {url ? (
          <img
            src={url}
            alt=""
            draggable={false}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: pointers.current.size ? 'none' : 'transform .2s' }}
          />
        ) : (
          <div className="photo-loading" />
        )}
        {idx > 0 && view.s === 1 && (
          <button className="lb-nav lb-prev" onClick={() => go(-1)} aria-label="Foto anterior" onPointerDown={(e) => e.stopPropagation()}>
            <Icon name="arrowLeft" />
          </button>
        )}
        {idx < photos.length - 1 && view.s === 1 && (
          <button className="lb-nav lb-next" onClick={() => go(1)} aria-label="Próxima foto" onPointerDown={(e) => e.stopPropagation()}>
            <Icon name="arrowRight" />
          </button>
        )}
      </div>
      {(cap?.text || photo.props.date) && (
        <div className="lb-caption">
          {cap?.text && (
            <div style={{ fontFamily: `'${cap.font}', cursive`, fontWeight: cap.bold ? 700 : 400, fontStyle: cap.italic ? 'italic' : 'normal' }}>
              {cap.text}
            </div>
          )}
          {photo.props.date && <div className="lb-date">{formatDateBR(photo.props.date)}</div>}
        </div>
      )}
    </div>
  )
}
