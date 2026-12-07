import { STICKERS, StickerSvg } from '../lib/stickers'

/** Grade de adesivos: desenhos em cima, palavras embaixo. */
export function StickerGrid({ color, current, onPick }: { color: string; current?: string; onPick: (name: string) => void }) {
  return (
    <div className="sticker-grid">
      {STICKERS.map((s) => (
        <button
          key={s.id}
          className={`sticker-cell ${s.word ? 'word' : ''} ${current === s.id ? 'on' : ''}`}
          title={s.label}
          onClick={() => onPick(s.id)}
        >
          <StickerSvg name={s.id} color={color} />
        </button>
      ))}
    </div>
  )
}
