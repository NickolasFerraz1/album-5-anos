import { useState } from 'react'
import { formatDateBR } from '../lib/date'
import { useAlbum } from '../store'
import { Heart } from './Icon'

export function Cover({ onOpen, withBow }: { onOpen?: () => void; withBow?: boolean }) {
  const s = useAlbum((st) => st.album.settings)
  return (
    <div className="cover" style={{ ['--cover' as string]: s.coverColor }} onClick={withBow ? undefined : onOpen}>
      <div className="cover-leather" />
      <div className="cover-frame">
        <div className="cover-corner tl" />
        <div className="cover-corner tr" />
        <div className="cover-corner bl" />
        <div className="cover-corner br" />
        <div className="cover-content">
          <div className="cover-heart"><Heart /></div>
          <h1 className="cover-title">{s.title}</h1>
          <div className="cover-subtitle">{s.subtitle}</div>
          <div className="cover-date">{formatDateBR(s.startDate).replaceAll('/', ' · ')}</div>
        </div>
      </div>
      {!withBow && onOpen && <div className="cover-hint">toque para abrir</div>}
    </div>
  )
}

/** Laço por cima da capa. Ao tocar, desamarra (animação) e chama onUntied. */
export function Bow({ onUntied, preview }: { onUntied: () => void; preview: boolean }) {
  const color = useAlbum((st) => st.album.settings.ribbonColor)
  const [untying, setUntying] = useState(false)

  return (
    <div
      className={`bow-layer ${untying ? 'untying' : ''}`}
      style={{ ['--ribbon' as string]: color }}
      onClick={() => {
        if (untying) return
        setUntying(true)
        setTimeout(onUntied, 1900)
      }}
    >
      <div className="ribbon ribbon-v top" />
      <div className="ribbon ribbon-v bottom" />
      <div className="ribbon ribbon-h left" />
      <div className="ribbon ribbon-h right" />
      <svg className="bow" viewBox="0 0 200 160" aria-hidden>
        <defs>
          <linearGradient id="rb" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--ribbon)" stopOpacity="1" />
            <stop offset="1" stopColor="#000" stopOpacity=".35" />
          </linearGradient>
        </defs>
        <g className="bow-tail left">
          <path d="M96 84 L60 150 L74 146 L80 158 L104 88 Z" fill="var(--ribbon)" />
          <path d="M96 84 L60 150 L74 146 L80 158 L104 88 Z" fill="url(#rb)" opacity=".5" />
        </g>
        <g className="bow-tail right">
          <path d="M104 84 L140 150 L126 146 L120 158 L96 88 Z" fill="var(--ribbon)" />
          <path d="M104 84 L140 150 L126 146 L120 158 L96 88 Z" fill="url(#rb)" opacity=".5" />
        </g>
        <g className="bow-loop left">
          <path d="M100 78 C70 30, 10 30, 18 70 C24 104, 74 98, 100 78 Z" fill="var(--ribbon)" />
          <path d="M100 78 C78 52, 36 48, 34 70 C34 88, 70 90, 100 78 Z" fill="#000" opacity=".22" />
        </g>
        <g className="bow-loop right">
          <path d="M100 78 C130 30, 190 30, 182 70 C176 104, 126 98, 100 78 Z" fill="var(--ribbon)" />
          <path d="M100 78 C122 52, 164 48, 166 70 C166 88, 130 90, 100 78 Z" fill="#000" opacity=".22" />
        </g>
        <g className="bow-knot">
          <rect x="88" y="64" width="24" height="28" rx="8" fill="var(--ribbon)" />
          <rect x="88" y="64" width="24" height="28" rx="8" fill="url(#rb)" opacity=".6" />
        </g>
      </svg>
      {!untying && <div className="bow-hint">{preview ? 'toque no laço (prévia)' : 'puxe o laço'}</div>}
    </div>
  )
}
