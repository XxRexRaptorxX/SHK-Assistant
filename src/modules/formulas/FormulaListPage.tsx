import { useState, type ReactNode } from 'react'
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
  groupFormulasBySubcategory,
  rearrangedIds,
} from './formulas'
import { ChevronRightIcon } from '../../components/icons'
import { normalizeForSearch } from '../../lib/text'
import { useSettings } from '../../settings/settings'
import { groupKey, setGroupCollapsed, useCollapsedGroups, type CollapsedGroups } from './collapsedGroups'
import { FormulaTitle } from './FormulaTitle'
import { FormulaMath, plainSymbol } from './FormulaMath'
import { renderSymbol } from './SymbolText'
import type { FormulaEntry } from './schema'
import { categoryHeading, pageTitle } from '../../components/headings'
import { ModuleHidden } from '../../hidden/ModuleHidden'
import { useListVisibility, visibilityOf } from '../../hidden/visibility'
import { listCard } from '../../components/surfaces'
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

/** Überschrift einer Kategorie bzw. Unterkategorie als großer Knopf zum Ein- und Ausklappen */
function GroupToggle({
  collapsed,
  controls,
  count,
  onToggle,
  small = false,
  children,
}: {
  collapsed: boolean
  controls: string
  count: number
  onToggle: () => void
  small?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-expanded={!collapsed}
      aria-controls={controls}
      onClick={onToggle}
      className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-2 rounded-xl px-2 text-left"
    >
      <ChevronRightIcon
        className={`${small ? 'size-5' : 'size-6'} shrink-0 text-muted transition-transform motion-reduce:transition-none ${collapsed ? '' : 'rotate-90'}`}
      />
      <span className="flex-1">{children}</span>
      <span className="text-base font-normal text-muted">{count}</span>
    </button>
  )
}

/** Unterkategorie innerhalb einer Kategorie, kleiner als die Kategorie */
const subgroupHeading = 'px-4 text-lg font-bold'

/** Halbtransparenter Block um eine Kategorie samt Unterkategorien; die Karten darin heben sich davon ab */
const categoryBlock = 'mt-5 rounded-3xl border-[1.5px] border-[color-mix(in_srgb,var(--brand)_75%,black)] bg-surface/50 px-3 pt-2 pb-3 backdrop-blur-sm'

const slugify = (text: string) => normalizeForSearch(text).replace(/[^a-z0-9]+/g, '-')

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
  // Grundzustand: Kategorien laut Einstellung, Unterkategorien aufgeklappt; Angetipptes merkt sich das Gerät
  const settings = useSettings()
  const collapseByDefault = collapseCategories ?? settings.collapseFormulaCategories
  const storedGroups = useCollapsedGroups()
  const groups = collapsedGroups ?? storedGroups
  // Beim Suchen und Filtern sind alle Treffer sichtbar
  const isCollapsed = (key: string, fallback: boolean) => !searching && (groups[key] ?? fallback)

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

          {groupFormulasByCategory(visible).map((group) => {
            const categoryKey = groupKey(group.category)
            const collapsed = isCollapsed(categoryKey, collapseByDefault)
            const panelId = `formula-category-${slugify(group.category)}`
            return (
              <section key={group.category} className={categoryBlock}>
                <h2 className={categoryHeading}>
                  <GroupToggle
                    collapsed={collapsed}
                    controls={panelId}
                    count={group.entries.length}
                    onToggle={() => setGroupCollapsed(categoryKey, !collapsed)}
                  >
                    {group.category}
                  </GroupToggle>
                </h2>
                <div id={panelId} hidden={collapsed}>
                  {groupFormulasBySubcategory(group.entries).map((sub) => {
                    const subKey = sub.subcategory === undefined ? undefined : groupKey(group.category, sub.subcategory)
                    const subCollapsed = subKey !== undefined && isCollapsed(subKey, false)
                    const subPanelId = `${panelId}--${slugify(sub.subcategory ?? '')}`
                    return (
                    // Überschrift und Formeln einer Unterkategorie stehen zusammen in einer Karte
                    <div key={sub.subcategory ?? ''} className={`mt-3 ${listCard}`}>
                      {subKey !== undefined && (
                        <h3 className={subgroupHeading}>
                          <GroupToggle
                            collapsed={subCollapsed}
                            controls={subPanelId}
                            count={sub.entries.length}
                            onToggle={() => setGroupCollapsed(subKey, !subCollapsed)}
                            small
                          >
                            {sub.subcategory}
                          </GroupToggle>
                        </h3>
                      )}
                      <ul id={subPanelId} hidden={subCollapsed} className="divide-y divide-edge">
                        {sub.entries.map((entry) => (
                          <SwipeFavorite
                            key={entry.id}
                            id={entry.id}
                            dataNew={isNew(entry.id)}
                            className={isNew(entry.id) ? recentFrame : ''}
                          >
                            <Link
                              to={formulaPath(entry.id)}
                              className="flex min-h-14 items-center justify-between gap-3 px-4 py-2"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold">
                                  <FormulaTitle entry={entry} />
                                </span>
                                <FormulaPreview entry={entry} />
                              </span>
                              {entry.status === 'draft' && <DraftBadge variant="inline" />}
                            </Link>
                          </SwipeFavorite>
                        ))}
                      </ul>
                    </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
          <ModuleHidden moduleTitle={modules.formulas.title} state={state} skip={rearrangedIds} />
        </>
      )}
    </>
  )
}
