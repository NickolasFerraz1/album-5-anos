import type { Album, AlbumElement, ElementPatch, Member, Page } from './types'

export interface Snapshot {
  album: Album
  pages: Page[]
  elements: AlbumElement[]
  members: Member[]
  me: Member | null
}

export type Change =
  | { table: 'pages'; type: 'upsert'; row: Page }
  | { table: 'pages'; type: 'delete'; id: string }
  | { table: 'elements'; type: 'upsert'; row: AlbumElement }
  | { table: 'elements'; type: 'delete'; id: string }
  | { table: 'album'; type: 'upsert'; row: Album }

export interface Backend {
  demo: boolean
  getUserId(): Promise<string | null>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  load(): Promise<Snapshot>
  subscribe(onChange: (c: Change) => void, onReconnect: () => void): () => void
  updateAlbum(patch: Partial<Album>): Promise<void>
  insertPages(pages: Page[]): Promise<void>
  updatePage(id: string, patch: Partial<Page>): Promise<void>
  deletePages(ids: string[]): Promise<void>
  /** Insere o elemento e devolve a lista de páginas atualizada (pode ter liberado um novo par). */
  insertElement(el: AlbumElement): Promise<Page[]>
  updateElement(id: string, patch: ElementPatch): Promise<void>
  deleteElement(id: string): Promise<void>
  uploadPhoto(blob: Blob, ext: string): Promise<string>
  deletePhoto(path: string): Promise<void>
  photoUrls(paths: string[]): Promise<Record<string, string>>
  /** marca a visita atual e devolve a data da visita anterior (null na primeira) */
  touchLastSeen(): Promise<string | null>
  /** confere a senha atual e troca pela nova */
  changePassword(current: string, next: string): Promise<void>
}

/** Mesma regra do trigger SQL: retorna as páginas a criar para manter um par em branco no fim. */
export function trailingPagesNeeded(pages: Page[], elements: AlbumElement[]): number[] {
  const sorted = [...pages].sort((a, b) => a.position - b.position)
  const n = sorted.length
  const maxPos = n ? sorted[n - 1].position : 0
  if (n === 0) return [1]
  if (n % 2 === 0) return [maxPos + 1]
  const last = sorted.slice(n === 1 ? -1 : -2)
  const filled = last.every((p) => elements.some((e) => e.page_id === p.id))
  return filled ? [maxPos + 1, maxPos + 2] : []
}
