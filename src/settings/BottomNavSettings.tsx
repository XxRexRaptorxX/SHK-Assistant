import type { ReactNode } from 'react'
import {
  addBottomNavItem,
  BOTTOM_NAV_OPTIONS,
  bottomNavOption,
  DEFAULT_BOTTOM_NAV,
  MAX_BOTTOM_NAV_ITEMS,
  moveBottomNavItem,
  removeBottomNavItem,
  resolveBottomNavIds,
  toStoredBottomNav,
} from '../app/bottomNav'
import { modules, type AppModule } from '../app/modules'
import { secondaryButton } from '../components/buttons'
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon } from '../components/icons'
import { listCard } from '../components/surfaces'

/** Knopf in Handschuh-tauglicher Größe */
const rowButton =
  'flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-page text-ink active:bg-raised disabled:opacity-30'

const navLabel = (module: AppModule) => module.navTitle ?? module.title

function Row({ module, children }: { module: AppModule; children: ReactNode }) {
  const Icon = module.icon
  return (
    <li className="flex min-h-16 items-center gap-2 px-3 py-2">
      {/* Symbol erst ab etwas breiteren Handys, damit die drei Knöpfe Platz haben */}
      <span
        aria-hidden="true"
        className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent min-[400px]:flex"
      >
        <Icon className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{navLabel(module)}</span>
        {module.navTitle && <span className="block text-sm text-muted">{module.title}</span>}
        {module === modules.favorites && (
          <span className="block text-sm text-muted">Erscheint erst, wenn etwas gemerkt ist.</span>
        )}
      </span>
      {children}
    </li>
  )
}

function ListTitle({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 mb-2 px-1 text-sm font-bold tracking-wider text-ink uppercase drop-shadow-md first:mt-0">{children}</h3>
}

/** Auswahl und Reihenfolge der Bereiche in der unteren Leiste */
export function BottomNavSettings({ stored, onChange }: {
  /** Gespeicherte ids (leer = Standard) */
  stored: readonly string[]
  onChange: (stored: string[]) => void
}) {
  const ids = resolveBottomNavIds(stored)
  const others = BOTTOM_NAV_OPTIONS.filter((option) => !ids.includes(option.id))
  const full = ids.length >= MAX_BOTTOM_NAV_ITEMS
  const isDefault = toStoredBottomNav(ids).length === 0
  const set = (next: string[]) => onChange(toStoredBottomNav(next))

  return (
    <>
      <p className="mb-3 text-base text-muted">
        Welche Bereiche unten in der Leiste stehen und in welcher Reihenfolge. Suche, Favoriten und Einstellungen
        bleiben oben in der Kopfzeile erreichbar.
      </p>
      <ListTitle>
        In der Leiste ({ids.length} von {MAX_BOTTOM_NAV_ITEMS})
      </ListTitle>
      <ol aria-label="In der Fußleiste" className={listCard}>
        {ids.map((id, index) => {
          const module = bottomNavOption(id)?.module
          if (!module) return null
          const label = navLabel(module)
          return (
            <Row key={id} module={module}>
              <button
                type="button"
                aria-label={`${label} nach oben`}
                disabled={index === 0}
                onClick={() => set(moveBottomNavItem(ids, id, -1))}
                className={rowButton}
              >
                <ChevronUpIcon className="size-6" />
              </button>
              <button
                type="button"
                aria-label={`${label} nach unten`}
                disabled={index === ids.length - 1}
                onClick={() => set(moveBottomNavItem(ids, id, 1))}
                className={rowButton}
              >
                <ChevronDownIcon className="size-6" />
              </button>
              <button
                type="button"
                aria-label={`${label} aus der Leiste nehmen`}
                disabled={ids.length === 1}
                onClick={() => set(removeBottomNavItem(ids, id))}
                className={rowButton}
              >
                <MinusIcon className="size-6" />
              </button>
            </Row>
          )
        })}
      </ol>
      <ListTitle>Weitere Bereiche</ListTitle>
      {full && (
        <p className="mb-2 px-1 text-base text-muted">
          Die Leiste ist voll. Mehr als {MAX_BOTTOM_NAV_ITEMS} Bereiche passen nicht lesbar nebeneinander.
        </p>
      )}
      {others.length > 0 ? (
        <ul aria-label="Nicht in der Fußleiste" className={listCard}>
          {others.map(({ id, module }) => (
            <Row key={id} module={module}>
              <button
                type="button"
                aria-label={`${navLabel(module)} zur Leiste hinzufügen`}
                disabled={full}
                onClick={() => set(addBottomNavItem(ids, id))}
                className={rowButton}
              >
                <PlusIcon className="size-6" />
              </button>
            </Row>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-base text-muted">Alle Bereiche stehen in der Leiste.</p>
      )}
      <button type="button" className={`${secondaryButton} mt-4 w-full`} disabled={isDefault} onClick={() => onChange([])}>
        Standard wiederherstellen
      </button>
      <span className="mt-2 inline-block rounded-full bg-raised px-2.5 py-0.5 text-sm font-semibold text-muted">
        Standard: {DEFAULT_BOTTOM_NAV.flatMap((id) => {
          const module = bottomNavOption(id)?.module
          return module ? [navLabel(module)] : []
        }).join(', ')}
      </span>
    </>
  )
}
