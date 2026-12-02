import { useState } from 'react'
import { Link } from 'react-router'
import { EMPTY_LIST_FILTER, ListSearchBar, listFilterOptions, matchesListFilter, type ListFilter } from '../../search/listFilter'
import { modules } from '../../app/modules'
import { DraftBadge } from '../../components/DraftBadge'
import { CollapsibleGroups } from '../../components/CollapsibleGroups'
import { pageTitle } from '../../components/headings'
import { toolGroups, type CollapsedGroups } from '../../lib/collapsedGroups'
import { useSettings } from '../../settings/settings'
import { ModuleFavorites } from '../../favorites/ModuleFavorites'
import { usePageTitle } from '../../lib/usePageTitle'
import { filterTools, groupToolsByCategory, toolEntries, toolPath } from './tools'
import type { ToolEntry } from './schema'
import { TopicTags } from '../../components/TopicTags'
import { ModuleHidden } from '../../hidden/ModuleHidden'
import { useListVisibility, visibilityOf } from '../../hidden/visibility'
import { ModeNotice } from '../modes/ModeNotice'
import type { ModeEntry } from '../modes/schema'
import { defaultAddedTimes, isRecentlyAdded, NEW_BADGE_WINDOW_MS, recentFrame } from '../../content/recentlyAdded'
import { SwipeFavorite } from '../../favorites/SwipeFavorite'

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
  /** Für Tests: Kategorien eingeklappt statt Einstellung */
  collapseCategories?: boolean
  /** Für Tests: gemerkte Zustände statt Gerätespeicher */
  collapsedGroups?: CollapsedGroups
}

export function ToolListPage({
  entries = toolEntries,
  addedTimes = defaultAddedTimes,
  now,
  modes,
  hiddenIds,
  initialQuery = '',
  initialFilter = EMPTY_LIST_FILTER,
  initialFiltersOpen = false,
  collapseCategories,
  collapsedGroups,
}: ToolListPageProps) {
  usePageTitle(modules.tools.title)
  const settings = useSettings()
  const [query, setQuery] = useState(initialQuery)
  const [filter, setFilter] = useState<ListFilter>(initialFilter)
  const state = useListVisibility({ hiddenIds, modes })
  const shown = entries.filter((entry) => visibilityOf(entry, state) === 'visible')
  const visible = filterTools(shown, query).filter((entry) => matchesListFilter(entry, filter))
  const searching = query.trim() !== '' || filter.categories.length + filter.tags.length > 0
  const modeHiddenCount = entries.filter((entry) => visibilityOf(entry, state) === 'mode').length
  // Zeitpunkt einmal beim Öffnen der Seite festhalten, damit die Liste beim Tippen nicht springt
  const [openedAt] = useState(() => Date.now())
  // Letzte Stunde: gelber Rahmen; eine Woche lang „Neu“ in der Zeile mit „Ungeprüft“
  const isNew = (id: string) => isRecentlyAdded(id, addedTimes, now ?? openedAt)
  const hasNewBadge = (id: string) => isRecentlyAdded(id, addedTimes, now ?? openedAt, NEW_BADGE_WINDOW_MS)
  return (
    <>
      <h1 className={pageTitle}>{modules.tools.title}</h1>
      <ModeNotice modes={state.modes} hiddenCount={modeHiddenCount} noun="Tools" listTitle={modules.tools.title} />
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
      <CollapsibleGroups
        groups={groupToolsByCategory(visible)}
        idPrefix="tool-category"
        store={toolGroups}
        collapseByDefault={collapseCategories ?? settings.collapseToolCategories}
        expandAll={searching}
        collapsedGroups={collapsedGroups}
        renderEntry={(entry) => (
          <SwipeFavorite
            id={entry.id}
            dataNew={isNew(entry.id)}
            // Neue Tools gelb umrandet, damit sie beim Prüfen schnell auffallen
            className={isNew(entry.id) ? recentFrame : ''}
            rowClassName="flex items-center"
          >
            <Link to={toolPath(entry.id)} className="flex min-h-16 flex-1 items-center gap-3 px-4 py-3">
              <span>
                <span className="block text-lg font-semibold">{entry.title}</span>
                <span className="block text-base text-muted">{entry.summary}</span>
                {/* „Neu“ (links) und „Ungeprüft“ unter der Beschreibung, damit rechts nur die Tags stehen */}
                {(hasNewBadge(entry.id) || entry.status === 'draft') && (
                  <span className="mt-1.5 flex flex-wrap items-center gap-2">
                    {hasNewBadge(entry.id) && <NewBadge />}
                    {entry.status === 'draft' && <DraftBadge variant="inline" />}
                  </span>
                )}
              </span>
            </Link>
            {/* Rechte Spalte: die Themen-Tags untereinander, neben dem Link (jeder Tag führt zur Themen-Übersicht) */}
            <span className="shrink-0 py-3 pr-4">
              <TopicTags tags={entry.tags} stacked linked />
            </span>
          </SwipeFavorite>
        )}
      />
      <ModuleHidden moduleTitle={modules.tools.title} state={state} />
    </>
  )
}

function NewBadge() {
  return (
    <span className="inline-flex items-center rounded-md bg-bar-stripe px-2 py-0.5 text-sm font-bold text-black">Neu</span>
  )
}
