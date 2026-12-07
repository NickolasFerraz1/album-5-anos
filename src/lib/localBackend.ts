import { uid } from './date'
import { createStore, del, get, set } from 'idb-keyval'
import { trailingPagesNeeded, type Backend, type Change, type Snapshot } from './backend'
import { DEFAULT_SETTINGS, type Album, type AlbumElement, type ElementPatch, type Member, type Page } from './types'

/**
 * Modo demonstração: tudo salvo no IndexedDB deste navegador.
 * Usado quando as variáveis do Supabase não estão configuradas.
 * `?como=ela` simula a conta dela (para testar o laço).
 */
interface Db {
  album: Album
  pages: Page[]
  elements: AlbumElement[]
}

const store = createStore('album-demo', 'kv')
const photos = createStore('album-demo-photos', 'blobs')

const OWNER: Member = { user_id: 'demo-owner', display_name: 'Nickolas', role: 'owner' }
const PARTNER: Member = { user_id: 'demo-partner', display_name: 'Heloisa', role: 'partner' }

export class LocalBackend implements Backend {
  demo = true
  private channel = new BroadcastChannel('album-demo')
  private urls = new Map<string, string>()

  private async db(): Promise<Db> {
    let db = await get<Db>('db', store)
    if (!db) {
      db = { album: { settings: { ...DEFAULT_SETTINGS }, bow_untied_at: null }, pages: [], elements: [] }
      db.pages.push({ id: uid(), position: 1, bg_color: null })
      await set('db', db, store)
    }
    db.album.settings = { ...DEFAULT_SETTINGS, ...db.album.settings }
    return db
  }

  private async save(db: Db, changes: Change[]) {
    await set('db', db, store)
    this.channel.postMessage(changes)
  }

  private me() {
    return new URLSearchParams(location.search).get('como') === 'ela' ? PARTNER : OWNER
  }

  async getUserId() {
    return localStorage.getItem('demo-logged') ? this.me().user_id : null
  }

  async signIn() {
    localStorage.setItem('demo-logged', '1')
  }

  async changePassword() {
    // modo demonstração: não há senha de verdade
    await new Promise((r) => setTimeout(r, 400))
  }

  async signOut() {
    localStorage.removeItem('demo-logged')
  }

  async load(): Promise<Snapshot> {
    const db = await this.db()
    return { ...structuredClone(db), members: [OWNER, PARTNER], me: this.me() }
  }

  subscribe(onChange: (c: Change) => void) {
    const h = (ev: MessageEvent<Change[]>) => ev.data.forEach(onChange)
    this.channel.addEventListener('message', h)
    return () => this.channel.removeEventListener('message', h)
  }

  async updateAlbum(patch: Partial<Album>) {
    const db = await this.db()
    db.album = { ...db.album, ...patch }
    await this.save(db, [{ table: 'album', type: 'upsert', row: db.album }])
  }

  async insertPages(pages: Page[]) {
    const db = await this.db()
    db.pages.push(...pages)
    await this.save(
      db,
      pages.map((row) => ({ table: 'pages', type: 'upsert', row })),
    )
  }

  async updatePage(id: string, patch: Partial<Page>) {
    const db = await this.db()
    const p = db.pages.find((x) => x.id === id)
    if (!p) return
    Object.assign(p, patch)
    await this.save(db, [{ table: 'pages', type: 'upsert', row: p }])
  }

  async deletePages(ids: string[]) {
    const db = await this.db()
    db.pages = db.pages.filter((p) => !ids.includes(p.id))
    db.elements = db.elements.filter((e) => !ids.includes(e.page_id))
    await this.save(
      db,
      ids.map((id) => ({ table: 'pages', type: 'delete', id })),
    )
  }

  async insertElement(el: AlbumElement) {
    const db = await this.db()
    db.elements.push(el)
    const changes: Change[] = [{ table: 'elements', type: 'upsert', row: el }]
    for (const position of trailingPagesNeeded(db.pages, db.elements)) {
      const row = { id: uid(), position, bg_color: null }
      db.pages.push(row)
      changes.push({ table: 'pages', type: 'upsert', row })
    }
    await this.save(db, changes)
    return structuredClone(db.pages)
  }

  async updateElement(id: string, patch: ElementPatch) {
    const db = await this.db()
    const e = db.elements.find((x) => x.id === id)
    if (!e) return
    Object.assign(e, patch)
    await this.save(db, [{ table: 'elements', type: 'upsert', row: e }])
  }

  async deleteElement(id: string) {
    const db = await this.db()
    db.elements = db.elements.filter((e) => e.id !== id)
    await this.save(db, [{ table: 'elements', type: 'delete', id }])
  }

  async uploadPhoto(blob: Blob, ext: string) {
    const path = `${uid()}.${ext}`
    // Safari (iPhone) às vezes aborta ao gravar Blob no IndexedDB; ArrayBuffer grava em qualquer navegador
    await set(path, { type: blob.type, data: await blob.arrayBuffer() }, photos)
    return path
  }

  async deletePhoto(path: string) {
    await del(path, photos)
  }

  async touchLastSeen() {
    const key = `demo-last-seen-${this.me().user_id}`
    const prev = localStorage.getItem(key)
    localStorage.setItem(key, new Date().toISOString())
    return prev
  }

  async photoUrls(paths: string[]) {
    const out: Record<string, string> = {}
    for (const p of paths) {
      let u = this.urls.get(p)
      if (!u) {
        const saved = await get<Blob | { type: string; data: ArrayBuffer }>(p, photos)
        if (!saved) continue
        const blob = saved instanceof Blob ? saved : new Blob([saved.data], { type: saved.type })
        u = URL.createObjectURL(blob)
        this.urls.set(p, u)
      }
      out[p] = u
    }
    return out
  }
}
