import { Link, useSearchParams } from 'react-router'
import { modules } from '../../app/modules'
import { BackLink } from '../../components/ContentPage'
import { DraftBadge } from '../../components/DraftBadge'
import { EntryRows, groupInOrder } from '../../components/EntryList'
import { categoryHeading, pageTitle } from '../../components/headings'
import { SearchInput } from '../../components/SearchInput'
import { listCard } from '../../components/surfaces'
import { useFavoriteIds } from '../../favorites/favoritesStore'
import { ModuleFavorites } from '../../favorites/ModuleFavorites'
import { SwipeFavorite } from '../../favorites/SwipeFavorite'
import { useFavoriteIndex } from '../../favorites/useFavoriteIndex'
import { usePageTitle } from '../../lib/usePageTitle'
import {
  ERROR_CODES_PATH,
  errorCodeSets,
  errorCodeSetPath,
  filterSets,
  MANUFACTURER_PARAM,
  setSubtitle,
} from './errorCodes'
import { errorCodeHitDocuments } from './errorCodeSearch'
import type { ErrorCodeSetEntry } from './schema'
import type { ErrorCodeSetSummary } from './summary'
import { useErrorCodes } from './useErrorCodes'

const QUERY_PARAM = 'q'
const MAX_HITS = 50

interface ErrorCodeListPageProps {
  /** Für Tests überschreibbar */
  sets?: ErrorCodeSetSummary[]
  loadedSets?: ErrorCodeSetEntry[]
}

/**
 * Fehlerfinder: Hersteller → Gerät → Code. Die Suche findet Geräte und Codes;
 * Codetreffer stehen immer mit ihrem Gerät da, weil Codes nur je Gerätereihe gelten.
 */
export function ErrorCodeListPage({ sets = errorCodeSets, loadedSets }: ErrorCodeListPageProps) {
  const [params, setParams] = useSearchParams()
  const query = params.get(QUERY_PARAM) ?? ''
  const searching = query.trim() !== ''
  const manufacturers = groupInOrder(sets, (set) => set.manufacturer)
  // Unbekannter Hersteller (alter Link): Übersicht zeigen
  const selected = manufacturers.find((group) => group.key === params.get(MANUFACTURER_PARAM))
  const title = selected?.key ?? modules.errorCodes.title
  usePageTitle(selected ? `${selected.key} – ${modules.errorCodes.title}` : title)

  const state = useErrorCodes(searching && loadedSets === undefined)
  const all = loadedSets ?? (state.status === 'ready' ? state.sets : undefined)

  // Suchbegriff in der Adresse, damit „Zurück“ zur Trefferliste führt
  const changeQuery = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(QUERY_PARAM, value)
    else next.delete(QUERY_PARAM)
    setParams(next, { replace: true })
  }

  const shown = selected?.items ?? sets

  return (
    <>
      {selected && <BackLink to={ERROR_CODES_PATH} label="Alle Hersteller" />}
      <h1 className={pageTitle}>{title}</h1>
      {sets.length === 0 ? (
        <p className="mt-2 text-muted">Noch keine Fehlercodes vorhanden.</p>
      ) : (
        <>
          <div className="mt-3">
            <SearchInput
              id="error-code-search"
              label="Code oder Gerät suchen"
              value={query}
              onChange={changeQuery}
              placeholder="Code oder Gerät, z. B. F.22 ecoTEC"
            />
          </div>
          {searching ? (
            <SearchResults
              query={query}
              sets={shown}
              loaded={all?.filter((set) => !selected || set.manufacturer === selected.key)}
              failed={state.status === 'failed'}
            />
          ) : selected ? (
            <DeviceList sets={selected.items} />
          ) : (
            <>
              <ErrorCodeFavorites />
              <ManufacturerTiles manufacturers={manufacturers} />
            </>
          )}
        </>
      )}
    </>
  )
}

/** Gemerkte Geräte und einzelne Codes */
function ErrorCodeFavorites() {
  const ids = useFavoriteIds()
  const { index } = useFavoriteIndex(ids)
  return <ModuleFavorites moduleTitle={modules.errorCodes.title} favoriteIds={ids} index={index} />
}

function ManufacturerTiles({ manufacturers }: { manufacturers: { key: string; items: ErrorCodeSetSummary[] }[] }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-2" aria-label="Hersteller">
      {manufacturers.map(({ key, items }) => (
        <li key={key}>
          <Link
            to={`${ERROR_CODES_PATH}?${new URLSearchParams({ [MANUFACTURER_PARAM]: key })}`}
            className={`${listCard} flex h-full min-h-20 flex-col justify-between px-4 py-3`}
          >
            <span className="text-lg leading-tight font-semibold">{key}</span>
            <span className="text-base text-muted">
              {items.length} {items.length === 1 ? 'Gerätereihe' : 'Gerätereihen'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Gerätereihen, gegliedert nach Geräteart */
function DeviceList({ sets }: { sets: readonly ErrorCodeSetSummary[] }) {
  return groupInOrder(sets, (set) => set.deviceType).map((group) => (
    <section key={group.key} className="mt-5">
      <h2 className={categoryHeading}>{group.key}</h2>
      <DeviceRows sets={group.items} />
    </section>
  ))
}

function DeviceRows({ sets, showManufacturer = false }: { sets: readonly ErrorCodeSetSummary[]; showManufacturer?: boolean }) {
  return (
    <ul className={`mt-2 ${listCard}`}>
      {sets.map((set) => {
        const subtitle = setSubtitle(set)
        return (
          <SwipeFavorite key={set.id} id={set.id} rowClassName="flex items-center">
            <Link to={errorCodeSetPath(set.id)} className="flex min-h-14 flex-1 items-center justify-between gap-3 px-4 py-2">
              <span className="min-w-0">
                {showManufacturer && <span className="block text-base text-muted">{set.manufacturer}</span>}
                {set.series.map((series) => (
                  <span key={series} className="block font-semibold">
                    {series}
                  </span>
                ))}
                {subtitle && <span className="block text-base text-muted">{subtitle}</span>}
                {set.status === 'draft' && (
                  <span className="mt-1.5 block">
                    <DraftBadge variant="inline" />
                  </span>
                )}
              </span>
              <span className="shrink-0 text-base text-muted">
                {set.codeCount} {set.codeCount === 1 ? 'Code' : 'Codes'}
              </span>
            </Link>
          </SwipeFavorite>
        )
      })}
    </ul>
  )
}

function SearchResults({
  query,
  sets,
  loaded,
  failed,
}: {
  query: string
  sets: readonly ErrorCodeSetSummary[]
  /** Sätze mit Codes; undefined, solange sie geladen werden */
  loaded: readonly ErrorCodeSetEntry[] | undefined
  failed: boolean
}) {
  const devices = filterSets(sets, query)
  const { documents, total } = errorCodeHitDocuments(loaded ?? [], query, MAX_HITS)
  return (
    <>
      <p className="mt-2 text-base text-muted" aria-live="polite">
        {failed
          ? 'Die Codes konnten nicht geladen werden. Bitte die Seite mit Internetverbindung neu öffnen.'
          : loaded === undefined
            ? 'Codes werden geladen …'
            : devices.length === 0 && total === 0
              ? `Keine Treffer für „${query.trim()}“.`
              : total > documents.length
                ? `${total} Codes gefunden, die ersten ${documents.length} werden gezeigt. Mit dem Gerät dahinter lässt sich die Suche eingrenzen.`
                : `${total} ${total === 1 ? 'Code' : 'Codes'} gefunden`}
      </p>
      {devices.length > 0 && (
        <section className="mt-4">
          <h2 className={categoryHeading}>Geräte</h2>
          <DeviceRows sets={devices} showManufacturer />
        </section>
      )}
      {documents.length > 0 && (
        <section className="mt-5">
          <h2 className={categoryHeading}>Codes</h2>
          <p className="text-base text-muted">
            Derselbe Code bedeutet je Gerät etwas anderes. Immer auf das Gerät über dem Code achten.
          </p>
          {/* Nach Gerät gebündelt, in der Reihenfolge des besten Treffers */}
          {groupInOrder(documents, (document) => document.subtitle ?? '').map((group) => (
            <div key={group.key} className="mt-3">
              <h3 className="text-lg font-semibold">{group.key}</h3>
              <EntryRows entries={group.items.map((document) => ({ ...document, subtitle: undefined }))} />
            </div>
          ))}
        </section>
      )}
    </>
  )
}
