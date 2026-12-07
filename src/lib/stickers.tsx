import type { ReactNode } from 'react'

/** Detalhes por cima da cor do adesivo: funcionam em qualquer cor. */
const DARK = 'rgba(0,0,0,.28)'
const LIGHT = 'rgba(255,255,255,.55)'

const HEART =
  'M50 88 C22 68 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 21 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 78 68 50 88 Z'

function starPoints(cx: number, cy: number, R: number, r: number, n = 5) {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2
    const rad = i % 2 ? r : R
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`)
  }
  return pts.join(' ')
}

function sparkle(cx: number, cy: number, R: number) {
  return `M${cx} ${cy - R} Q${cx} ${cy} ${cx + R} ${cy} Q${cx} ${cy} ${cx} ${cy + R} Q${cx} ${cy} ${cx - R} ${cy} Q${cx} ${cy} ${cx} ${cy - R} Z`
}

const mirror = 'translate(100 0) scale(-1 1)'

export interface StickerDef {
  id: string
  label: string
  /** viewBox: largura x altura */
  vw: number
  vh: number
  draw: (c: string) => ReactNode
  /** adesivo de palavra: fica fora da grade de desenhos */
  word?: boolean
}

/** Palavras: larguras medidas com a fonte real (64px), para não esticar nem cortar. */
function word(id: string, text: string, vw: number, font = 'Great Vibes', size = 64, baseline = 50): StickerDef {
  return {
    id,
    label: text,
    vw,
    vh: 70,
    word: true,
    draw: (c) => (
      <text x={vw / 2} y={baseline} textAnchor="middle" fontFamily={`'${font}', cursive`} fontSize={size} fill={c}>
        {text}
      </text>
    ),
  }
}

export const STICKERS: StickerDef[] = [
  {
    id: 'heart',
    label: 'Coração',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d={HEART} fill={c} />
        <ellipse cx="28" cy="27" rx="9" ry="6" transform="rotate(-35 28 27)" fill={LIGHT} />
      </>
    ),
  },
  {
    id: 'hearts',
    label: 'Dois corações',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d={HEART} fill={c} transform="translate(2 24) scale(.72)" />
        <path d={HEART} fill={c} stroke={DARK} strokeWidth="5" transform="translate(48 6) scale(.5)" />
      </>
    ),
  },
  {
    id: 'heartLine',
    label: 'Coração contorno',
    vw: 100,
    vh: 100,
    draw: (c) => <path d={HEART} fill="none" stroke={c} strokeWidth="7" strokeLinejoin="round" transform="translate(6 6) scale(.88)" />,
  },
  {
    id: 'cupid',
    label: 'Flechado',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d={HEART} fill={c} transform="translate(17 17) scale(.66)" />
        <path d="M6 84 L28 68 M72 36 L92 22" stroke={c} strokeWidth="4" strokeLinecap="round" />
        <path d="M95 19 L82 22 L88 31 Z" fill={c} />
        <path d="M6 84 L4 74 M6 84 L16 86 M12 80 L10 70 M12 80 L22 82" stroke={c} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'star',
    label: 'Estrela',
    vw: 100,
    vh: 100,
    draw: (c) => <polygon points={starPoints(50, 53, 46, 19)} fill={c} strokeLinejoin="round" stroke={c} strokeWidth="4" />,
  },
  {
    id: 'sparkles',
    label: 'Brilhos',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d={sparkle(40, 56, 36)} fill={c} />
        <path d={sparkle(78, 22, 16)} fill={c} />
        <path d={sparkle(82, 78, 10)} fill={c} />
      </>
    ),
  },
  {
    id: 'moon',
    label: 'Lua',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d="M58 8 A44 44 0 1 0 92 74 A36 36 0 1 1 58 8 Z" fill={c} />
        <path d={sparkle(76, 30, 10)} fill={c} />
      </>
    ),
  },
  {
    id: 'flower',
    label: 'Flor',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="50" cy="27" rx="15" ry="23" fill={c} transform={`rotate(${a} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="12" fill={DARK} />
        <circle cx="50" cy="50" r="7" fill={LIGHT} />
      </>
    ),
  },
  {
    id: 'sprig',
    label: 'Raminho',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d="M18 92 C36 70 56 42 84 10" stroke={c} strokeWidth="4" fill="none" strokeLinecap="round" />
        {[
          [30, 76, -20],
          [42, 60, -30],
          [55, 43, -38],
          [68, 27, -45],
        ].map(([x, y, a], i) => (
          <g key={i}>
            <ellipse cx={x - 10} cy={y - 6} rx="6" ry="14" fill={c} transform={`rotate(${a - 40} ${x - 10} ${y - 6})`} />
            <ellipse cx={x + 9} cy={y + 6} rx="6" ry="14" fill={c} transform={`rotate(${a + 60} ${x + 9} ${y + 6})`} />
          </g>
        ))}
        <ellipse cx="86" cy="9" rx="6" ry="12" fill={c} transform="rotate(40 86 9)" />
      </>
    ),
  },
  {
    id: 'butterfly',
    label: 'Borboleta',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        {[undefined, mirror].map((t, i) => (
          <g key={i} transform={t}>
            <path d="M50 48 C40 20 12 8 8 26 C5 42 24 50 50 50 Z" fill={c} />
            <path d="M50 53 C30 54 14 66 20 80 C26 92 44 80 50 57 Z" fill={c} />
            <circle cx="24" cy="30" r="5" fill={LIGHT} />
            <path d="M48 30 C46 22 42 14 36 10" stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </g>
        ))}
        <ellipse cx="50" cy="52" rx="3.5" ry="20" fill={c} />
        <ellipse cx="50" cy="52" rx="3.5" ry="20" fill={DARK} />
      </>
    ),
  },
  {
    id: 'bow',
    label: 'Laço',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        {[undefined, mirror].map((t, i) => (
          <g key={i} transform={t}>
            <path d="M47 52 L32 90 L40 85 L45 93 L52 56 Z" fill={c} />
            <path d="M50 46 C30 20 4 24 8 44 C11 60 34 58 50 50 Z" fill={c} />
            <path d="M46 47 C34 36 20 34 16 42" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        ))}
        <ellipse cx="50" cy="49" rx="8" ry="9" fill={c} />
        <ellipse cx="50" cy="49" rx="8" ry="9" fill={DARK} />
      </>
    ),
  },
  {
    id: 'envelope',
    label: 'Cartinha',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <rect x="8" y="22" width="84" height="58" rx="5" fill={c} />
        <path d="M10 26 L50 56 L90 26" stroke={DARK} strokeWidth="3.5" fill="none" strokeLinejoin="round" />
        <path d="M10 78 L38 50 M90 78 L62 50" stroke={DARK} strokeWidth="2.5" fill="none" />
        <path d={HEART} fill={LIGHT} transform="translate(40 46) scale(.2)" />
      </>
    ),
  },
  {
    id: 'ring',
    label: 'Anel',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <circle cx="50" cy="64" r="25" fill="none" stroke={c} strokeWidth="7" />
        <polygon points="36,30 50,14 64,30 50,46" fill={c} />
        <path d="M36 30 L64 30 M50 14 L44 30 L50 46 L56 30 Z" stroke={LIGHT} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d={sparkle(80, 18, 8)} fill={c} />
      </>
    ),
  },
  {
    id: 'crown',
    label: 'Coroa',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <path d="M12 74 L16 30 L35 52 L50 20 L65 52 L84 30 L88 74 Z" fill={c} strokeLinejoin="round" stroke={c} strokeWidth="3" />
        <rect x="11" y="76" width="78" height="11" rx="3" fill={c} />
        {[
          [16, 28],
          [50, 17],
          [84, 28],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="5" fill={c} />
        ))}
        <circle cx="50" cy="60" r="5" fill={LIGHT} />
        <circle cx="31" cy="64" r="3.5" fill={DARK} />
        <circle cx="69" cy="64" r="3.5" fill={DARK} />
      </>
    ),
  },
  {
    id: 'infinity',
    label: 'Infinito',
    vw: 100,
    vh: 56,
    draw: (c) => (
      <path
        d="M50 28 C38 8 8 8 8 28 C8 48 38 48 50 28 C62 8 92 8 92 28 C92 48 62 48 50 28 Z"
        fill="none"
        stroke={c}
        strokeWidth="7"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'music',
    label: 'Música',
    vw: 100,
    vh: 100,
    draw: (c) => (
      <>
        <ellipse cx="29" cy="76" rx="13" ry="9.5" transform="rotate(-20 29 76)" fill={c} />
        <ellipse cx="73" cy="66" rx="13" ry="9.5" transform="rotate(-20 73 66)" fill={c} />
        <path d="M40 74 L40 24 M84 64 L84 14" stroke={c} strokeWidth="5" />
        <polygon points="37.5,22 86.5,11 86.5,25 37.5,36" fill={c} />
      </>
    ),
  },
  word('teamo', 'te amo', 150),
  word('nos', 'nós', 92),
  word('sempre', 'para sempre', 256),
  word('5anos', '5 anos', 150),
  word('euvoce', 'eu & você', 207),
  word('data', '11 · 12 · 2021', 217, 'Cormorant Garamond', 44, 46),
]

export const STICKER_COLORS = ['#d9b36c', '#c8102e', '#f2c6cf', '#f4ede1', '#ffffff', '#8fb3d9', '#9cc5a1', '#b48ad6', '#1b1b1b']
export const DEFAULT_STICKER_COLOR = STICKER_COLORS[0]

const byId = new Map(STICKERS.map((s) => [s.id, s]))

export function stickerDef(name: string): StickerDef {
  return byId.get(name) ?? STICKERS[0]
}

/** proporção largura / altura do adesivo */
export function stickerAspect(name: string): number {
  const d = stickerDef(name)
  return d.vw / d.vh
}

export function StickerSvg({ name, color, flip }: { name: string; color: string; flip?: boolean }) {
  const d = stickerDef(name)
  return (
    <svg
      className="sticker-svg"
      viewBox={`0 0 ${d.vw} ${d.vh}`}
      preserveAspectRatio="xMidYMid meet"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={d.label}
    >
      {d.draw(color)}
    </svg>
  )
}
