import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { modules } from '../app/modules'
import { EntryList, EntryRows } from '../components/EntryList'
import { SearchInput } from '../components/SearchInput'
import { usePageTitle } from '../lib/usePageTitle'
import { errorCodeHitDocuments } from '../modules/errorcodes/errorCodeSearch'
import { useErrorCodes } from '../modules/errorcodes/useErrorCodes'
import { errorCodeSets } from '../modules/errorcodes/errorCodes'
import { isFilterActive, MIN_QUERY_LENGTH, type SearchDocument, type SearchEngine, type SearchFilter } from './search'
import { SearchFilterButton, SearchFilters } from './SearchFilters'
import { getSearchEngine } from './sources'
import { categoryHeading, pageTitle } from '../components/headings'

/** Einzelne Fehlercodes in der globalen Suche; mehr zeigt der Fehlerfinder */
const MAX_CODES = 8

/** Adresse der Suche: #/suche?q=…&bereich=Tools&thema=heizung (Filter mehrfach möglich) */
const MODULE_PARAM = 'bereich'
const TAG_PARAM = 'thema'

export function SearchPage({ engine }: { /** Für Tests überschreibbar */ engine?: SearchEngine }) {
  usePageTitle('Suche')
  const searchEngine = engine ?? getSearchEngine()
  const options = searchEngine.filterOptions
  // Suchbegriff und Filter in der Adresse, damit "Zurück" zur Trefferliste führt
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const moduleParams = params.getAll(MODULE_PARAM).join('\n')
  const tagParams = params.getAll(TAG_PARAM).join('\n')
  // Unbekannte Werte (z. B. alte Links) ignorieren
  const filter = useMemo<SearchFilter>(
    () => ({
      modules: options.modules.filter((module) => moduleParams.split('\n').includes(module)),
      tags: options.tags.filter((tag) => tagParams.split('\n').includes(tag)),
    }),
    [options, moduleParams, tagParams],
  )
  const filterActive = isFilterActive(filter)
  const [filtersOpen, setFiltersOpen] = useState(filterActive)

  const groups = useMemo(() => searchEngine.search(query, filter), [searchEngine, query, filter])
  const tooShort = query.trim().length < MIN_QUERY_LENGTH
  // Fehlercodes werden erst beim Suchen geladen; Themen haben sie nicht
  const withCodes =
    !tooShort &&
    errorCodeSets.length > 0 &&
    filter.tags.length === 0 &&
    (filter.modules.length === 0 || filter.modules.includes(modules.errorCodes.title))
  const errorCodes = useErrorCodes(withCodes)
  const codes = useMemo(
    () =>
      withCodes && errorCodes.status === 'ready'
        ? errorCodeHitDocuments(errorCodes.sets, query, MAX_CODES)
        : { documents: [], total: 0 },
    [withCodes, errorCodes, query],
  )
  const count = groups.reduce((sum, group) => sum + group.results.length, 0) + codes.total

  function update(nextQuery: string, nextFilter: SearchFilter) {
    const next = new URLSearchParams()
    if (nextQuery) next.set('q', nextQuery)
    for (const module of nextFilter.modules) next.append(MODULE_PARAM, module)
    for (const tag of nextFilter.tags) next.append(TAG_PARAM, tag)
    setParams(next, { replace: true })
  }

  const status =
    tooShort && !filterActive
      ? ''
      : count > 0
        ? `${count} ${tooShort ? (count === 1 ? 'Eintrag' : 'Einträge') : 'Treffer'}`
        : `${tooShort ? 'Keine Einträge' : `Keine Treffer für „${query.trim()}“`}${filterActive ? ' mit diesen Filtern' : ''}.`

  return (
    <>
      <h1 className={pageTitle}>Suche</h1>
      <div className="mt-3">
        <SearchInput
          id="global-search"
          label="In allen Modulen suchen"
          value={query}
          onChange={(value) => update(value, filter)}
          placeholder="Begriff, Formel, Checkliste …"
          autoFocus
          trailing={
            <SearchFilterButton
              open={filtersOpen}
              activeCount={filter.modules.length + filter.tags.length}
              onToggle={() => setFiltersOpen((open) => !open)}
            />
          }
        />
      </div>
      {filtersOpen && (
        <SearchFilters
          options={options}
          filter={filter}
          onChange={(next) => update(query, next)}
          tagNote="(nur Tools und Lexikon)"
        />
      )}

      <p className="mt-2 text-base text-muted" aria-live="polite">
        {status}
      </p>

      {/* Mit Ziffer ist meist ein Code gemeint: dann stehen die Codes zuerst */}
      {/\d/.test(query) ? (
        <>
          <CodeHits query={query} {...codes} />
          <EntryList groups={groups} />
        </>
      ) : (
        <>
          <EntryList groups={groups} />
          <CodeHits query={query} {...codes} />
        </>
      )}
    </>
  )
}

function CodeHits({ query, documents, total }: { query: string; documents: SearchDocument[]; total: number }) {
  if (documents.length === 0) return null
  return (
    <section className="mt-5">
      <h2 className={categoryHeading}>Fehlercodes</h2>
      <EntryRows entries={documents} />
      {total > documents.length && (
        <Link
          to={`${modules.errorCodes.path}?${new URLSearchParams({ q: query.trim() })}`}
          className="mt-1 inline-flex min-h-12 items-center font-semibold text-accent underline"
        >
          Alle {total} Treffer im Fehlerfinder zeigen
        </Link>
      )}
    </section>
  )
}
