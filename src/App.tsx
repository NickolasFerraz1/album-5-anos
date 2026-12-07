import { useEffect, useState } from 'react'
import { Book } from './components/Book'
import { EditToolbar } from './components/EditToolbar'
import { Inspector } from './components/Inspector'
import { Lightbox } from './components/Lightbox'
import { Login, NewsBanner, Settings, Toasts, Welcome } from './components/Panels'
import { preloadFonts } from './lib/text'
import { backend, useAlbum } from './store'
import { Heart, Icon } from './components/Icon'

export default function App() {
  const status = useAlbum((s) => s.status)
  const error = useAlbum((s) => s.error)
  const open = useAlbum((s) => s.open)
  const editMode = useAlbum((s) => s.editMode)
  const title = useAlbum((s) => s.album.settings.title)
  const me = useAlbum((s) => s.me)
  const bowUntied = useAlbum((s) => s.album.bow_untied_at)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const st = useAlbum.getState()

  useEffect(() => {
    void preloadFonts()
    void useAlbum.getState().init()
  }, [])

  useEffect(() => {
    document.title = title
  }, [title])

  if (status === 'loading') return <div className="splash"><Heart /></div>
  if (status === 'login') return <Login />
  if (status === 'no-member')
    return (
      <div className="splash-msg">
        <p>Esta conta não faz parte do álbum.</p>
        <button onClick={() => st.logout()}>Sair</button>
      </div>
    )
  if (status === 'error')
    return (
      <div className="splash-msg">
        <p>Não consegui carregar o álbum.</p>
        <p className="muted">{error}</p>
        <button onClick={() => location.reload()}>Tentar de novo</button>
      </div>
    )

  return (
    <div className={`app ${editMode ? 'is-editing' : ''}`}>
      <header className="topbar">
        <span className="brand"><Heart className="brand-heart" /> {title}</span>
        {backend.demo && <span className="demo-badge">demonstração</span>}
        <span className="spacer" />
        {open && !editMode && (
          <button onClick={() => st.setEditMode(true)} className="primary">
            <Icon name="edit" /> Editar
          </button>
        )}
        {(me?.role === 'owner' || bowUntied) && (
          <button onClick={() => setSettingsOpen(true)} aria-label="Personalizar" className="icon-btn">
            <Icon name="settings" />
          </button>
        )}
      </header>
      <NewsBanner />
      <main className="app-main">
        <Book />
        {editMode && <Inspector />}
      </main>
      {editMode && open && <EditToolbar />}
      {settingsOpen && <Settings onClose={() => setSettingsOpen(false)} />}
      <Lightbox />
      <Welcome />
      <Toasts />
    </div>
  )
}
