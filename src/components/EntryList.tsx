import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { TopicTags } from './TopicTags'
import type { SearchDocument, SearchGroup } from '../search/search'
import { DraftBadge } from './DraftBadge'
import { categoryHeading } from './headings'
import { listCard } from './surfaces'
import { SwipeFavorite } from '../favorites/SwipeFavorite'

type EntryAction = (entry: SearchDocument) => ReactNode

interface EntryListProps {
  groups: SearchGroup[]
  /** Optionaler Knopf rechts neben jedem Eintrag, z. B. Favoriten-Stern */
  action?: EntryAction
}

/** Einträge aus beliebigen Modulen, gruppiert nach Modul (Suche) */
export function EntryList({ groups, action }: EntryListProps) {
  return groups.map((group) => (
    <section key={group.moduleTitle} className="mt-5">
      <h2 className={categoryHeading}>{group.moduleTitle}</h2>
      <EntryRows entries={group.results} action={action} />
    </section>
  ))
}

const tagged = (entry: SearchDocument) => (entry.tags?.length ?? 0) > 0

/** Einfache Liste von Einträgen mit Titel, Zusatzzeile und optionalem Knopf */
export function EntryRows({
  entries,
  action,
  cardClassName = listCard,
}: {
  entries: readonly SearchDocument[]
  action?: EntryAction
  /** Karte um die Liste, z. B. gelb umrandet beim Favoriten-Block */
  cardClassName?: string
}) {
  return (
    <ul className={`mt-2 ${cardClassName}`}>
      {entries.map((entry) => (
        // Nach rechts schieben: zu den Favoriten hinzufügen oder daraus entfernen
        <SwipeFavorite key={entry.id} id={entry.id} rowClassName="flex items-center gap-1">
          <Link to={entry.path} className="flex min-h-14 flex-1 items-center justify-between gap-3 px-4 py-2">
            <span>
              <span className="block font-semibold">{entry.title}</span>
              {entry.subtitle && <span className="block text-base text-muted">{entry.subtitle}</span>}
              {/* Mit Tags wie in der Tool-Liste: „Ungeprüft“ unter dem Text, rechts nur die Tags */}
              {entry.status === 'draft' && tagged(entry) && (
                <span className="mt-1.5 block">
                  <DraftBadge variant="inline" />
                </span>
              )}
            </span>
            {entry.status === 'draft' && !tagged(entry) && (
              <span className="flex shrink-0 flex-col items-end gap-1.5">
                <DraftBadge variant="inline" />
              </span>
            )}
          </Link>
          {/* Tags neben dem Link, nicht darin: jeder Tag führt zur Themen-Übersicht */}
          {tagged(entry) && (
            <span className="shrink-0 py-2 pr-4">
              <TopicTags tags={entry.tags!} stacked linked />
            </span>
          )}
          {action?.(entry)}
        </SwipeFavorite>
      ))}
    </ul>
  )
}

/** Gruppiert in der Reihenfolge des ersten Auftretens */
export function groupInOrder<T>(items: readonly T[], key: (item: T) => string): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const name = key(item)
    groups.set(name, [...(groups.get(name) ?? []), item])
  }
  return [...groups.entries()].map(([name, grouped]) => ({ key: name, items: grouped }))
}

/** Gruppiert nach Modul in der Reihenfolge des ersten Auftretens */
export function groupByModule(entries: readonly SearchDocument[]): SearchGroup[] {
  return groupInOrder(entries, (entry) => entry.moduleTitle).map((group) => ({
    moduleTitle: group.key,
    results: group.items,
  }))
}
