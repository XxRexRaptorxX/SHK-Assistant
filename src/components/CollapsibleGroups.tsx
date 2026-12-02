import { Fragment, type ReactNode } from 'react'
import { groupKey, type CollapsedGroups, type CollapsedGroupsStore } from '../lib/collapsedGroups'
import { normalizeForSearch } from '../lib/text'
import { groupFormulasBySubcategory } from '../modules/formulas/formulas'
import { categoryHeading } from './headings'
import { ChevronRightIcon } from './icons'
import { listCard } from './surfaces'

// Kategorien einer Übersicht (Formeln, Tools) als einklappbare Blöcke mit Unterkategorien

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

/** Unterkategorie innerhalb einer Kategorie, kleiner als die Kategorie; bläulich, damit sie sich von den Einträgen abhebt */
const subgroupHeading = 'bg-brand/25 px-4 text-lg font-bold dark:bg-[color-mix(in_srgb,var(--brand)_40%,black)]/60'

/** Karte ohne eigenen Hintergrund: den hat nur die Liste, damit die Überschrift halb durchscheinend bleibt */
const subgroupCard = listCard.replace('bg-surface/95 ', '')

/** Halbtransparenter Block um eine Kategorie samt Unterkategorien; die Karten darin heben sich davon ab */
const categoryBlock =
  'mt-5 rounded-3xl border-[1.5px] border-[color-mix(in_srgb,var(--brand)_75%,black)] bg-surface/50 px-3 pt-2 pb-3 backdrop-blur-sm'

const slugify = (text: string) => normalizeForSearch(text).replace(/[^a-z0-9]+/g, '-')

interface CollapsibleGroupsProps<T> {
  groups: readonly { category: string; entries: T[] }[]
  /** Anfang der Panel-ids, z. B. "formula-category" */
  idPrefix: string
  /** Merkt sich angetippte Kategorien und Unterkategorien auf dem Gerät */
  store: CollapsedGroupsStore
  /** Grundzustand der Kategorien laut Einstellung; Unterkategorien sind aufgeklappt */
  collapseByDefault: boolean
  /** Beim Suchen und Filtern sind alle Treffer sichtbar */
  expandAll: boolean
  /** Für Tests: gemerkte Zustände statt Gerätespeicher */
  collapsedGroups?: CollapsedGroups
  /** Listeneintrag (li) */
  renderEntry: (entry: T) => ReactNode
}

export function CollapsibleGroups<T extends { id: string; subcategory?: string }>({
  groups,
  idPrefix,
  store,
  collapseByDefault,
  expandAll,
  collapsedGroups,
  renderEntry,
}: CollapsibleGroupsProps<T>) {
  const stored = store.useValue()
  const states = collapsedGroups ?? stored
  const isCollapsed = (key: string, fallback: boolean) => !expandAll && (states[key] ?? fallback)

  return groups.map((group) => {
    const categoryKey = groupKey(group.category)
    const collapsed = isCollapsed(categoryKey, collapseByDefault)
    const panelId = `${idPrefix}-${slugify(group.category)}`
    return (
      <section key={group.category} className={categoryBlock}>
        <h2 className={categoryHeading}>
          <GroupToggle
            collapsed={collapsed}
            controls={panelId}
            count={group.entries.length}
            onToggle={() => store.setCollapsed(categoryKey, !collapsed)}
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
              // Überschrift und Einträge einer Unterkategorie stehen zusammen in einer Karte
              <div key={sub.subcategory ?? ''} className={`mt-3 ${subgroupCard}`}>
                {subKey !== undefined && (
                  <h3 className={subgroupHeading}>
                    <GroupToggle
                      collapsed={subCollapsed}
                      controls={subPanelId}
                      count={sub.entries.length}
                      onToggle={() => store.setCollapsed(subKey, !subCollapsed)}
                      small
                    >
                      {sub.subcategory}
                    </GroupToggle>
                  </h3>
                )}
                <ul id={subPanelId} hidden={subCollapsed} className="divide-y divide-edge bg-surface/95">
                  {sub.entries.map((entry) => (
                    <Fragment key={entry.id}>{renderEntry(entry)}</Fragment>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>
    )
  })
}
