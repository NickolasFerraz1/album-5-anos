import { useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react'
import {
  isValidPlacement,
  obstaclesFor,
  PAGE_H,
  photoHeight,
  snapMove,
  snapRotation,
  snapWidth,
  toBox,
  type Box,
  type Guide,
} from '../lib/geometry'
import { inkFor, textFits } from '../lib/text'
import type { AlbumElement, Page } from '../lib/types'
import { SPECIAL, useAlbum } from '../store'
import { ElementView } from './ElementViews'
import { SpecialPage } from './SpecialPage'
import { Icon } from './Icon'

const cq = (v: number) => `${v * 100}cqw`

interface Props {
  page: Page | typeof SPECIAL
  number?: number
  side: 'left' | 'right' | 'single'
  interactive?: boolean
}

export function PageView({ page, number, side, interactive = false }: Props) {
  const settings = useAlbum((s) => s.album.settings)
  const isSpecial = page === SPECIAL
  const bg = isSpecial ? settings.pageColor : (page.bg_color ?? settings.pageColor)

  return (
    <div className={`page page-${side}`} style={{ background: bg, color: inkFor(bg, settings.inkColor) }}>
      <div className="page-texture" />
      {isSpecial ? (
        <SpecialPage />
      ) : (
        <PageContent page={page} interactive={interactive} />
      )}
      {!isSpecial && number !== undefined && <div className="page-number">{number}</div>}
      <div className="page-spine-shade" />
    </div>
  )
}

function PageContent({ page, interactive }: { page: Page; interactive: boolean }) {
  const all = useAlbum((s) => s.elements)
  const urls = useAlbum((s) => s.urls)
  const editMode = useAlbum((s) => s.editMode)
  const selectedId = useAlbum((s) => s.selectedId)
  const activePageId = useAlbum((s) => s.activePageId)
  const select = useAlbum((s) => s.select)
  const setActivePage = useAlbum((s) => s.setActivePage)
  const [guides, setGuides] = useState<Guide[]>([])
  const news = useAlbum((s) => s.news)
  const setLightbox = useAlbum((s) => s.setLightbox)
  const tap = useRef<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const elements = Object.values(all)
    .filter((e) => e.page_id === page.id)
    .sort((a, b) => a.z - b.z)
  const editing = interactive && editMode

  return (
    <div
      ref={ref}
      className={`page-content ${editing ? 'editing' : ''} ${editing && activePageId === page.id ? 'active' : ''}`}
      onPointerDown={(e) => {
        if (!editing || e.target !== e.currentTarget) return
        select(null)
        setActivePage(page.id)
      }}
    >
      {elements.map((el) =>
        editing ? (
          <EditableElement
            key={el.id}
            el={el}
            url={el.kind === 'photo' ? urls[el.props.path] : undefined}
            selected={selectedId === el.id}
            siblings={elements.filter((o) => o.id !== el.id)}
            pageRef={ref}
            onGuides={setGuides}
          />
        ) : (
          <div
            key={el.id}
            className={`element ${el.kind === 'sticker' ? 'sticker-el' : ''} ${interactive && el.kind === 'photo' ? 'zoomable' : ''} ${news.includes(el.id) ? 'is-new' : ''}`}
            style={boxStyle(el)}
            onPointerDown={(e) => (tap.current = { x: e.clientX, y: e.clientY })}
            onClick={(e) => {
              const t = tap.current
              if (!interactive || el.kind !== 'photo' || !t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8) return
              setLightbox(el.id)
            }}
          >
            <ElementView el={el} url={el.kind === 'photo' ? urls[el.props.path] : undefined} />
          </div>
        ),
      )}
      {editing && elements.length === 0 && (
        <div className="empty-hint">{activePageId === page.id ? 'Use + Foto ou + Texto' : 'Toque para editar esta página'}</div>
      )}
      {!editing && elements.some((e) => news.includes(e.id)) && <div className="page-new-ribbon">novo</div>}
      {guides.map((g, i) =>
        g.axis === 'x' ? (
          <div key={i} className="guide guide-x" style={{ left: cq(g.value) }} />
        ) : (
          <div key={i} className="guide guide-y" style={{ top: cq(g.value) }} />
        ),
      )}
    </div>
  )
}

function boxStyle(b: Box & { z?: number }) {
  return {
    left: cq(b.x - b.w / 2),
    top: cq(b.y - b.h / 2),
    width: cq(b.w),
    height: cq(b.h),
    transform: `rotate(${b.rotation}deg)`,
    zIndex: b.z,
  }
}

type Mode = 'move' | 'rotate' | 'resize'

function EditableElement({
  el,
  url,
  selected,
  siblings,
  pageRef,
  onGuides,
}: {
  el: AlbumElement
  url?: string
  selected: boolean
  siblings: AlbumElement[]
  pageRef: RefObject<HTMLDivElement | null>
  onGuides: (g: Guide[]) => void
}) {
  const select = useAlbum((s) => s.select)
  const patchLocal = useAlbum((s) => s.patchLocal)
  const commit = useAlbum((s) => s.commit)
  const setDragging = useAlbum((s) => s.setDragging)
  const drag = useRef<{
    mode: Mode
    sx: number
    sy: number
    start: AlbumElement
    last: Box
    moved: boolean
    invalid: boolean
  } | null>(null)
  const [invalid, setInvalid] = useState(false)

  const begin = (mode: Mode) => (e: RPointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    select(el.id)
    setDragging(el.id)
    drag.current = { mode, sx: e.clientX, sy: e.clientY, start: el, last: toBox(el), moved: false, invalid: false }
  }

  const move = (e: RPointerEvent) => {
    const d = drag.current
    const rect = pageRef.current?.getBoundingClientRect()
    if (!d || !rect) return
    const pw = rect.width
    const dx = (e.clientX - d.sx) / pw
    const dy = (e.clientY - d.sy) / pw
    if (!d.moved && Math.hypot(dx, dy) * pw < 3) return
    d.moved = true
    const others = obstaclesFor(el.kind, siblings)
    const s = d.start
    let cand: Box = toBox(s)
    let guides: Guide[] = []

    if (d.mode === 'move') {
      const raw = { ...cand, x: s.x + dx, y: s.y + dy }
      const snapped = snapMove(raw, others)
      cand = isValidPlacement(snapped.box, others) ? snapped.box : raw
      guides = cand === snapped.box ? snapped.guides : []
    } else {
      const cx = rect.left + s.x * pw
      const cy = rect.top + s.y * pw
      if (d.mode === 'rotate') {
        const deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90
        cand = { ...cand, rotation: snapRotation(deg, others) }
      } else {
        const r = (-s.rotation * Math.PI) / 180
        const vx = (e.clientX - cx) / pw
        const vy = (e.clientY - cy) / pw
        const lx = vx * Math.cos(r) - vy * Math.sin(r)
        const ly = vx * Math.sin(r) + vy * Math.cos(r)
        if (s.kind === 'photo') {
          const hw = s.w / 2
          const hh = s.h / 2
          const k = (lx * hw + ly * hh) / (hw * hw + hh * hh)
          const w = snapWidth(Math.max(0.14, s.w * k), siblings, 'photo')
          cand = { ...cand, w, h: photoHeight(w, s.props) }
        } else if (s.kind === 'sticker') {
          // proporcional: segue a projeção do ponteiro na diagonal
          const hw = s.w / 2
          const hh = s.h / 2
          const k = (lx * hw + ly * hh) / (hw * hw + hh * hh)
          const w = Math.min(0.6, Math.max(0.07, s.w * k))
          cand = { ...cand, w, h: (w * s.h) / s.w }
        } else {
          const w = Math.max(0.12, 2 * Math.abs(lx))
          const h = Math.max(0.05, 2 * Math.abs(ly))
          cand = { ...cand, w, h }
          if (!textFits(s.props.text, s.props, w, h)) {
            d.invalid = true
            setInvalid(true)
            return
          }
        }
      }
    }

    const ok = isValidPlacement(cand, others) && cand.y < PAGE_H
    d.invalid = !ok
    setInvalid(!ok)
    onGuides(ok ? guides : [])
    if (ok) {
      d.last = cand
      patchLocal(el.id, cand)
    }
  }

  const end = () => {
    const d = drag.current
    drag.current = null
    setDragging(null)
    setInvalid(false)
    onGuides([])
    if (!d || !d.moved) return
    const b = d.last
    const s = d.start
    if (b.x !== s.x || b.y !== s.y || b.w !== s.w || b.h !== s.h || b.rotation !== s.rotation) {
      const geo = { x: b.x, y: b.y, w: b.w, h: b.h, rotation: b.rotation }
      // ajuste manual: a foto deixa de ser reorganizada automaticamente
      void commit(el.id, s.kind === 'photo' && s.props.auto ? { ...geo, props: { ...s.props, auto: false } } : geo)
    }
  }

  return (
    <div
      className={`element editable ${el.kind === 'sticker' ? 'sticker-el' : ''} ${selected ? 'selected' : ''} ${invalid ? 'invalid' : ''}`}
      style={boxStyle({ ...el, z: selected ? 50 : el.z })}
      onPointerDown={begin('move')}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <ElementView el={el} url={url} placeholder />
      {selected && (
        <>
          <div className="handle handle-rotate" onPointerDown={begin('rotate')} title="Girar">
            <Icon name="rotateRight" size={16} />
          </div>
          <div className="handle handle-resize" onPointerDown={begin('resize')} title="Tamanho">
            <Icon name="resize" size={15} />
          </div>
        </>
      )}
    </div>
  )
}
