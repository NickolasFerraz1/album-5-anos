import { uid } from './lib/date'
import { create } from 'zustand'
import type { Backend, Change } from './lib/backend'
import { trailingPagesNeeded } from './lib/backend'
import { isValidPlacement, MAX_PHOTOS, obstaclesFor, photoHeight } from './lib/geometry'
import { compressImage } from './lib/image'
import { arrangePhotos, suggestPhoto, suggestStickerBox, suggestTextBox } from './lib/layouts'
import { DEFAULT_STICKER_COLOR, stickerAspect } from './lib/stickers'
import { LocalBackend } from './lib/localBackend'
import { SupabaseBackend } from './lib/supabaseBackend'
import { defaultTextStyle, inkFor } from './lib/text'
import {
  DEFAULT_SETTINGS,
  type Album,
  type AlbumElement,
  type AlbumSettings,
  type ElementPatch,
  type Member,
  type Page,
  type PhotoElement,
  type PhotoProps,
  type StickerElement,
  type TextElement,
} from './lib/types'

const SB_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const backend: Backend = SB_URL && SB_KEY ? new SupabaseBackend(SB_URL, SB_KEY) : new LocalBackend()

export const SPECIAL = 'special'

interface Toast {
  id: number
  msg: string
  kind: 'info' | 'error'
}

interface State {
  status: 'loading' | 'login' | 'ready' | 'error' | 'no-member'
  error: string | null
  album: Album
  pages: Page[]
  elements: Record<string, AlbumElement>
  members: Member[]
  me: Member | null
  urls: Record<string, string>
  editMode: boolean
  selectedId: string | null
  activePageId: string | null
  open: boolean
  /** índice na lista exibida: 0 = página especial, 1.. = páginas de conteúdo */
  pageIndex: number
  draggingId: string | null
  busy: string | null
  toasts: Toast[]
  welcomeOpen: boolean
  /** foto aberta em tela cheia */
  lightboxId: string | null
  /** ids de elementos que o outro adicionou desde a minha última visita (ou ao vivo) */
  news: string[]
  newsDismissed: boolean
  /** páginas de conteúdo visíveis agora (definido pelo Book) */
  visibleIds: string[]
}

interface Actions {
  init(): Promise<void>
  login(email: string, password: string): Promise<void>
  logout(): Promise<void>
  reload(): Promise<void>
  applyChange(c: Change): void
  toast(msg: string, kind?: Toast['kind']): void
  ensureUrls(): Promise<void>
  setEditMode(v: boolean): void
  select(id: string | null): void
  setActivePage(id: string | null): void
  setOpen(v: boolean): void
  setPageIndex(i: number): void
  setDragging(id: string | null): void
  setWelcome(v: boolean): void
  setLightbox(id: string | null): void
  dismissNews(): void
  goToNews(): void
  setVisible(ids: string[]): void
  addPhotos(pageId: string, files: File[]): Promise<void>
  addText(pageId: string): Promise<void>
  addSticker(pageId: string, name: string): Promise<void>
  /** só local (durante arrasto) */
  patchLocal(id: string, patch: ElementPatch): void
  /** local + salva */
  commit(id: string, patch: ElementPatch): Promise<void>
  /** local agora + salva com atraso (digitação) */
  commitSoon(id: string, patch: ElementPatch): void
  removeElement(id: string): Promise<void>
  arrangePage(pageId: string): Promise<void>
  setPageColor(pageId: string, color: string | null): Promise<void>
  insertSpreadAfter(pageId: string): Promise<void>
  deletePages(ids: string[]): Promise<void>
  updateSettings(patch: Partial<AlbumSettings>): Promise<void>
  untieBow(): Promise<void>
  resetBow(): Promise<void>
}

function authorship() {
  return { created_at: new Date().toISOString(), updated_by: useAlbum.getState().me?.user_id ?? null }
}

function pageInk(s: { pages: Page[]; album: Album }, pageId: string) {
  const bg = s.pages.find((p) => p.id === pageId)?.bg_color ?? s.album.settings.pageColor
  return inkFor(bg, s.album.settings.inkColor)
}

const sortPages = (p: Page[]) => [...p].sort((a, b) => a.position - b.position)
let toastId = 0
let seenBefore: string | null | undefined

/** junta inserções do outro que chegam em sequência num aviso só */
let liveBuf: AlbumElement[] = []
let liveTimer: ReturnType<typeof setTimeout> | null = null
function announceLive(el: AlbumElement) {
  liveBuf.push(el)
  if (liveTimer) clearTimeout(liveTimer)
  liveTimer = setTimeout(() => {
    const s = useAlbum.getState()
    const name = s.members.find((m) => m.user_id === el.updated_by)?.display_name ?? 'Alguém'
    const pageNos = [...new Set(liveBuf.map((e) => s.pages.findIndex((p) => p.id === e.page_id) + 1))].filter((n) => n > 0)
    s.toast(`${name} adicionou ${summarize(liveBuf)}${pageNos.length === 1 ? ` na página ${pageNos[0]}` : ''}`)
    liveBuf = []
    liveTimer = null
  }, 1500)
}

export function summarize(els: AlbumElement[]): string {
  const count = (k: string) => els.filter((e) => e.kind === k).length
  const parts: string[] = []
  const add = (n: number, one: string, many: string) => n && parts.push(`${n} ${n === 1 ? one : many}`)
  add(count('photo'), 'foto', 'fotos')
  add(count('text'), 'texto', 'textos')
  add(count('sticker'), 'adesivo', 'adesivos')
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : (parts[0] ?? '')
}
/** evita que o "eco" do realtime de uma edição minha sobrescreva o que ainda estou digitando */
const recentLocal = new Map<string, number>()
const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; patch: ElementPatch }>()
let unsubscribe: (() => void) | null = null

export const useAlbum = create<State & Actions>()((set, get) => {
  const fail = (e: unknown) => {
    // alguns erros do navegador chegam sem mensagem (ex.: IndexedDB do Safari rejeita com null)
    const msg = e instanceof Error ? e.message : e ? String(e) : 'o navegador recusou gravar os dados (aba anônima ou sem espaço?)'
    get().toast(`Erro ao salvar: ${msg}`, 'error')
    void get().reload()
  }

  return {
    status: 'loading',
    error: null,
    album: { settings: DEFAULT_SETTINGS, bow_untied_at: null },
    pages: [],
    elements: {},
    members: [],
    me: null,
    urls: {},
    editMode: false,
    selectedId: null,
    activePageId: null,
    open: false,
    pageIndex: 0,
    draggingId: null,
    busy: null,
    toasts: [],
    welcomeOpen: false,
    lightboxId: null,
    news: [],
    newsDismissed: false,
    visibleIds: [],

    async init() {
      try {
        const uid = await backend.getUserId()
        if (!uid) return set({ status: 'login' })
        await get().reload()
        unsubscribe?.()
        unsubscribe = backend.subscribe(
          (c) => get().applyChange(c),
          () => void get().reload(),
        )
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      }
    },

    async login(email, password) {
      await backend.signIn(email, password)
      set({ status: 'loading' })
      await get().init()
    },

    async logout() {
      unsubscribe?.()
      unsubscribe = null
      await backend.signOut()
      set({ status: 'login', open: false, editMode: false, elements: {}, pages: [] })
    },

    async reload() {
      const snap = await backend.load()
      if (!snap.me) return set({ status: 'no-member' })
      const elements: Record<string, AlbumElement> = {}
      for (const e of snap.elements) elements[e.id] = e
      if (seenBefore === undefined) {
        // uma vez por aba: guarda a visita anterior (sobrevive a recarregar a página)
        const cached = sessionStorage.getItem('album-seen-before')
        const prev = await backend.touchLastSeen().catch(() => null)
        // 1ª visita da vida: conta como novidade só o que chegar a partir de agora
        seenBefore = cached || prev || new Date().toISOString()
        sessionStorage.setItem('album-seen-before', seenBefore ?? '')
      }
      const since = seenBefore ? Date.parse(seenBefore) : Infinity
      const news = snap.elements
        .filter((e) => e.updated_by && e.updated_by !== snap.me!.user_id && Date.parse(e.created_at ?? '') > since)
        .map((e) => e.id)
      set({
        status: 'ready',
        news: get().newsDismissed ? get().news : [...new Set([...get().news, ...news])],
        album: snap.album,
        pages: sortPages(snap.pages),
        elements,
        members: snap.members,
        me: snap.me,
      })
      void get().ensureUrls()
    },

    applyChange(c) {
      const s = get()
      if (c.table === 'album') return set({ album: c.row })
      if (c.table === 'pages') {
        const rest = s.pages.filter((p) => p.id !== (c.type === 'delete' ? c.id : c.row.id))
        return set({ pages: sortPages(c.type === 'delete' ? rest : [...rest, c.row]) })
      }
      if (c.type === 'delete') {
        const { [c.id]: _gone, ...rest } = s.elements
        void _gone
        return set({ elements: rest, selectedId: s.selectedId === c.id ? null : s.selectedId, news: s.news.filter((n) => n !== c.id) })
      }
      if (!s.elements[c.row.id] && c.row.updated_by && c.row.updated_by !== s.me?.user_id) {
        set({ news: [...s.news, c.row.id], newsDismissed: false })
        announceLive(c.row)
      }
      if (c.row.id === s.draggingId || pending.has(c.row.id)) return
      if (Date.now() - (recentLocal.get(c.row.id) ?? 0) < 2500) return
      set({ elements: { ...s.elements, [c.row.id]: c.row } })
      if (c.row.kind === 'photo') void get().ensureUrls()
    },

    toast(msg, kind = 'info') {
      const id = ++toastId
      set({ toasts: [...get().toasts, { id, msg, kind }] })
      setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), kind === 'error' ? 5000 : 3000)
    },

    async ensureUrls() {
      const { elements, urls } = get()
      const paths = Object.values(elements)
        .filter((e): e is PhotoElement => e.kind === 'photo')
        .map((e) => e.props.path)
        .filter((p) => !urls[p])
      if (!paths.length) return
      try {
        const got = await backend.photoUrls(paths)
        set({ urls: { ...get().urls, ...got } })
      } catch (e) {
        console.error(e)
      }
    },

    setEditMode: (v) => set({ editMode: v, selectedId: null }),
    select: (id) => {
      const el = id ? get().elements[id] : null
      set({ selectedId: id, ...(el ? { activePageId: el.page_id } : {}) })
    },
    setActivePage: (id) => set({ activePageId: id }),
    setOpen: (v) => set({ open: v, selectedId: null }),
    setPageIndex: (i) => set({ pageIndex: Math.max(0, Math.min(i, get().pages.length)), selectedId: null }),
    setDragging: (id) => set({ draggingId: id }),
    setWelcome: (v) => set({ welcomeOpen: v }),
    setLightbox: (id) => set({ lightboxId: id }),
    dismissNews: () => set({ news: [], newsDismissed: true }),
    goToNews: () => {
      const { news, elements, pages } = get()
      const pageIds = new Set(news.map((id) => elements[id]?.page_id))
      const i = pages.findIndex((p) => pageIds.has(p.id))
      if (i < 0) return
      set({ pageIndex: i + 1, open: true, newsDismissed: true, selectedId: null })
    },
    setVisible: (ids) => {
      const s = get()
      if (ids.join() === s.visibleIds.join()) return
      set({
        visibleIds: ids,
        activePageId: s.activePageId && ids.includes(s.activePageId) ? s.activePageId : (ids[0] ?? null),
      })
    },

    async addPhotos(pageId, files) {
      for (const file of files) {
        const onPage = Object.values(get().elements).filter((e) => e.page_id === pageId)
        if (onPage.filter((e) => e.kind === 'photo').length >= MAX_PHOTOS) {
          get().toast(`Cada página aceita até ${MAX_PHOTOS} fotos`, 'error')
          return
        }
        set({ busy: 'Colando a foto…' })
        try {
          const { blob, ext, aspect } = await compressImage(file)
          const props: PhotoProps = { path: '', aspect, shape: 'rect', tape: true, caption: null, date: null, auto: true }
          const el: PhotoElement = { id: uid(), page_id: pageId, kind: 'photo', x: 0, y: 0, w: 0, h: 0, rotation: 0, z: 0, props, ...authorship() }
          const plan = suggestPhoto(onPage, el)
          const box = plan?.get(el.id)
          if (!plan || !box) {
            get().toast('Não tem mais espaço livre nessa página', 'error')
            return
          }
          props.path = await backend.uploadPhoto(blob, ext)
          Object.assign(el, box)
          set({ elements: { ...get().elements, [el.id]: el }, selectedId: el.id })
          for (const [id, b] of plan) if (id !== el.id) void get().commit(id, b)
          await get().ensureUrls()
          const pages = await backend.insertElement(el)
          set({ pages: sortPages(pages) })
        } catch (e) {
          fail(e)
        } finally {
          set({ busy: null })
        }
      }
    },

    async addText(pageId) {
      const onPage = Object.values(get().elements).filter((e) => e.page_id === pageId)
      const box = suggestTextBox(onPage)
      if (!box) return get().toast('Não tem espaço livre para um texto nessa página', 'error')
      const el: TextElement = {
        id: uid(),
        page_id: pageId,
        kind: 'text',
        ...box,
        ...authorship(),
        z: 0,
        props: { ...defaultTextStyle(pageInk(get(), pageId)), text: '' },
      }
      set({ elements: { ...get().elements, [el.id]: el }, selectedId: el.id })
      try {
        const pages = await backend.insertElement(el)
        set({ pages: sortPages(pages) })
      } catch (e) {
        fail(e)
      }
    },

    async addSticker(pageId, name) {
      const onPage = Object.values(get().elements).filter((e) => e.page_id === pageId)
      const box = suggestStickerBox(onPage, stickerAspect(name))
      if (!box) return get().toast('Não tem espaço livre para um adesivo nessa página', 'error')
      const z = Math.max(10, ...onPage.map((e) => e.z + 1))
      const el: StickerElement = {
        id: uid(),
        page_id: pageId,
        kind: 'sticker',
        ...box,
        ...authorship(),
        z,
        props: { name, color: DEFAULT_STICKER_COLOR },
      }
      set({ elements: { ...get().elements, [el.id]: el }, selectedId: el.id })
      try {
        const pages = await backend.insertElement(el)
        set({ pages: sortPages(pages) })
      } catch (e) {
        fail(e)
      }
    },

    patchLocal(id, patch) {
      const el = get().elements[id]
      if (!el) return
      recentLocal.set(id, Date.now())
      set({ elements: { ...get().elements, [id]: { ...el, ...patch } as AlbumElement } })
    },

    async commit(id, patch) {
      get().patchLocal(id, patch)
      try {
        await backend.updateElement(id, patch)
      } catch (e) {
        fail(e)
      }
    },

    commitSoon(id, patch) {
      get().patchLocal(id, patch)
      const prev = pending.get(id)
      if (prev) clearTimeout(prev.timer)
      const merged = { ...prev?.patch, ...patch }
      const timer = setTimeout(() => {
        pending.delete(id)
        backend.updateElement(id, merged).catch(fail)
      }, 600)
      pending.set(id, { timer, patch: merged })
    },

    async removeElement(id) {
      const p = pending.get(id)
      if (p) {
        clearTimeout(p.timer)
        pending.delete(id)
      }
      const el = get().elements[id]
      if (!el) return
      const { [id]: _gone, ...rest } = get().elements
      void _gone
      set({ elements: rest, selectedId: null })
      try {
        await backend.deleteElement(id)
        if (el.kind === 'photo') await backend.deletePhoto(el.props.path)
      } catch (e) {
        fail(e)
      }
    },

    async arrangePage(pageId) {
      const onPage = Object.values(get().elements).filter((e) => e.page_id === pageId)
      const boxes = arrangePhotos(onPage)
      if (!boxes) return get().toast('Não consegui organizar sem sobrepor os textos', 'error')
      await Promise.all(
        [...boxes].map(([id, b]) => {
          const el = get().elements[id]
          return get().commit(id, el?.kind === 'photo' ? { ...b, props: { ...el.props, auto: true } } : b)
        }),
      )
    },

    async setPageColor(pageId, color) {
      set({ pages: get().pages.map((p) => (p.id === pageId ? { ...p, bg_color: color } : p)) })
      try {
        await backend.updatePage(pageId, { bg_color: color })
      } catch (e) {
        fail(e)
      }
    },

    async insertSpreadAfter(pageId) {
      const pages = get().pages
      const i = pages.findIndex((p) => p.id === pageId)
      if (i < 0) return
      const a = pages[i].position
      const b = pages[i + 1]?.position ?? a + 3
      const newPages: Page[] = [
        { id: uid(), position: a + (b - a) / 3, bg_color: null },
        { id: uid(), position: a + (2 * (b - a)) / 3, bg_color: null },
      ]
      set({ pages: sortPages([...pages, ...newPages]) })
      try {
        await backend.insertPages(newPages)
        get().toast('Folha em branco adicionada')
      } catch (e) {
        fail(e)
      }
    },

    async deletePages(ids) {
      const { elements, pages } = get()
      if (Object.values(elements).some((e) => ids.includes(e.page_id))) {
        return get().toast('Só dá pra remover páginas vazias', 'error')
      }
      const remaining = pages.filter((p) => !ids.includes(p.id))
      if (trailingPagesNeeded(remaining, Object.values(elements)).length) {
        return get().toast('Essas são as páginas em branco do final, elas ficam', 'error')
      }
      set({ pages: remaining, pageIndex: Math.max(0, get().pageIndex - 2) })
      try {
        await backend.deletePages(ids)
      } catch (e) {
        fail(e)
      }
    },

    async updateSettings(patch) {
      const settings = { ...get().album.settings, ...patch }
      set({ album: { ...get().album, settings } })
      try {
        await backend.updateAlbum({ settings })
      } catch (e) {
        fail(e)
      }
    },

    async untieBow() {
      if (get().me?.role !== 'partner') return
      const now = new Date().toISOString()
      set({ album: { ...get().album, bow_untied_at: now } })
      try {
        await backend.updateAlbum({ bow_untied_at: now })
      } catch (e) {
        fail(e)
      }
    },

    async resetBow() {
      set({ album: { ...get().album, bow_untied_at: null } })
      try {
        await backend.updateAlbum({ bow_untied_at: null })
      } catch (e) {
        fail(e)
      }
    },
  }
})

/** Revalida o tamanho da foto após trocar formato/legenda: encolhe até caber; null se não couber. */
export function resizePhotoToFit(el: PhotoElement, props: PhotoProps, others: AlbumElement[]) {
  const boxes = obstaclesFor('photo', others)
  for (let w = el.w; w > 0.12; w -= 0.02) {
    const cand = { x: el.x, y: el.y, w, h: photoHeight(w, props), rotation: el.rotation }
    if (isValidPlacement(cand, boxes)) return cand
  }
  return null
}
