export type Shape = 'rect' | 'rounded' | 'square' | 'circle' | 'heart' | 'polaroid'

export interface TextStyle {
  font: string
  color: string
  /** tamanho em % da largura da página (unidade cqw) */
  size: number
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
}

export interface Caption extends TextStyle {
  text: string
}

export interface PhotoProps {
  path: string
  /** proporção natural da imagem (largura / altura) */
  aspect: number
  shape: Shape
  tape: boolean
  caption: Caption | null
  date: string | null
  /** true enquanto a foto está na posição sugerida (não foi ajustada à mão) */
  auto?: boolean
}

export interface TextProps extends TextStyle {
  text: string
}

interface BaseElement {
  id: string
  page_id: string
  /** centro, em unidades de largura de página (página = 1 x PAGE_H) */
  x: number
  y: number
  w: number
  h: number
  rotation: number
  z: number
  updated_at?: string
  created_at?: string
  /** quem criou o elemento */
  updated_by?: string | null
}

export interface PhotoElement extends BaseElement {
  kind: 'photo'
  props: PhotoProps
}

export interface TextElement extends BaseElement {
  kind: 'text'
  props: TextProps
}

export interface StickerProps {
  /** id do desenho em lib/stickers */
  name: string
  color: string
  flip?: boolean
}

export interface StickerElement extends BaseElement {
  kind: 'sticker'
  props: StickerProps
}

export type AlbumElement = PhotoElement | TextElement | StickerElement

export interface Page {
  id: string
  position: number
  bg_color: string | null
}

export interface AlbumSettings {
  title: string
  subtitle: string
  startDate: string
  pageColor: string
  inkColor: string
  coverColor: string
  ribbonColor: string
  specialTitle: string
  specialMessage: string
  welcomeTitle: string
  welcomeMessage: string
}

export interface Album {
  settings: AlbumSettings
  bow_untied_at: string | null
}

export interface Member {
  user_id: string
  display_name: string
  role: 'owner' | 'partner'
}

export const DEFAULT_SETTINGS: AlbumSettings = {
  title: 'Nosso Álbum',
  subtitle: 'Nickolas & Heloisa',
  startDate: '2021-12-11',
  pageColor: '#151515',
  inkColor: '#f4ede1',
  coverColor: '#5a1726',
  ribbonColor: '#c8102e',
  specialTitle: 'Juntos há',
  specialMessage: 'Cada página daqui é um pedacinho da nossa história. E ela ainda está só começando.',
  welcomeTitle: 'Feliz 5 anos, meu amor',
  welcomeMessage:
    'Fiz este álbum pra guardar as nossas memórias num lugar só nosso. Ele não tem fim: toda vez que a gente completar duas páginas, nasce uma nova. Vamos preencher juntos?',
}

export type ElementPatch = Partial<Pick<AlbumElement, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'z'>> & {
  props?: PhotoProps | TextProps | StickerProps
}
