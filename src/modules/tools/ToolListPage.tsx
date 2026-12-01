import { useState } from 'react'
import { Link } from 'react-router'
import { EMPTY_LIST_FILTER, ListSearchBar, listFilterOptions, matchesListFilter, type ListFilter } from '../../search/listFilter'
import { modules } from '../../app/modules'
import { DraftBadge } from '../../components/DraftBadge'
import { categoryHeading, pageTitle } from '../../components/headings'
import { listCard } from '../../components/surfaces'
import { ModuleFavorites } from '../../favorites/ModuleFavorites'
import { usePageTitle } from '../../lib/usePageTitle'
import { filterTools, groupToolsByCategory, toolEntries, toolPath } from './tools'
import type { ToolEntry } from './schema'
import { TopicTags } from '../../components/TopicTags'
import { ModuleHidden } from '../../hidden/ModuleHidden'
import { useListVisibility, visibilityOf } from '../../hidden/visibility'
import { ModeNotice } from '../modes/ModeNotice'
import type { ModeEntry } from '../modes/schema'
import { defaultToolAddedTimes, isRecentlyAdded, NEW_BADGE_WINDOW_MS } from './recentTools'

interface ToolListPageProps {
  /** Für Tests überschreibbar */
  entries?: ToolEntry[]
  /** Tool-id → Zeitpunkt des Hinzufügens (ms) */
  addedTimes?: Readonly<Record<string, number>>
  now?: number
  modes?: readonly ModeEntry[]
  hiddenIds?: ReadonlySet<string>
  initialQuery?: string
  initialFilter?: ListFilter
  initialFiltersOpen?: boolean
}

export function ToolListPage({
  entries = toolEntries,
  addedTimes = defaultToolAddedTimes,
  now,
  modes,
  hiddenIds,
  initialQuery = '',
  initialFilter = EMPTY_LIST_FILTER,
  initialFiltersOpen = false,
}: ToolListPageProps) {
  usePageTitle(modules.tools.title)
  const [query, setQuery] = useState(initialQuery)
  const [filter, setFilter] = useState<ListFilter>(initialFilter)
  const state = useListVisibility({ hiddenIds, modes })
  const shown = entries.filter((entry) => visibilityOf(entry, state) === 'visible')
  const visible = filterTools(shown, query).filter((entry) => matchesListFilter(entry, filter))
  const searching = query.trim() !== '' || filter.categories.length + filter.tags.length > 0
  const modeHiddenCount = entries.filter((entry) => visibilityOf(entry, state) === 'mode').length
  // Zeitpunkt einmal beim Öffnen der Seite festhalten, damit die Liste beim Tippen nicht springt
  const [openedAt] = useState(() => Date.now())
  // Letzte Stunde: gelber Rahmen und Übersicht oben; eine Woche lang „Neu“ vor dem Namen
  const isNew = (id: string) => isRecentlyAdded(id, addedTimes, now ?? openedAt)
  const hasNewBadge = (id: string) => isRecentlyAdded(id, addedTimes, now ?? openedAt, NEW_BADGE_WINDOW_MS)
  const newTools = shown.filter((entry) => isNew(entry.id))
  return (
    <>
      <h1 className={pageTitle}>{modules.tools.title}</h1>
      <ModeNotice modes={state.modes} hiddenCount={modeHiddenCount} noun="Tools" listTitle={modules.tools.title} />
      {newTools.length > 0 && (
        <section
          aria-label="Neue Tools der letzten Stunde"
          className="mt-3 rounded-2xl border-4 border-bar-stripe bg-surface/95 p-4 shadow-xl shadow-black/40"
        >
          <p className="flex justify-center">
            <NewBadge />
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {newTools.map((entry) => (
              <li key={entry.id}>
                <Link
                  to={toolPath(entry.id)}
                  className="inline-flex min-h-12 items-center rounded-xl border-2 border-bar-stripe px-3 py-2 text-base font-semibold"
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!searching && <ModuleFavorites moduleTitle={modules.tools.title} />}
      {shown.length === 0 ? (
        <p className="mt-2 text-muted">
          {entries.length === 0 ? 'Noch keine Tools vorhanden.' : 'Alle Tools sind ausgeblendet.'}
        </p>
      ) : (
        <>
          <ListSearchBar
            id="tool-filter"
            label="Tools filtern"
            placeholder="Tool filtern …"
            query={query}
            onQueryChange={setQuery}
            filter={filter}
            onFilterChange={setFilter}
            options={listFilterOptions(shown, groupToolsByCategory)}
            initialOpen={initialFiltersOpen}
          />
          <p className="mt-2 text-base text-muted" aria-live="polite">
            {visible.length} von {shown.length} Tools
          </p>
          {visible.length === 0 && <p className="mt-4">Keine Tools gefunden.</p>}
        </>
      )}
      {groupToolsByCategory(visible).map((group) => (
          <section key={group.category} className="mt-5">
            <h2 className={categoryHeading}>{group.category}</h2>
            <ul className={`mt-2 ${listCard}`}>
              {group.entries.map((entry) => (
                <li
                  key={entry.id}
                  data-new={isNew(entry.id) || undefined}
                  // Neue Tools gelb umrandet, damit sie beim Prüfen schnell auffallen
                  className={`flex items-center ${isNew(entry.id) ? 'rounded-2xl border-4 border-bar-stripe' : ''}`}
                >
                  <Link to={toolPath(entry.id)} className="flex min-h-16 flex-1 items-center gap-3 px-4 py-3">
                    <span>
                      <span className="block text-lg font-semibold">
                        {hasNewBadge(entry.id) && (
                          <span className="mr-2 align-middle">
                            <NewBadge />
                          </span>
                        )}
                        {entry.title}
                      </span>
                      <span className="block text-base text-muted">{entry.summary}</span>
                      {/* „Ungeprüft“ unter der Beschreibung, damit rechts nur die Tags stehen */}
                      {entry.status === 'draft' && (
                        <span className="mt-1.5 block">
                          <DraftBadge variant="inline" />
                        </span>
                      )}
                    </span>
                  </Link>
                  {/* Rechte Spalte: die Themen-Tags untereinander, neben dem Link (jeder Tag führt zur Themen-Übersicht) */}
                  <span className="shrink-0 py-3 pr-4">
                    <TopicTags tags={entry.tags} stacked linked />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      <ModuleHidden moduleTitle={modules.tools.title} state={state} />
    </>
  )
}

function NewBadge() {
  return (
    <span className="inline-flex items-center rounded-md bg-bar-stripe px-2 py-0.5 text-sm font-bold text-black">Neu</span>
  )
}
