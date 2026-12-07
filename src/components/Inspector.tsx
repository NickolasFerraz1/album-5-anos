import { useState } from 'react'
import { isValidPlacement, obstaclesFor, toBox } from '../lib/geometry'
import { STICKER_COLORS, stickerAspect, stickerDef } from '../lib/stickers'
import { FONTS, INK_SWATCHES, inkFor, textFits } from '../lib/text'
import type { Caption, PhotoElement, PhotoProps, Shape, StickerElement, StickerProps, TextElement, TextStyle } from '../lib/types'
import { resizePhotoToFit, useAlbum } from '../store'
import { captionArea } from './ElementViews'
import { Icon } from './Icon'
import { StickerGrid } from './StickerPicker'

const SHAPES: { id: Shape; label: string; icon: string }[] = [
  { id: 'rect', label: 'Foto', icon: 'shapeRect' },
  { id: 'rounded', label: 'Arredondada', icon: 'shapeRounded' },
  { id: 'square', label: 'Quadrada', icon: 'shapeSquare' },
  { id: 'circle', label: 'Círculo', icon: 'shapeCircle' },
  { id: 'heart', label: 'Coração', icon: 'shapeHeart' },
  { id: 'polaroid', label: 'Polaroid', icon: 'shapePolaroid' },
]

export function Inspector() {
  const selectedId = useAlbum((s) => s.selectedId)
  const el = useAlbum((s) => (s.selectedId ? s.elements[s.selectedId] : null))
  if (!selectedId || !el) return null
  return (
    <aside className="inspector" key={el.id}>
      {el.kind === 'photo' ? <PhotoInspector el={el} /> : el.kind === 'text' ? <TextInspector el={el} /> : <StickerInspector el={el} />}
    </aside>
  )
}

function useShake() {
  const [shake, setShake] = useState(0)
  return { shake, bump: () => setShake((n) => n + 1) }
}

function PhotoInspector({ el }: { el: PhotoElement }) {
  const st = useAlbum.getState()
  const elements = useAlbum((s) => s.elements)
  const ink = useAlbum((s) => {
    const bg = s.pages.find((p) => p.id === el.page_id)?.bg_color ?? s.album.settings.pageColor
    return inkFor(bg, s.album.settings.inkColor)
  })
  const others = Object.values(elements).filter((o) => o.page_id === el.page_id && o.id !== el.id)
  const { shake, bump } = useShake()
  const [warn, setWarn] = useState<string | null>(null)

  /** troca props que mudam o tamanho (formato/legenda/data): encolhe se precisar */
  const changeLayout = (props: PhotoProps) => {
    const box = resizePhotoToFit(el, props, others)
    if (!box) {
      setWarn('Não cabe nesse espaço. Afaste os outros itens ou diminua a foto.')
      return bump()
    }
    setWarn(box.w < el.w - 1e-6 ? 'A foto foi reduzida um pouco para caber.' : null)
    void st.commit(el.id, { ...box, props })
  }

  const setCaption = (caption: Caption) => {
    const next = { ...el, props: { ...el.props, caption } }
    const area = captionArea(next)
    if (!textFits(caption.text, caption, area.w, area.h)) {
      setWarn('O texto passou do tamanho da foto. Diminua a fonte ou o texto.')
      return bump()
    }
    setWarn(null)
    st.commitSoon(el.id, { props: next.props })
  }

  const rotate = (deg: number) => {
    const cand = { ...toBox(el), rotation: deg }
    if (isValidPlacement(cand, obstaclesFor('photo', others))) void st.commit(el.id, { rotation: deg, props: { ...el.props, auto: false } })
    else bump()
  }

  const p = el.props
  return (
    <div className={`insp ${shake ? 'shake-' + (shake % 2) : ''}`}>
      <h3>Foto</h3>
      <div className="field">
        <label>Formato</label>
        <div className="seg">
          {SHAPES.map((s) => (
            <button key={s.id} className={p.shape === s.id ? 'on' : ''} title={s.label} onClick={() => changeLayout({ ...p, shape: s.id })}>
              <Icon name={s.icon} size={22} />
              <small>{s.label}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Direção</label>
        <div className="row">
          <button onClick={() => rotate(el.rotation - 5)} title="Girar 5° para a esquerda"><Icon name="rotateLeft" size={16} /> 5°</button>
          <button onClick={() => rotate(0)}>Reta</button>
          <button onClick={() => rotate(90)}>Vertical</button>
          <button onClick={() => rotate(el.rotation + 5)} title="Girar 5° para a direita"><Icon name="rotateRight" size={16} /> 5°</button>
          <span className="muted">{Math.round(el.rotation)}°</span>
        </div>
      </div>
      <div className="field row">
        <label className="check">
          <input type="checkbox" checked={p.tape} onChange={(e) => void st.commit(el.id, { props: { ...p, tape: e.target.checked } })} />
          Fita adesiva
        </label>
      </div>
      <div className="field">
        <label>Data</label>
        <div className="row">
          <input type="date" value={p.date ?? ''} onChange={(e) => changeLayout({ ...p, date: e.target.value || null })} />
          {p.date && <button onClick={() => changeLayout({ ...p, date: null })}>Tirar</button>}
        </div>
      </div>
      <div className="field">
        <label className="check">
          <input
            type="checkbox"
            checked={!!p.caption}
            onChange={(e) =>
              changeLayout({
                ...p,
                caption: e.target.checked
                  ? { font: 'Caveat', size: 4.2, bold: false, italic: false, align: 'center', color: p.shape === 'polaroid' ? '#2a2a2a' : ink, text: '' }
                  : null,
              })
            }
          />
          Legenda
        </label>
        {p.caption && (
          <>
            <textarea
              rows={2}
              placeholder="Escreva sobre esse momento…"
              value={p.caption.text}
              onChange={(e) => setCaption({ ...p.caption!, text: e.target.value })}
            />
            <StyleControls style={p.caption} onChange={(s) => setCaption({ ...p.caption!, ...s })} />
          </>
        )}
      </div>
      {warn && <div className="warn">{warn}</div>}
      <button className="danger" onClick={() => confirm('Remover esta foto?') && st.removeElement(el.id)}>
        Remover foto
      </button>
    </div>
  )
}

function TextInspector({ el }: { el: TextElement }) {
  const st = useAlbum.getState()
  const { shake, bump } = useShake()
  const [warn, setWarn] = useState<string | null>(null)

  const update = (props: TextElement['props']) => {
    if (!textFits(props.text, props, el.w, el.h)) {
      setWarn('Não cabe na caixa. Aumente a caixa (alça do canto) ou diminua a fonte.')
      return bump()
    }
    setWarn(null)
    st.commitSoon(el.id, { props })
  }

  return (
    <div className={`insp ${shake ? 'shake-' + (shake % 2) : ''}`}>
      <h3>Texto</h3>
      <textarea rows={3} autoFocus placeholder="Escreva aqui…" value={el.props.text} onChange={(e) => update({ ...el.props, text: e.target.value })} />
      <StyleControls style={el.props} onChange={(s) => update({ ...el.props, ...s })} />
      <div className="field">
        <label>Direção</label>
        <div className="row">
          <button onClick={() => st.commit(el.id, { rotation: 0 })}>Reta</button>
          <span className="muted">{Math.round(el.rotation)}° (gire pela alça de cima)</span>
        </div>
      </div>
      {warn && <div className="warn">{warn}</div>}
      <button className="danger" onClick={() => st.removeElement(el.id)}>
        Remover texto
      </button>
    </div>
  )
}

function StickerInspector({ el }: { el: StickerElement }) {
  const st = useAlbum.getState()
  const elements = useAlbum((s) => s.elements)
  const others = Object.values(elements).filter((o) => o.page_id === el.page_id && o.id !== el.id)
  const { shake, bump } = useShake()
  const [warn, setWarn] = useState<string | null>(null)
  const p = el.props

  const tryBox = (patch: Partial<ReturnType<typeof toBox>>, props: StickerProps = p) => {
    const cand = { ...toBox(el), ...patch }
    if (!isValidPlacement(cand, obstaclesFor('sticker', others))) {
      setWarn('Não cabe aí: o adesivo encostaria num texto, em outro adesivo ou na borda.')
      return bump()
    }
    setWarn(null)
    void st.commit(el.id, { ...patch, props })
  }

  const swap = (name: string) => {
    if (name === p.name) return
    // mantém a área parecida ao trocar entre desenho e palavra
    const a = stickerAspect(name)
    const area = el.w * el.h
    const w = Math.min(0.6, Math.sqrt(area * a))
    tryBox({ w, h: w / a }, { ...p, name })
  }

  const front = () => void st.commit(el.id, { z: Math.max(10, ...others.map((o) => o.z + 1)) })

  return (
    <div className={`insp ${shake ? 'shake-' + (shake % 2) : ''}`}>
      <h3>Adesivo · {stickerDef(p.name).label}</h3>
      <div className="field">
        <label>Cor</label>
        <div className="row swatches">
          {STICKER_COLORS.map((c) => (
            <button key={c} className={`swatch ${p.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => void st.commit(el.id, { props: { ...p, color: c } })} />
          ))}
          <input type="color" value={p.color} onChange={(e) => st.commitSoon(el.id, { props: { ...p, color: e.target.value } })} title="Outra cor" />
        </div>
      </div>
      <div className="field">
        <label>Ajustes</label>
        <div className="row">
          <button onClick={() => tryBox({ rotation: el.rotation - 10 })} title="Girar 10° para a esquerda"><Icon name="rotateLeft" size={16} /></button>
          <button onClick={() => tryBox({ rotation: 0 })}>Reto</button>
          <button onClick={() => tryBox({ rotation: el.rotation + 10 })} title="Girar 10° para a direita"><Icon name="rotateRight" size={16} /></button>
          <button onClick={() => void st.commit(el.id, { props: { ...p, flip: !p.flip } })}>Espelhar</button>
          <button onClick={front} title="Fica por cima dos outros adesivos">Para frente</button>
        </div>
      </div>
      <div className="field">
        <label>Trocar desenho</label>
        <StickerGrid color={p.color} current={p.name} onPick={swap} />
      </div>
      {warn && <div className="warn">{warn}</div>}
      <button className="danger" onClick={() => st.removeElement(el.id)}>
        Remover adesivo
      </button>
    </div>
  )
}

function StyleControls({ style, onChange }: { style: TextStyle; onChange: (s: Partial<TextStyle>) => void }) {
  return (
    <div className="style-controls">
      <div className="field">
        <label>Fonte</label>
        <select value={style.font} onChange={(e) => onChange({ font: e.target.value })} style={{ fontFamily: `'${style.font}'` }}>
          {FONTS.map((f) => (
            <option key={f.family} value={f.family} style={{ fontFamily: `'${f.family}'` }}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Tamanho</label>
        <input type="range" min={2} max={14} step={0.2} value={style.size} onChange={(e) => onChange({ size: Number(e.target.value) })} />
      </div>
      <div className="field">
        <label>Estilo</label>
        <div className="row">
          <button className={style.bold ? 'on' : ''} onClick={() => onChange({ bold: !style.bold })}>
            <b>N</b>
          </button>
          <button className={style.italic ? 'on' : ''} onClick={() => onChange({ italic: !style.italic })}>
            <i>I</i>
          </button>
          {(['left', 'center', 'right'] as const).map((a) => (
            <button key={a} className={style.align === a ? 'on' : ''} onClick={() => onChange({ align: a })}>
              <Icon name={a === 'left' ? 'alignLeft' : a === 'center' ? 'alignCenter' : 'alignRight'} size={16} />
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Cor</label>
        <div className="row swatches">
          {INK_SWATCHES.map((c) => (
            <button key={c} className={`swatch ${style.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => onChange({ color: c })} />
          ))}
          <input type="color" value={style.color} onChange={(e) => onChange({ color: e.target.value })} />
        </div>
      </div>
    </div>
  )
}
