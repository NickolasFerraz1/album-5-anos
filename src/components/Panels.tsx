import { useState, type FormEvent } from 'react'
import { downloadBlob, exportBackup } from '../lib/backup'
import type { AlbumSettings } from '../lib/types'
import { backend, summarize, useAlbum } from '../store'
import { Heart, Icon } from './Icon'

export function Login() {
  const login = useAlbum((s) => s.login)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      await login(email.trim().toLowerCase(), password)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login">
      <form onSubmit={submit} className="login-card">
        <div className="login-heart"><Heart /></div>
        <h1>Nosso Álbum</h1>
        <p>Só para nós dois.</p>
        {backend.demo ? (
          <p className="muted">Modo demonstração: os dados ficam só neste navegador.</p>
        ) : (
          <>
            <input
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="E-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <label className="login-show">
              <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} /> Mostrar senha
            </label>
          </>
        )}
        {err && <div className="warn">{err}</div>}
        <button className="primary" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}

export function Welcome() {
  const open = useAlbum((s) => s.welcomeOpen)
  const s = useAlbum((st) => st.album.settings)
  const setWelcome = useAlbum((st) => st.setWelcome)
  if (!open) return null
  return (
    <div className="modal-bg welcome-bg">
      <div className="hearts" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.35}s`, fontSize: `${14 + ((i * 7) % 18)}px` }}>
            <Heart />
          </span>
        ))}
      </div>
      <div className="welcome-card">
        <h2>{s.welcomeTitle}</h2>
        <p>{s.welcomeMessage}</p>
        <button className="primary" onClick={() => setWelcome(false)}>
          Continuar
        </button>
      </div>
    </div>
  )
}

export function Settings({ onClose }: { onClose: () => void }) {
  const settings = useAlbum((s) => s.album.settings)
  const me = useAlbum((s) => s.me)
  const bowUntied = useAlbum((s) => s.album.bow_untied_at)
  const st = useAlbum.getState()
  const [draft, setDraft] = useState<AlbumSettings>(settings)
  const f = <K extends keyof AlbumSettings>(k: K) => ({
    value: draft[k],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value }),
  })

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="settings" onClick={(e) => e.stopPropagation()}>
        <h2>Personalizar álbum</h2>
        <section>
          <h4>Capa</h4>
          <label>
            Título <input {...f('title')} />
          </label>
          <label>
            Subtítulo <input {...f('subtitle')} />
          </label>
          <label>
            Início do namoro <input type="date" {...f('startDate')} />
          </label>
          <div className="colors">
            <label>
              Cor da capa <input type="color" {...f('coverColor')} />
            </label>
            <label>
              Cor do laço <input type="color" {...f('ribbonColor')} />
            </label>
          </div>
        </section>
        <section>
          <h4>Folhas</h4>
          <div className="colors">
            <label>
              Cor das folhas <input type="color" {...f('pageColor')} />
            </label>
            <label>
              Cor da escrita <input type="color" {...f('inkColor')} />
            </label>
          </div>
          <div className="row">
            <button onClick={() => setDraft({ ...draft, pageColor: '#151515', inkColor: '#f4ede1' })}>Folhas pretas</button>
            <button onClick={() => setDraft({ ...draft, pageColor: '#f6f0e4', inkColor: '#2b2420' })}>Folhas creme</button>
            <button onClick={() => setDraft({ ...draft, pageColor: '#ffffff', inkColor: '#222222' })}>Folhas brancas</button>
          </div>
          <p className="muted">Páginas com cor própria (botão de paleta no modo edição) continuam com a cor delas.</p>
        </section>
        <section>
          <h4>Primeira página</h4>
          <label>
            Título do contador <input {...f('specialTitle')} />
          </label>
          <label>
            Mensagem <textarea rows={3} {...f('specialMessage')} />
          </label>
        </section>
        {me?.role === 'owner' ? (
          <section>
            <h4>Mensagem de boas-vindas (só você vê esta parte; ela recebe a mensagem ao desamarrar o laço)</h4>
            <label>
              Título <input {...f('welcomeTitle')} />
            </label>
            <label>
              Mensagem <textarea rows={4} {...f('welcomeMessage')} />
            </label>
            <div className="row">
              <button onClick={() => st.setWelcome(true)}>Ver mensagem</button>
              {bowUntied && <button onClick={() => confirm('Amarrar o laço de novo?') && st.resetBow()}>Amarrar o laço de novo</button>}
            </div>
            <p className="muted">
              {bowUntied ? `Ela desamarrou o laço em ${new Date(bowUntied).toLocaleString('pt-BR')}.` : 'O laço ainda está amarrado.'}
            </p>
          </section>
        ) : (
          bowUntied && (
            <section>
              <h4>Mensagem</h4>
              <div className="row">
                <button onClick={() => st.setWelcome(true)}>Rever a mensagem</button>
              </div>
            </section>
          )
        )}
        <PasswordSection />
        <BackupSection />
        <div className="row end">
          <button onClick={() => st.logout()}>
            <Icon name="logout" size={16} /> Sair
          </button>
          <span className="spacer" />
          <button onClick={onClose}>Cancelar</button>
          <button
            className="primary"
            onClick={() => {
              void st.updateSettings(draft)
              onClose()
            }}
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  )
}

function PasswordSection() {
  const [open, setOpen] = useState(false)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next.length < 8) return setErr('A nova senha precisa ter pelo menos 8 caracteres')
    if (next !== again) return setErr('As duas senhas novas não são iguais')
    setErr(null)
    setSaving(true)
    try {
      await backend.changePassword(cur, next)
      useAlbum.getState().toast('Senha trocada')
      setOpen(false)
      setCur('')
      setNext('')
      setAgain('')
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h4>Sua senha</h4>
      {!open ? (
        <div className="row">
          <button onClick={() => setOpen(true)}>
            <Icon name="key" size={16} /> Trocar senha
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="password-form">
          <label>
            Senha atual <input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required />
          </label>
          <label>
            Nova senha <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
          </label>
          <label>
            Repita a nova senha <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
          </label>
          {err && <div className="warn">{err}</div>}
          <div className="row">
            <button type="button" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button className="primary" disabled={saving}>
              {saving ? 'Trocando…' : 'Salvar nova senha'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function BackupSection() {
  const [progress, setProgress] = useState<string | null>(null)
  const run = async () => {
    setProgress('Preparando…')
    try {
      const blob = await exportBackup(backend, ({ done, total }) => setProgress(total ? `Baixando fotos ${done}/${total}…` : 'Preparando…'))
      const day = new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD
      downloadBlob(blob, `album-${day}.zip`)
      const mb = blob.size / 1024 / 1024
      useAlbum.getState().toast(`Cópia salva (${mb < 1 ? '<1' : mb.toFixed(0)} MB)`)
    } catch (e) {
      useAlbum.getState().toast(`Não deu para gerar a cópia: ${e instanceof Error ? e.message : e}`, 'error')
    } finally {
      setProgress(null)
    }
  }
  return (
    <section>
      <h4>Cópia de segurança</h4>
      <p className="muted">
        Baixa um .zip com todas as fotos, legendas e textos, e uma página (album.html) que abre sem internet. Com muitas fotos,
        prefira fazer pelo computador.
      </p>
      <div className="row">
        <button onClick={run} disabled={!!progress}>
          <Icon name="download" size={16} /> {progress ?? 'Baixar cópia (.zip)'}
        </button>
      </div>
    </section>
  )
}

export function Toasts() {
  const toasts = useAlbum((s) => s.toasts)
  const busy = useAlbum((s) => s.busy)
  return (
    <div className="toasts">
      {busy && <div className="toast">{busy}</div>}
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

/** "Fulano adicionou 3 fotos desde a sua última visita" */
export function NewsBanner() {
  const news = useAlbum((s) => s.news)
  const dismissed = useAlbum((s) => s.newsDismissed)
  const elements = useAlbum((s) => s.elements)
  const members = useAlbum((s) => s.members)
  const welcome = useAlbum((s) => s.welcomeOpen)
  const { dismissNews, goToNews } = useAlbum.getState()
  const els = news.map((id) => elements[id]).filter(Boolean)
  if (!els.length || dismissed || welcome) return null
  const names = [...new Set(els.map((e) => members.find((m) => m.user_id === e.updated_by)?.display_name).filter(Boolean))]
  return (
    <div className="news-banner">
      <Heart className="news-heart" />
      <span>
        <b>{names.join(' e ') || 'Alguém'}</b> adicionou {summarize(els)} desde a sua última visita
      </span>
      <button className="primary" onClick={goToNews}>
        Ver
      </button>
      <button className="icon-btn" onClick={dismissNews} aria-label="Dispensar">
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
