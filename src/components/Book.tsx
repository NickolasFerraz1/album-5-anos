import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { PAGE_H } from '../lib/geometry'
import type { Page } from '../lib/types'
import { SPECIAL, useAlbum } from '../store'
import { Bow, Cover } from './Cover'
import { PageView } from './PageView'
import { Icon } from './Icon'

type Anim = { kind: 'next' | 'prev' | 'open' | 'close'; to: number } | null
type Item = Page | typeof SPECIAL

const DURATION = 750
/** abrir/fechar a capa é mais lento e solene */
const COVER_DURATION = 1400

function useStageSize(ref: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

export function Book() {
  const stageRef = useRef<HTMLDivElement>(null)
  const { w, h } = useStageSize(stageRef)
  const pages = useAlbum((s) => s.pages)
  const open = useAlbum((s) => s.open)
  const pageIndex = useAlbum((s) => s.pageIndex)
  const editMode = useAlbum((s) => s.editMode)
  const album = useAlbum((s) => s.album)
  const me = useAlbum((s) => s.me)
  const { setOpen, setPageIndex, untieBow, setWelcome, select } = useAlbum.getState()
  const [anim, setAnim] = useState<Anim>(null)
  const [previewUntied, setPreviewUntied] = useState(false)

  const items: Item[] = [SPECIAL, ...pages]
  const spread = w >= 620 && w / Math.max(h, 1) > 1.05
  const pw = Math.floor(spread ? Math.min((w * 0.96) / 2, (h * 0.94) / PAGE_H) : Math.min(w * 0.94, (h * 0.94) / PAGE_H))
  const showBow = !album.bow_untied_at && !previewUntied

  const step = spread ? 2 : 1
  const cur = spread ? pageIndex - (pageIndex % 2) : pageIndex
  const canNext = !open ? !showBow : cur + step < items.length
  const canPrev = open

  const go = useCallback(
    (dir: 'next' | 'prev') => {
      if (anim) return
      select(null)
      if (!open) {
        if (dir === 'next' && !showBow) setAnim({ kind: 'open', to: 0 })
        return
      }
      if (dir === 'next' && cur + step < items.length) setAnim({ kind: 'next', to: cur + step })
      if (dir === 'prev') setAnim(cur === 0 ? { kind: 'close', to: 0 } : { kind: 'prev', to: Math.max(0, cur - step) })
    },
    [anim, open, showBow, cur, step, items.length, select],
  )

  const finish = () => {
    if (!anim) return
    // 1º troca a página que fica embaixo da folha (já igual ao que a folha mostra)...
    flushSync(() => {
      if (anim.kind === 'open') setOpen(true)
      if (anim.kind === 'close') setOpen(false)
      setPageIndex(anim.to)
    })
    // ...e só depois que ela foi desenhada tira a folha (o Safari do iPhone pinta a troca com atraso)
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => setAnim(null), 60)))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select')) return
      if (e.key === 'ArrowRight') go('next')
      if (e.key === 'ArrowLeft') go('prev')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const visibleKey = !open || anim ? '' : (spread ? [items[cur], items[cur + 1]] : [items[cur]])
    .filter((it): it is Page => !!it && it !== SPECIAL)
    .map((p) => p.id)
    .join(',')
  useEffect(() => {
    useAlbum.getState().setVisible(visibleKey ? visibleKey.split(',') : [])
  }, [visibleKey])

  // swipe (fora do modo edição)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const render = (i: number, side: 'left' | 'right' | 'single', interactive = false): ReactNode => {
    const it = items[i]
    if (!it) return <div className={`page page-${side} page-blank`} />
    return <PageView page={it} number={i} side={side} interactive={interactive && !anim} />
  }
  const blankBack = <div className="page page-blank" style={{ background: album.settings.pageColor }} />
  const cover = (
    <div className="cover-wrap">
      <Cover onOpen={() => go('next')} withBow={showBow} />
      {showBow && !anim && (
        <Bow
          preview={me?.role !== 'partner'}
          onUntied={() => {
            if (me?.role === 'partner') void untieBow()
            else setPreviewUntied(true)
            // laço solto -> o livro abre -> a mensagem surge no meio da abertura
            setAnim({ kind: 'open', to: 0 })
            setTimeout(() => setWelcome(true), COVER_DURATION * 0.55)
          }}
        />
      )}
    </div>
  )

  let left: ReactNode = null
  let right: ReactNode = null
  let single: ReactNode = null
  let leaf: { side: 'left' | 'right'; cls: string; front: ReactNode; back: ReactNode } | null = null
  const closedShift = spread && ((!open && anim?.kind !== 'open') || anim?.kind === 'close')

  if (spread) {
    if (!anim) {
      if (open) {
        left = render(cur, 'left', true)
        right = render(cur + 1, 'right', true)
      } else right = cover
    } else if (anim.kind === 'open') {
      right = render(1, 'right')
      leaf = { side: 'right', cls: 'turn-left', front: cover, back: render(0, 'left') }
    } else if (anim.kind === 'close') {
      right = render(1, 'right')
      leaf = { side: 'left', cls: 'turn-right', front: render(0, 'left'), back: cover }
    } else if (anim.kind === 'next') {
      left = render(cur, 'left')
      right = render(anim.to + 1, 'right')
      leaf = { side: 'right', cls: 'turn-left', front: render(cur + 1, 'right'), back: render(anim.to, 'left') }
    } else {
      left = render(anim.to, 'left')
      right = render(cur + 1, 'right')
      leaf = { side: 'left', cls: 'turn-right', front: render(cur, 'left'), back: render(anim.to + 1, 'right') }
    }
  } else {
    if (!anim) single = open ? render(cur, 'single', true) : cover
    else if (anim.kind === 'open') {
      single = render(0, 'single')
      leaf = { side: 'right', cls: 'turn-left fade-out', front: cover, back: blankBack }
    } else if (anim.kind === 'close') {
      // a página de baixo já é o destino; a folha atual sai virando para a direita (nada troca no fim)
      single = cover
      leaf = { side: 'left', cls: 'turn-right fade-out', front: render(0, 'single'), back: blankBack }
    } else if (anim.kind === 'next') {
      single = render(anim.to, 'single')
      leaf = { side: 'right', cls: 'turn-left fade-out', front: render(cur, 'single'), back: blankBack }
    } else {
      single = render(anim.to, 'single')
      leaf = { side: 'left', cls: 'turn-right fade-out', front: render(cur, 'single'), back: blankBack }
    }
  }

  return (
    <div
      className="stage"
      ref={stageRef}
      onPointerDown={(e) => {
        if (!editMode) swipe.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        const s = swipe.current
        swipe.current = null
        if (!s) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 'next' : 'prev')
      }}
    >
      {pw > 0 && (
        <div
          className={`book ${spread ? 'is-spread' : 'is-single'} ${closedShift ? 'closed-shift' : ''}`}
          style={{ ['--pw' as string]: `${pw}px`, ['--dur' as string]: `${anim?.kind === 'open' || anim?.kind === 'close' ? COVER_DURATION : DURATION}ms` }}
        >
          {spread ? (
            <>
              <div className="slot slot-left">{left}</div>
              <div className="slot slot-right">{right}</div>
            </>
          ) : (
            <div className="slot slot-single">{single}</div>
          )}
          {leaf && (
            <div className={`leaf leaf-${leaf.side} ${leaf.cls}`} onAnimationEnd={(e) => e.target === e.currentTarget && finish()}>
              <div className="face face-front">{leaf.front}</div>
              <div className="face face-back">{leaf.back}</div>
            </div>
          )}
          {(open || anim) && (
            <>
              <button className="nav nav-prev" disabled={!canPrev || !!anim} onClick={() => go('prev')} aria-label="Página anterior">
                <Icon name="arrowLeft" />
              </button>
              <button className="nav nav-next" disabled={!canNext || !!anim} onClick={() => go('next')} aria-label="Próxima página">
                <Icon name="arrowRight" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
