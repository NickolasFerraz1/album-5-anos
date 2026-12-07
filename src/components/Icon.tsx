import type { CSSProperties } from 'react'

/** Ícones em traço (SVG), sem emojis: renderizam igual em qualquer aparelho. */
const PATHS: Record<string, string> = {
  edit: 'M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  camera: 'M3 8a2 2 0 0 1 2-2h2l2-2.5h6L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  text: 'M5 6V4h14v2 M12 4v16 M9 20h6',
  sticker: 'M4 4h16v9l-7 7H4z M20 13h-5a2 2 0 0 0-2 2v5 M9 9.5h.01 M15 9.5h.01 M9 13.5c1.6 1.4 4.4 1.4 6 0',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  key: 'M8 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M10.8 13.2L20 4 M16.5 7.5l2.5 2.5 M14 10l2 2',
  layout: 'M4 4h7v9H4z M13 4h7v5h-7z M13 11h7v9h-7z M4 15h7v5H4z',
  palette:
    'M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.7-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.8-.5-1.2 0-1 .8-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01 M17 11h.01',
  plus: 'M12 5v14 M5 12h14',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  reset: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5',
  rotateLeft: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5',
  rotateRight: 'M21 12a9 9 0 1 1-3-6.7 M21 4v5h-5',
  arrowLeft: 'M19 12H5 M11 6l-6 6 6 6',
  arrowRight: 'M5 12h14 M13 6l6 6-6 6',
  resize: 'M14 4h6v6 M10 20H4v-6 M20 4l-7 7 M4 20l7-7',
  alignLeft: 'M4 6h16 M4 10h10 M4 14h16 M4 18h10',
  alignCenter: 'M4 6h16 M7 10h10 M4 14h16 M7 18h10',
  alignRight: 'M4 6h16 M10 10h10 M4 14h16 M10 18h10',
  shapeRect: 'M3 6h18v12H3z',
  shapeRounded: 'M7 5h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z',
  shapeSquare: 'M5 5h14v14H5z',
  shapeCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  shapeHeart: 'M12 20s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 5.8-8 11-8 11z',
  shapePolaroid: 'M5 3h14v18H5z M7 5h10v10H7z',
  close: 'M6 6l12 12 M18 6L6 18',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h11',
}

export function Icon({ name, size = 18, style }: { name: keyof typeof PATHS | string; size?: number; style?: CSSProperties }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Coração decorativo (preenchido). */
export function Heart({ size = '1em', style, className }: { size?: number | string; style?: CSSProperties; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={style} aria-hidden>
      <path d="M12 21s-8.5-5.4-8.5-11.4A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 3.2C20.5 15.6 12 21 12 21z" />
    </svg>
  )
}

/** Estrela de 4 pontas decorativa. */
export function Sparkle({ size = '1em' }: { size?: number | string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2c.6 4.8 2.2 6.4 7 7-4.8.6-6.4 2.2-7 7-.6-4.8-2.2-6.4-7-7 4.8-.6 6.4-2.2 7-7z" transform="translate(0 3)" />
    </svg>
  )
}
