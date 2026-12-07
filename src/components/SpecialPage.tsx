import { useEffect, useState } from 'react'
import { formatDateBR, plural, together } from '../lib/date'
import { useAlbum } from '../store'
import { Heart, Sparkle } from './Icon'

const pad = (n: number) => String(n).padStart(2, '0')

export function SpecialPage() {
  const s = useAlbum((st) => st.album.settings)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const t = together(s.startDate, now)

  return (
    <div className="special">
      <div className="special-ornament"><Sparkle /></div>
      <div className="special-title">{s.specialTitle}</div>
      <div className="special-counter">
        <div>
          <b>{t.years}</b>
          <span>{t.years === 1 ? 'ano' : 'anos'}</span>
        </div>
        <div>
          <b>{t.months}</b>
          <span>{t.months === 1 ? 'mês' : 'meses'}</span>
        </div>
        <div>
          <b>{t.days}</b>
          <span>{t.days === 1 ? 'dia' : 'dias'}</span>
        </div>
      </div>
      <div className="special-clock">
        e {t.hours}h {pad(t.minutes)}min {pad(t.seconds)}s
      </div>
      <div className="special-total">{plural(t.totalDays, 'dia', 'dias')} desde {formatDateBR(s.startDate)}</div>
      <div className="special-divider" />
      <div className="special-message">{s.specialMessage}</div>
      <div className="special-ornament"><Heart /></div>
    </div>
  )
}
