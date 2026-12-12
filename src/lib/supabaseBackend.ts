import { uid } from './date'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Backend, Change, Snapshot } from './backend'
import { DEFAULT_SETTINGS, type Album, type AlbumElement, type ElementPatch, type Member, type Page } from './types'

const BUCKET = 'photos'
const URL_TTL = 60 * 60 * 12 // 12h

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

function toAlbum(row: { settings: Partial<Album['settings']> | null; bow_untied_at: string | null }): Album {
  return { settings: { ...DEFAULT_SETTINGS, ...(row.settings ?? {}) }, bow_untied_at: row.bow_untied_at }
}

export class SupabaseBackend implements Backend {
  demo = false
  private sb: SupabaseClient
  private urlCache = new Map<string, { url: string; exp: number }>()

  constructor(url: string, key: string) {
    this.sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  }

  async getUserId() {
    const { data } = await this.sb.auth.getSession()
    return data.session?.user.id ?? null
  }

  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password })
    if (!error) return
    const m = error.message.toLowerCase()
    if (m.includes('invalid login credentials')) throw new Error('E-mail ou senha incorretos')
    if (m.includes('rate limit') || m.includes('too many') || error.status === 429)
      throw new Error('Muitas tentativas seguidas. Espere uns 5 minutos e tente de novo.')
    if (m.includes('not confirmed')) throw new Error('Este e-mail ainda não foi confirmado no Supabase')
    if (m.includes('fetch') || m.includes('network') || m.includes('load failed'))
      throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.')
    throw new Error(error.message)
  }

  async changePassword(current: string, next: string) {
    const { data } = await this.sb.auth.getUser()
    const email = data.user?.email
    if (!email) throw new Error('Sessão expirada. Saia e entre de novo.')
    // confere a senha atual antes (evita troca por alguém com o celular desbloqueado)
    const check1 = await this.sb.auth.signInWithPassword({ email, password: current })
    if (check1.error) throw new Error(check1.error.message === 'Invalid login credentials' ? 'A senha atual está errada' : check1.error.message)
    const { error } = await this.sb.auth.updateUser({ password: next })
    if (!error) return
    const m = error.message.toLowerCase()
    if (m.includes('different')) throw new Error('A nova senha precisa ser diferente da atual')
    if (m.includes('weak') || m.includes('at least') || m.includes('characters')) throw new Error('Senha fraca: use pelo menos 8 caracteres, misturando letras e números')
    if (m.includes('reauthentication') || m.includes('nonce')) throw new Error('Por segurança, saia, entre de novo e tente outra vez')
    throw new Error(error.message)
  }

  async signOut() {
    await this.sb.auth.signOut()
  }

  async load(): Promise<Snapshot> {
    const uid = await this.getUserId()
    const [album, pages, elements, members] = await Promise.all([
      this.sb.from('album').select('settings, bow_untied_at').eq('id', 1).maybeSingle(),
      this.sb.from('pages').select('id, position, bg_color').order('position'),
      this.sb.from('elements').select('id, page_id, kind, x, y, w, h, rotation, z, props, updated_at, created_at, updated_by'),
      this.sb.from('members').select('user_id, display_name, role'),
    ])
    const albumRow = check(album)
    const memberRows = check(members) as Member[]
    return {
      album: toAlbum(albumRow ?? { settings: {}, bow_untied_at: null }),
      pages: check(pages) as Page[],
      elements: check(elements) as AlbumElement[],
      members: memberRows,
      me: memberRows.find((m) => m.user_id === uid) ?? null,
    }
  }

  subscribe(onChange: (c: Change) => void, onReconnect: () => void) {
    let wasSubscribed = false
    const ch = this.sb
      .channel('album-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pages' }, (p) => {
        if (p.eventType === 'DELETE') onChange({ table: 'pages', type: 'delete', id: (p.old as Page).id })
        else onChange({ table: 'pages', type: 'upsert', row: p.new as Page })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'elements' }, (p) => {
        if (p.eventType === 'DELETE') onChange({ table: 'elements', type: 'delete', id: (p.old as AlbumElement).id })
        else onChange({ table: 'elements', type: 'upsert', row: p.new as AlbumElement })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'album' }, (p) => {
        if (p.eventType !== 'DELETE') onChange({ table: 'album', type: 'upsert', row: toAlbum(p.new as never) })
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (wasSubscribed) onReconnect()
          wasSubscribed = true
        }
      })
    const onVisible = () => {
      if (document.visibilityState === 'visible') onReconnect()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void this.sb.removeChannel(ch)
    }
  }

  async updateAlbum(patch: Partial<Album>) {
    check(await this.sb.from('album').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1))
  }

  async insertPages(pages: Page[]) {
    check(await this.sb.from('pages').insert(pages))
  }

  async updatePage(id: string, patch: Partial<Page>) {
    check(await this.sb.from('pages').update(patch).eq('id', id))
  }

  async deletePages(ids: string[]) {
    check(await this.sb.from('pages').delete().in('id', ids))
  }

  async insertElement(el: AlbumElement) {
    check(await this.sb.from('elements').insert({ ...el, updated_at: undefined, created_at: undefined, updated_by: undefined }))
    return check(await this.sb.from('pages').select('id, position, bg_color').order('position')) as Page[]
  }

  async updateElement(id: string, patch: ElementPatch) {
    check(await this.sb.from('elements').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id))
  }

  async deleteElement(id: string) {
    check(await this.sb.from('elements').delete().eq('id', id))
  }

  async uploadPhoto(blob: Blob, ext: string) {
    const path = `${uid()}.${ext}`
    check(await this.sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }))
    return path
  }

  async deletePhoto(path: string) {
    await this.sb.storage.from(BUCKET).remove([path])
  }

  async touchLastSeen() {
    return check(await this.sb.rpc('touch_last_seen')) as string | null
  }

  async photoUrls(paths: string[]) {
    const now = Date.now()
    const out: Record<string, string> = {}
    const missing: string[] = []
    for (const p of paths) {
      const c = this.urlCache.get(p)
      if (c && c.exp > now) out[p] = c.url
      else missing.push(p)
    }
    if (missing.length) {
      const data = check(await this.sb.storage.from(BUCKET).createSignedUrls(missing, URL_TTL))
      for (const d of data ?? []) {
        if (d.signedUrl && d.path) {
          out[d.path] = d.signedUrl
          this.urlCache.set(d.path, { url: d.signedUrl, exp: now + (URL_TTL - 600) * 1000 })
        }
      }
    }
    return out
  }
}
