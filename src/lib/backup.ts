import { Zip, ZipPassThrough, strToU8 } from 'fflate'
import type { Backend } from './backend'
import { formatDateBR } from './date'
import type { AlbumElement, PhotoElement } from './types'

export interface BackupProgress {
  done: number
  total: number
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function extOf(path: string, type: string) {
  const fromPath = path.split('.').pop()
  if (fromPath && fromPath.length <= 4 && fromPath !== path) return fromPath
  return type.includes('png') ? 'png' : type.includes('jpeg') ? 'jpg' : 'webp'
}

/**
 * Gera um .zip com tudo do álbum:
 * - fotos/pagina-03-1.webp ... (originais já comprimidas; sem recomprimir)
 * - album.json (páginas, posições, legendas, textos, adesivos e configurações)
 * - album.html (abre em qualquer navegador, sem internet, para ver as fotos com legendas)
 */
export async function exportBackup(backend: Backend, onProgress: (p: BackupProgress) => void): Promise<Blob> {
  const snap = await backend.load()
  snap.pages.sort((a, b) => a.position - b.position)
  const order = new Map(snap.pages.map((p, i) => [p.id, i + 1]))
  const byPage = (a: AlbumElement, b: AlbumElement) => (order.get(a.page_id) ?? 0) - (order.get(b.page_id) ?? 0) || a.y - b.y || a.x - b.x
  const elements = [...snap.elements].sort(byPage)
  const photos = elements.filter((e): e is PhotoElement => e.kind === 'photo')

  const parts: Uint8Array[] = []
  let finished!: () => void
  let failed!: (e: unknown) => void
  const done = new Promise<void>((res, rej) => {
    finished = res
    failed = rej
  })
  const zip = new Zip((err, chunk, final) => {
    if (err) return failed(err)
    parts.push(chunk)
    if (final) finished()
  })
  const add = (name: string, data: Uint8Array) => {
    // sem compressão: fotos já são comprimidas e assim o celular não trava
    const f = new ZipPassThrough(name)
    zip.add(f)
    f.push(data, true)
  }

  const files = new Map<string, string>() // path no storage -> nome no zip
  const perPage = new Map<number, number>()
  onProgress({ done: 0, total: photos.length })
  const urls = photos.length ? await backend.photoUrls(photos.map((p) => p.props.path)) : {}
  let count = 0
  const queue = [...photos]
  const worker = async () => {
    for (let el = queue.shift(); el; el = queue.shift()) {
      const n = order.get(el.page_id) ?? 0
      const k = (perPage.get(n) ?? 0) + 1
      perPage.set(n, k)
      const url = urls[el.props.path]
      if (url) {
        const res = await fetch(url)
        if (!res.ok) throw new Error(`não consegui baixar uma foto (${res.status})`)
        const blob = await res.blob()
        const name = `fotos/pagina-${String(n).padStart(2, '0')}-${k}.${extOf(el.props.path, blob.type)}`
        add(name, new Uint8Array(await blob.arrayBuffer()))
        files.set(el.props.path, name)
      }
      onProgress({ done: ++count, total: photos.length })
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])

  const data = {
    formato: 'album-5-anos',
    versao: 1,
    exportado_em: new Date().toISOString(),
    album: snap.album,
    membros: snap.members.map((m) => ({ id: m.user_id, nome: m.display_name, papel: m.role })),
    paginas: snap.pages.map((p, i) => ({ numero: i + 1, ...p })),
    elementos: elements.map((e) => (e.kind === 'photo' ? { ...e, arquivo: files.get(e.props.path) ?? null } : e)),
  }
  add('album.json', strToU8(JSON.stringify(data, null, 2)))
  add('album.html', strToU8(viewerHtml(snap.album.settings.title, snap.album.settings.subtitle, snap.pages.length, elements, order, files)))
  add(
    'LEIA-ME.txt',
    strToU8(
      [
        `Cópia de segurança de "${snap.album.settings.title}" feita em ${new Date().toLocaleString('pt-BR')}.`,
        '',
        'album.html  -> abra no navegador para ver as fotos com legendas, página por página (funciona sem internet).',
        'fotos/      -> todas as fotos, com o número da página no nome.',
        'album.json  -> todos os dados do álbum (posições, textos, adesivos, cores), para restaurar se precisar.',
      ].join('\r\n'),
    ),
  )
  zip.end()
  await done
  return new Blob(parts as BlobPart[], { type: 'application/zip' })
}

function viewerHtml(
  title: string,
  subtitle: string,
  pageCount: number,
  elements: AlbumElement[],
  order: Map<string, number>,
  files: Map<string, string>,
) {
  const pages: string[] = []
  for (let n = 1; n <= pageCount; n++) {
    const els = elements.filter((e) => order.get(e.page_id) === n && e.kind !== 'sticker')
    if (!els.length) continue
    const items = els
      .map((e) => {
        if (e.kind === 'photo') {
          const src = files.get(e.props.path)
          const cap = [e.props.caption?.text, e.props.date ? formatDateBR(e.props.date) : ''].filter(Boolean).map((t) => esc(t!)).join(' · ')
          return `<figure>${src ? `<a href="${src}"><img src="${src}" loading="lazy"></a>` : ''}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`
        }
        if (e.kind === 'text' && e.props.text.trim()) return `<p class="t">${esc(e.props.text).replace(/\n/g, '<br>')}</p>`
        return ''
      })
      .join('')
    pages.push(`<section><h2>Página ${n}</h2><div class="g">${items}</div></section>`)
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>
body{margin:0;background:#120d0e;color:#f4ede1;font-family:Georgia,serif;padding:24px}
header{text-align:center;margin-bottom:24px}h1{font-weight:400;color:#d9b36c;margin:0}header p{color:#a99c97}
section{max-width:1000px;margin:0 auto 32px;border-top:1px solid #3b3133;padding-top:12px}h2{font-weight:400;color:#d9b36c;font-size:1.1rem}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;align-items:start}
figure{margin:0;background:#1d1718;padding:8px;border-radius:6px}img{width:100%;display:block;border-radius:3px}
figcaption{padding:8px 4px 2px;font-style:italic;color:#e9dccb}.t{grid-column:1/-1;font-style:italic;font-size:1.15rem;margin:0}
</style></head><body><header><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></header>${pages.join('') || '<p>Álbum vazio.</p>'}</body></html>`
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
