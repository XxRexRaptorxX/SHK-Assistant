import { modules } from '../../app/modules'
import type { SearchDocument } from '../../search/search'
import {
  codeLabel,
  errorCodeId,
  errorCodePath,
  errorCodeSets,
  errorCodeSetPath,
  searchErrorCodes,
  setShortTitle,
  setSubtitle,
  type ErrorCodeHit,
} from './errorCodes'
import type { ErrorCodeSetEntry } from './schema'
import type { ErrorCodeSetSummary } from './summary'

/** Geräte (Codesätze) für die globale Suche und die Favoriten */
export function errorCodeSetSearchDocuments(sets: readonly ErrorCodeSetSummary[] = errorCodeSets): SearchDocument[] {
  return sets.map((set) => ({
    id: set.id,
    moduleTitle: modules.errorCodes.title,
    group: set.manufacturer,
    title: `${set.manufacturer}: ${setShortTitle(set)}`,
    subtitle: setSubtitle(set) || set.deviceType,
    keywords: [set.manufacturer, ...set.series],
    text: `Fehlercodes Störungscodes ${set.deviceType} ${set.controller}`,
    path: errorCodeSetPath(set.id),
    status: set.status,
  }))
}

/** Einzelner Code als Eintrag für Trefferlisten; das Gerät steht immer dabei */
export function errorCodeDocument({ set, code }: ErrorCodeHit): SearchDocument {
  return {
    id: errorCodeId(set.id, code),
    moduleTitle: modules.errorCodes.title,
    group: set.manufacturer,
    title: `${codeLabel(code)}: ${code.meaning}`,
    subtitle: [`${set.manufacturer} ${setShortTitle(set)}`, set.controller].filter((part) => part !== '').join(' · '),
    keywords: [],
    text: '',
    path: errorCodePath(set.id, code),
    status: set.status,
  }
}

/** Gemerkte einzelne Codes; Sätze, die es in dieser Edition nicht gibt, fallen weg */
export function errorCodeDocumentsById(sets: readonly ErrorCodeSetEntry[], ids: ReadonlySet<string>): SearchDocument[] {
  return sets.flatMap((set) =>
    set.codes.filter((code) => ids.has(errorCodeId(set.id, code))).map((code) => errorCodeDocument({ set, code })),
  )
}

/** Treffer unter den Codes für die globale Suche, begrenzt */
export function errorCodeHitDocuments(sets: readonly ErrorCodeSetEntry[], query: string, limit: number) {
  const hits = searchErrorCodes(sets, query)
  return { documents: hits.slice(0, limit).map(errorCodeDocument), total: hits.length }
}
