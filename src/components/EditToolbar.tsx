import { useEffect, useRef, useState } from 'react'
import { trailingPagesNeeded } from '../lib/backend'
import { MAX_PHOTOS } from '../lib/geometry'
import { useAlbum } from '../store'
import { DEFAULT_STICKER_COLOR } from '../lib/stickers'
import { Icon } from './Icon'
import { StickerGrid } from './StickerPicker'

export function EditToolbar() {
  const pages = useAlbum((s) => s.pages)
  const elements = useAlbum((s) => s.elements)
  const visibleIds = useAlbum((s) => s.visibleIds)
  const activePageId = useAlbum((s) => s.activePageId)
  const settings = useAlbum((s) => s.album.settings)
  const busy = useAlbum((s) => s.busy)
  const st = useAlbum.getState()
  const fileRef = useRef<HTMLInputElement>(null)
  const [picker, setPicker] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!picker) return
    const close = (e: PointerEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) setPicker(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [picker])

  const page = pages.find((p) => p.id === activePageId)
  const pageNo = page ? pages.indexOf(page) + 1 : null
  const els = Object.values(elements)
  const photoCount = page ? els.filter((e) => e.page_id === page.id && e.kind === 'photo').length : 0
  // par aberto atual (exibição: 0 = especial, ímpar = página da direita)
  const firstVisible = pages.findIndex((p) => p.id === visibleIds[0])
  const endD = firstVisible < 0 ? -1 : (firstVisible + 1) | 1
  const lastVisible = endD > 0 ? pages[endD - 1] : undefined
  const spreadIds = endD > 1 ? [pages[endD - 2]?.id, pages[endD - 1]?.id].filter(Boolean) : []

  // remover: o par atual, se vazio e se não for o par em branco do fim
  const removable =
    spreadIds.length === 2 &&
    !els.some((e) => spreadIds.includes(e.page_id)) &&
    trailingPagesNeeded(
      pages.filter((p) => !spreadIds.includes(p.id)),
      els,
    ).length === 0

  return (
    <div className="toolbar">
      <div className="toolbar-target">{page ? `Página ${pageNo}` : 'Toque numa página'}</div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (page && files.length) void st.addPhotos(page.id, files.slice(0, MAX_PHOTOS - photoCount))
        }}
      />
      <button disabled={!page || !!busy || photoCount >= MAX_PHOTOS} onClick={() => fileRef.current?.click()}>
        <Icon name="camera" /> Foto <small>{photoCount}/{MAX_PHOTOS}</small>
      </button>
      <button disabled={!page} onClick={() => page && st.addText(page.id)}>
        <Icon name="text" /> Texto
      </button>
      <div className="picker-wrap" ref={pickerRef}>
        <button disabled={!page} className={picker ? 'on' : ''} onClick={() => setPicker((v) => !v)}>
          <Icon name="sticker" /> Adesivo
        </button>
        {picker && page && (
          <div className="sticker-pop">
            <StickerGrid
              color={DEFAULT_STICKER_COLOR}
              onPick={(name) => {
                setPicker(false)
                void st.addSticker(page.id, name)
              }}
            />
            <small className="muted">Dá pra trocar a cor depois. Adesivos podem ficar por cima das fotos.</small>
          </div>
        )}
      </div>
      <button disabled={!page || photoCount === 0} onClick={() => page && st.arrangePage(page.id)} title="Organiza as fotos de forma simétrica">
        <Icon name="layout" /> Organizar
      </button>
      <label className={`color-btn ${!page ? 'disabled' : ''}`} title="Cor só desta página">
        <Icon name="palette" />
        <input
          type="color"
          disabled={!page}
          value={page?.bg_color ?? settings.pageColor}
          onChange={(e) => page && st.setPageColor(page.id, e.target.value)}
        />
      </label>
      {page?.bg_color && (
        <button onClick={() => st.setPageColor(page.id, null)} title="Voltar à cor do álbum">
          <Icon name="reset" size={16} /> Cor do álbum
        </button>
      )}
      <button disabled={!lastVisible} onClick={() => lastVisible && st.insertSpreadAfter(lastVisible.id)} title="Adiciona 2 páginas em branco logo depois destas">
        <Icon name="plus" /> Folha aqui
      </button>
      {removable && (
        <button onClick={() => st.deletePages(spreadIds)} title="Remove estas 2 páginas vazias">
          <Icon name="trash" /> Remover folha
        </button>
      )}
      <button className="primary" onClick={() => st.setEditMode(false)}>
        Concluir
      </button>
    </div>
  )
}
