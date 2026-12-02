import { useRef, useState, type PointerEvent, type ReactNode, type MouseEvent } from 'react'
import { StarIcon } from '../components/icons'
import { toggleFavoriteInStore, useFavorites } from './favoritesStore'

// Zeile einer Übersicht, die man nach rechts schieben kann, um sie zu den Favoriten hinzuzufügen
// oder daraus zu entfernen. Der Stern auf der Detailseite bleibt der Weg ohne Wischen.

/** Ab dieser Strecke (px) schaltet das Loslassen den Favoriten um */
export const SWIPE_THRESHOLD = 80
/** Weiter lässt sich die Zeile nicht schieben */
const MAX_OFFSET = 140
/** Erst ab dieser Bewegung wird entschieden, ob gewischt oder gescrollt wird */
const INTENT_DISTANCE = 10

/**
 * Was eine Bewegung bedeutet: noch offen, Wischen (nach rechts, überwiegend waagerecht)
 * oder Scrollen bzw. Wischen nach links (dann bleibt die Zeile stehen).
 */
export function swipeIntent(dx: number, dy: number): 'pending' | 'swipe' | 'scroll' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < INTENT_DISTANCE) return 'pending'
  return dx > 0 && Math.abs(dx) >= Math.abs(dy) ? 'swipe' : 'scroll'
}

/** Verschiebung der Zeile für eine Bewegung, begrenzt auf 0 … MAX_OFFSET */
export const swipeOffset = (dx: number) => Math.min(Math.max(dx, 0), MAX_OFFSET)

type Gesture ={ pointerId: number; startX: number; startY: number; mode: 'pending' | 'swipe' | 'scroll' }

interface SwipeFavoriteProps {
  /** id des Eintrags, wie bei den Favoriten gespeichert */
  id: string
  /** Klassen des Listeneintrags (li), z. B. Rahmen für neue Einträge */
  className?: string
  /** Klassen der verschiebbaren Zeile, z. B. "flex items-center" */
  rowClassName?: string
  /** Weitere Attribute am li, z. B. data-new */
  dataNew?: boolean
  children: ReactNode
}

export function SwipeFavorite({ id, className = '', rowClassName = '', dataNew, children }: SwipeFavoriteProps) {
  const state = useFavorites()
  const ready = state.status === 'ready'
  const active = ready && state.favorites.some((favorite) => favorite.id === id)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  const latestOffset = useRef(0)
  // Nach einem Wischen darf der Link nicht zusätzlich öffnen
  const suppressClick = useRef(false)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || (event.pointerType === 'mouse' && event.button !== 0)) return
    gesture.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, mode: 'pending' }
    suppressClick.current = false
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId || current.mode === 'scroll') return
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (current.mode === 'pending') {
      const intent = swipeIntent(dx, dy)
      if (intent !== 'swipe') {
        current.mode = intent
        return
      }
      current.mode = 'swipe'
      setDragging(true)
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }
    suppressClick.current = true
    latestOffset.current = swipeOffset(dx)
    setOffset(latestOffset.current)
  }

  const finish = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    gesture.current = null
    // Aus der Ref: bei schnellem Wischen ist der State beim Loslassen noch nicht neu gerendert
    if (current.mode === 'swipe' && !cancelled && latestOffset.current >= SWIPE_THRESHOLD) void toggleFavoriteInStore(id)
    latestOffset.current = 0
    setDragging(false)
    setOffset(0)
  }

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return
    suppressClick.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  const armed = offset >= SWIPE_THRESHOLD
  const hint = active ? 'Entfernen' : 'Favorit'

  return (
    <li data-new={dataNew || undefined} className={`relative overflow-hidden ${className}`} data-favorite={active || undefined}>
      {/* Hinter der Zeile: gelbe Fläche mit Stern, sichtbar beim Schieben */}
      {offset > 0 && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center gap-2 pl-4 font-bold text-black ${armed ? 'bg-bar-stripe' : 'bg-bar-stripe/60'}`}
        >
          <StarIcon className="size-7" fill={active === armed ? 'none' : 'currentColor'} />
          <span>{hint}</span>
        </div>
      )}
      <div
        // Deckend nur beim Schieben, sonst wirkt die Karte darunter wie bisher
        // select-none: mit der Maus ziehen soll schieben, nicht Text markieren
        className={`relative touch-pan-y select-none ${offset > 0 ? 'bg-surface' : ''} ${dragging ? '' : 'transition-transform duration-200 motion-reduce:transition-none'} ${rowClassName}`}
        style={offset > 0 ? { transform: `translateX(${offset}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finish(event, false)}
        onPointerCancel={(event) => finish(event, true)}
        onClickCapture={onClickCapture}
        // Bilder und Links nicht als Datei ziehen, wenn mit der Maus geschoben wird
        onDragStart={(event) => event.preventDefault()}
      >
        {children}
      </div>
    </li>
  )
}
