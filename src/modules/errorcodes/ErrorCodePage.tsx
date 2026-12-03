import { useEffect, useId, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { secondaryButton } from '../../components/buttons'
import { BackLink, ContentPage } from '../../components/ContentPage'
import { ChevronRightIcon } from '../../components/icons'
import { SearchInput } from '../../components/SearchInput'
import { card, listCard } from '../../components/surfaces'
import { FavoriteButton } from '../../favorites/FavoriteButton'
import { usePageTitle } from '../../lib/usePageTitle'
import { ERROR_CODE_ID_PREFIX } from './constants'
import {
  CODE_PARAM,
  codeLabel,
  ERROR_CODES_PATH,
  errorCodeId,
  filterCodes,
  MANUFACTURER_PARAM,
  setShortTitle,
  SUB_CODE_PARAM,
  type ErrorCode,
} from './errorCodes'
import type { ErrorCodeSetEntry } from './schema'
import { useErrorCodes } from './useErrorCodes'

/** So viele Codes stehen zuerst in der Liste (EMS hat fast 2000) */
const PAGE_SIZE = 100

/** Codes einer Gerätereihe: Liste mit Filter, Einzelheiten zum Aufklappen */
export function ErrorCodePage({ sets }: { /** Für Tests überschreibbar */ sets?: ErrorCodeSetEntry[] }) {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const state = useErrorCodes(sets === undefined)
  const all = sets ?? (state.status === 'ready' ? state.sets : undefined)
  if (all === undefined) {
    return (
      <>
        <BackLink to={ERROR_CODES_PATH} label="Fehlerfinder" />
        <p className="text-muted" role="status">
          {state.status === 'failed'
            ? 'Die Codes konnten nicht geladen werden. Bitte die Seite mit Internetverbindung neu öffnen.'
            : 'Codes werden geladen …'}
        </p>
      </>
    )
  }
  const entry = all.find((candidate) => candidate.id === `${ERROR_CODE_ID_PREFIX}.${slug}`)
  return entry ? <CodeSet key={`${entry.id}?${params}`} entry={entry} /> : <CodeSetNotFound />
}

function CodeSet({ entry }: { entry: ErrorCodeSetEntry }) {
  const [params] = useSearchParams()
  const target = entry.codes.find(
    (code) => code.code === params.get(CODE_PARAM) && (code.subCode ?? '') === (params.get(SUB_CODE_PARAM) ?? ''),
  )
  // Aus Suche oder Favoriten: gleich nach dem Code gefiltert und aufgeklappt
  const [query, setQuery] = useState(target ? codeLabel(target) : '')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const title = setShortTitle(entry)
  const onlyTarget = target !== undefined && query === codeLabel(target)
  const matches = onlyTarget ? [target] : filterCodes(entry.codes, query)

  return (
    <ContentPage
      entry={entry}
      title={`${entry.manufacturer} ${title}`}
      heading={
        <>
          <span className="block text-base font-semibold text-muted">
            {entry.manufacturer} · {entry.deviceType}
          </span>
          <span className="block text-xl leading-snug">{title}</span>
        </>
      }
      back={{
        to: `${ERROR_CODES_PATH}?${new URLSearchParams({ [MANUFACTURER_PARAM]: entry.manufacturer })}`,
        label: entry.manufacturer,
      }}
      actions={<FavoriteButton id={entry.id} title={title} />}
    >
      {/* Zugeklappt, damit der gesuchte Code auf dem Handy ohne langes Scrollen zu sehen ist */}
      <details className={`${card} px-4`}>
        <summary className="min-h-12 cursor-pointer py-3 font-semibold text-accent">Für diese Geräte, Regelung, Hinweise</summary>
        <div className="space-y-3 pb-4">
          <ul className="list-disc pl-5 marker:text-faint">
            {entry.series.map((series) => (
              <li key={series}>{series}</li>
            ))}
          </ul>
          {entry.controller && (
            <p>
              <span className="font-semibold">Regelung:</span> {entry.controller}
            </p>
          )}
          {entry.validity && <p className="text-base text-muted">{entry.validity}</p>}
        </div>
      </details>

      <div className="mt-3 print:hidden">
        <SearchInput
          id="error-code-filter"
          label="Code oder Bedeutung filtern"
          value={query}
          onChange={(value) => {
            setQuery(value)
            setLimit(PAGE_SIZE)
          }}
          placeholder="Code oder Bedeutung …"
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-base text-muted" aria-live="polite">
          {matches.length} von {entry.codes.length} Codes
        </p>
        {query !== '' && (
          <button type="button" className={`${secondaryButton} print:hidden`} onClick={() => setQuery('')}>
            Alle Codes zeigen
          </button>
        )}
      </div>

      {matches.length === 0 ? (
        <p className="mt-4">
          Kein Code gefunden. Steht er nicht in der Anleitung dieses Geräts, hilft der Kundendienst des Herstellers.
        </p>
      ) : (
        <ul className={`mt-2 ${listCard}`}>
          {matches.slice(0, limit).map((code) => (
            <CodeRow
              key={codeLabel(code)}
              code={code}
              id={errorCodeId(entry.id, code)}
              initiallyOpen={matches.length === 1 || code === target}
            />
          ))}
        </ul>
      )}
      {matches.length > limit && (
        <button type="button" className={`${secondaryButton} mt-3 w-full`} onClick={() => setLimit(limit + PAGE_SIZE)}>
          Weitere Codes zeigen ({matches.length - limit})
        </button>
      )}

      <Documents entry={entry} />
    </ContentPage>
  )
}

function CodeRow({ code, id, initiallyOpen }: { code: ErrorCode; id: string; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  const panelId = useId()
  // Bleibt beim Filtern nur dieser Code übrig, klappt er von selbst auf
  const wasInitiallyOpen = useRef(initiallyOpen)
  useEffect(() => {
    if (initiallyOpen && !wasInitiallyOpen.current) setOpen(true)
    wasInitiallyOpen.current = initiallyOpen
  }, [initiallyOpen])

  return (
    <li>
      <div className="flex items-start gap-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 min-w-0 flex-1 items-start gap-2 py-3 pl-3 text-left"
        >
          <ChevronRightIcon
            className={`mt-0.5 size-6 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}
          />
          <span className="min-w-0">
            <span className="block text-xl leading-tight font-bold tabular-nums">{codeLabel(code)}</span>
            <span className="mt-0.5 block [overflow-wrap:anywhere]">{code.meaning}</span>
          </span>
        </button>
        <div className="pt-1 print:hidden">
          <FavoriteButton id={id} title={codeLabel(code)} />
        </div>
      </div>
      <div id={panelId} hidden={!open} className="px-4 pb-4 pl-11">
        {open && <CodeDetails code={code} />}
      </div>
    </li>
  )
}

/** Verhalten, Ursachen in Prüfreihenfolge, Maßnahmen und Seite der Anleitung */
export function CodeDetails({ code }: { code: ErrorCode }) {
  return (
    <div className="space-y-3">
      {code.behavior && (
        <section>
          <h3 className="font-bold">Verhalten</h3>
          <p>{code.behavior}</p>
        </section>
      )}
      {code.causes.length > 0 && (
        <section>
          <h3 className="font-bold">Mögliche Ursachen</h3>
          <ol className="list-decimal space-y-1.5 pl-6 marker:font-semibold">
            {code.causes.map((cause, index) => (
              <li key={index}>
                {cause.text}
                {cause.remedy && <span className="block text-muted">→ {cause.remedy}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {code.remedies.length > 0 && (
        <section>
          <h3 className="font-bold">Maßnahmen</h3>
          <ul className="list-disc space-y-1.5 pl-6 marker:text-faint">
            {code.remedies.map((remedy, index) => (
              <li key={index}>{remedy}</li>
            ))}
          </ul>
        </section>
      )}
      {code.causes.length === 0 && code.remedies.length === 0 && (
        <p className="text-muted">Keine Ursachen oder Maßnahmen erfasst, siehe Anleitung.</p>
      )}
      {code.page && <p className="text-base text-muted">Anleitung S. {code.page}</p>}
    </div>
  )
}

function Documents({ entry }: { entry: ErrorCodeSetEntry }) {
  return (
    <section className="mt-6">
      <h2 className="text-xl font-bold">{entry.documents.length === 1 ? 'Anleitung' : 'Anleitungen'}</h2>
      <ul className={`mt-2 ${listCard}`}>
        {entry.documents.map((document) => (
          <li key={document.url}>
            <a
              href={document.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block min-h-14 px-4 py-2 [overflow-wrap:anywhere]"
            >
              <span className="block font-semibold text-accent underline">{document.title}</span>
              <span className="block text-base text-muted">
                {[document.number, document.edition, document.pages && `S. ${document.pages}`].filter(Boolean).join(' · ')}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CodeSetNotFound() {
  usePageTitle('Gerät nicht gefunden')
  return (
    <>
      <BackLink to={ERROR_CODES_PATH} label="Fehlerfinder" />
      <h1 className="text-2xl font-bold">Gerät nicht gefunden</h1>
      <p className="mt-2 text-muted">Diesen Codesatz gibt es nicht (mehr).</p>
    </>
  )
}
