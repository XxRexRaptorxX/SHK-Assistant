import { useState } from 'react'
import { Link } from 'react-router'
import { modules } from '../../app/modules'
import { DraftBadge } from '../../components/DraftBadge'
import { ModuleFavorites } from '../../favorites/ModuleFavorites'
import { EMPTY_LIST_FILTER, ListSearchBar, listFilterOptions, matchesListFilter, type ListFilter } from '../../search/listFilter'
import { usePageTitle } from '../../lib/usePageTitle'
import {
  filterFormulas,
  formulaEntries,
  formulaPath,
  groupFormulasByCategory,
  rearrangedIds,
} from './formulas'
import { CollapsibleGroups } from '../../components/CollapsibleGroups'
import { useSettings } from '../../settings/settings'
import { formulaGroups, type CollapsedGroups } from '../../lib/collapsedGroups'
import { FormulaTitle } from './FormulaTitle'
import { FormulaMath, plainSymbol } from './FormulaMath'
import { renderSymbol } from './SymbolText'
import type { FormulaEntry } from './schema'
import { pageTitle } from '../../components/headings'
import { ModuleHidden } from '../../hidden/ModuleHidden'
import { useListVisibility, visibilityOf } from '../../hidden/visibility'
import { ModeNotice } from '../modes/ModeNotice'
import type { ModeEntry } from '../modes/schema'
import { defaultAddedTimes, isRecentlyAdded, recentFrame } from '../../content/recentlyAdded'
import { SwipeFavorite } from '../../favorites/SwipeFavorite'

/** Formel grau unter dem Namen, in Bruchschreibweise wie auf der Detailseite */
export function FormulaPreview({ entry }: { entry: FormulaEntry }) {
  // Ohne Ausdruck (Entwurf) oder bei ausgeblendeter Formel nichts anzeigen
  if (entry.expression === '' || entry.hideFormula || !entry.result) return null
  return (
    <span data-formula-preview className="mt-1 block py-0.5 text-base font-normal text-muted">
      {renderSymbol(plainSymbol(entry.result.label ?? entry.result.symbol))} = <FormulaMath formula={entry} plain />
    </span>
  )
}

interface FormulaListPageProps {
  /** Für Tests überschreibbar */
  entries?: FormulaEntry[]
  /** Formel-id → Zeitpunkt des Hinzufügens (ms) */
  addedTimes?: Readonly<Record<string, number>>
  now?: number
  initialQuery?: string
  hiddenIds?: ReadonlySet<string>
  modes?: readonly ModeEntry[]
  initialFilter?: ListFilter
  initialFiltersOpen?: boolean
  /** Für Tests: Kategorien eingeklappt statt Einstellung */
  collapseCategories?: boolean
  /** Für Tests: gemerkte Zustände statt Gerätespeicher */
  collapsedGroups?: CollapsedGroups
}

export function FormulaListPage({
  entries = formulaEntries,
  addedTimes = defaultAddedTimes,
  now,
  initialQuery = '',
  hiddenIds,
  modes,
  initialFilter = EMPTY_LIST_FILTER,
  initialFiltersOpen = false,
  collapseCategories,
  collapsedGroups,
}: FormulaListPageProps) {
  usePageTitle('Formeln')
  const [query, setQuery] = useState(initialQuery)
  const [filter, setFilter] = useState<ListFilter>(initialFilter)
  const state = useListVisibility({ hiddenIds, modes })
  const shown = entries.filter((entry) => visibilityOf(entry, state) === 'visible')
  // Für den Hinweis zählen nur die Formeln, die sonst in der Liste stünden
  const modeHiddenCount = entries.filter(
    (entry) => !rearrangedIds.has(entry.id) && visibilityOf(entry, state) === 'mode',
  ).length
  // Umgestellte Formeln erscheinen erst beim Filtern, sonst würde die Liste unübersichtlich
  const listed = query.trim() === '' ? shown.filter((entry) => !rearrangedIds.has(entry.id)) : shown
  const visible = filterFormulas(listed, query).filter((entry) => matchesListFilter(entry, filter))
  const searching = query.trim() !== '' || filter.categories.length + filter.tags.length > 0
  // Formeln der letzten Stunde gelb umrandet, damit sie beim Prüfen schnell auffallen
  const [openedAt] = useState(() => Date.now())
  const isNew = (id: string) => isRecentlyAdded(id, addedTimes, now ?? openedAt)
  const settings = useSettings()

  return (
    <>
      <h1 className={pageTitle}>Formeln</h1>
      <ModeNotice modes={state.modes} hiddenCount={modeHiddenCount} noun="Formeln" listTitle={modules.formulas.title} />
      {!searching && <ModuleFavorites moduleTitle={modules.formulas.title} />}

      {entries.length === 0 ? (
        <p className="mt-2 text-muted">Noch keine Formeln vorhanden.</p>
      ) : (
        <>
          <ListSearchBar
            id="formula-filter"
            label="Formeln filtern"
            placeholder="Formel filtern …"
            query={query}
            onQueryChange={setQuery}
            filter={filter}
            onFilterChange={setFilter}
            options={listFilterOptions(listed, groupFormulasByCategory)}
            initialOpen={initialFiltersOpen}
          />
          <p className="mt-2 text-base text-muted" aria-live="polite">
            {visible.length} von {listed.length} Formeln
          </p>
          {visible.length === 0 && <p className="mt-4">Keine Formeln gefunden.</p>}

          <CollapsibleGroups
            groups={groupFormulasByCategory(visible)}
            idPrefix="formula-category"
            store={formulaGroups}
            collapseByDefault={collapseCategories ?? settings.collapseFormulaCategories}
            expandAll={searching}
            collapsedGroups={collapsedGroups}
            renderEntry={(entry) => (
              <SwipeFavorite id={entry.id} dataNew={isNew(entry.id)} className={isNew(entry.id) ? recentFrame : ''}>
                <Link to={formulaPath(entry.id)} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      <FormulaTitle entry={entry} />
                    </span>
                    <FormulaPreview entry={entry} />
                  </span>
                  {entry.status === 'draft' && <DraftBadge variant="inline" />}
                </Link>
              </SwipeFavorite>
            )}
          />
          <ModuleHidden moduleTitle={modules.formulas.title} state={state} skip={rearrangedIds} />
        </>
      )}
    </>
  )
}
