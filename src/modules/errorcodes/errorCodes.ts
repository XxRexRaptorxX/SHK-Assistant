import { modules } from '../../app/modules'
import { content } from '../../content'
import { normalizeForSearch } from '../../lib/text'
import { ERROR_CODE_ID_PREFIX } from './constants'
import type { ErrorCodeSetEntry } from './schema'
import type { ErrorCodeSetSummary } from './summary'

export type ErrorCode = ErrorCodeSetEntry['codes'][number]

export const ERROR_CODES_PATH = modules.errorCodes.path

/** Adresse: #/fehlercodes?hersteller=… und #/fehlercodes/<satz>?code=…&zusatz=… */
export const MANUFACTURER_PARAM = 'hersteller'
export const CODE_PARAM = 'code'
export const SUB_CODE_PARAM = 'zusatz'

/** Codesätze der aktuellen Edition (ohne die Codes selbst), nach Hersteller und Gerät */
export const errorCodeSets: ErrorCodeSetSummary[] = sortSets(content.errorCodeSets)

export function sortSets(sets: readonly ErrorCodeSetSummary[]): ErrorCodeSetSummary[] {
  return [...sets].sort(
    (a, b) =>
      a.manufacturer.localeCompare(b.manufacturer, 'de') ||
      a.deviceType.localeCompare(b.deviceType, 'de') ||
      setTitle(a).localeCompare(setTitle(b), 'de', { numeric: true }),
  )
}

/** Geräte eines Codesatzes in einer Zeile */
export function setTitle(set: Pick<ErrorCodeSetEntry, 'series'>): string {
  return set.series.join('; ')
}

/** Kurzform für Überschriften und Trefferlisten: ab drei Gerätereihen nur die erste nennen */
export function setShortTitle(set: Pick<ErrorCodeSetEntry, 'series'>): string {
  return set.series.length > 2 ? `${set.series[0]} und ${set.series.length - 1} weitere` : setTitle(set)
}

/** Zusatzzeile zur Unterscheidung von Sätzen mit denselben Geräten: Regelung und Ausgabe der Anleitung */
export function setSubtitle(set: Pick<ErrorCodeSetSummary, 'controller' | 'editions'>): string {
  const edition = set.editions.length > 0 ? `Anleitung ${set.editions.join(', ')}` : ''
  return [set.controller, edition].filter((part) => part !== '').join(' · ')
}

export const errorCodeSlug = (id: string): string => id.slice(ERROR_CODE_ID_PREFIX.length + 1)

export function errorCodeSetPath(id: string): string {
  return `${ERROR_CODES_PATH}/${errorCodeSlug(id)}`
}

export function errorCodePath(setId: string, code: Pick<ErrorCode, 'code' | 'subCode'>): string {
  const params = new URLSearchParams({ [CODE_PARAM]: code.code })
  if (code.subCode) params.set(SUB_CODE_PARAM, code.subCode)
  return `${errorCodeSetPath(setId)}?${params}`
}

/** Code für die Anzeige, z. B. „A01 / 816“ */
export const codeLabel = (code: Pick<ErrorCode, 'code' | 'subCode'>): string =>
  code.subCode ? `${code.code} / ${code.subCode}` : code.code

/**
 * Feste id eines einzelnen Codes (Favoriten). Groß-/Kleinschreibung und Sonderzeichen zählen
 * („b0“, „=H“), ids erlauben sie aber nicht: alles außer a–w, y, z und Ziffern wird zu x + 4 Hex-Stellen.
 */
export function errorCodeId(setId: string, code: Pick<ErrorCode, 'code' | 'subCode'>): string {
  const encode = (text: string) =>
    text.replace(/[^a-wyz0-9]/g, (char) => `x${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
  return `${setId}.${encode(code.code)}${code.subCode ? `.${encode(code.subCode)}` : ''}`
}

/** Gehört die Favoriten-id zu einem einzelnen Code (nicht zu einem ganzen Satz)? */
export const isErrorCodeId = (id: string): boolean =>
  id.startsWith(`${ERROR_CODE_ID_PREFIX}.`) && id.split('.').length > 2

/** Nur Buchstaben und Ziffern: „F.22“, „f 22“ und „F22“ werden gleich */
const compact = (text: string): string => normalizeForSearch(text).replace(/[^a-z0-9]/g, '')

/** Bereich wie „242–287“: trifft jede Zahl dazwischen */
function inRange(code: string, needle: string): boolean {
  const range = /^(\d+)\s*[–-]\s*(\d+)$/.exec(code)
  if (!range || !/^\d+$/.test(needle)) return false
  return Number(needle) >= Number(range[1]) && Number(needle) <= Number(range[2])
}

/** Wie gut passt ein Suchwort zum Code? 0 = genau, 1 = Zusatzcode genau, 2 = Anfang; undefined = gar nicht */
function rankCode(code: ErrorCode, word: string): number | undefined {
  const raw = word.trim().toLowerCase()
  if (raw === '') return undefined
  if (code.code.toLowerCase() === raw) return 0
  const needle = compact(word)
  if (needle === '') return code.code.toLowerCase().startsWith(raw) ? 2 : undefined
  const main = compact(code.code)
  const sub = compact(code.subCode ?? '')
  // Doppelcodes wie „2961/2962“ auch einzeln finden
  if (main === needle || code.code.split('/').some((part) => compact(part) === needle) || inRange(code.code, needle)) return 0
  if (sub !== '' && (sub === needle || inRange(code.subCode!, needle))) return 1
  if (sub !== '' && main + sub === needle) return 0
  if (main.startsWith(needle) || (sub !== '' && (main + sub).startsWith(needle))) return 2
  return undefined
}

const MIN_TEXT_LENGTH = 3

function rankText(code: ErrorCode, word: string): number | undefined {
  const needle = normalizeForSearch(word)
  return needle.length >= MIN_TEXT_LENGTH && normalizeForSearch(code.meaning).includes(needle) ? 3 : undefined
}

const deviceText = (set: Pick<ErrorCodeSetSummary, 'manufacturer' | 'deviceType' | 'series' | 'controller'>): string =>
  normalizeForSearch([set.manufacturer, set.deviceType, ...set.series, set.controller].join(' '))

/** Wörter der Anfrage; reine Zeichen wie „/“ in „A01 / 816“ zählen nur, wenn sonst nichts dasteht („--“) */
function splitWords(query: string): string[] {
  const words = query.trim().split(/\s+/).filter((word) => word !== '')
  const meaningful = words.filter((word) => compact(word) !== '')
  return meaningful.length > 0 ? meaningful : words
}

/**
 * Rang eines Codes zur Anfrage: erst die ganze Anfrage als Code („F 22“), sonst muss jedes Wort
 * im Code, in der Bedeutung oder – falls angegeben – beim Gerät vorkommen, mindestens eines davon im Code
 * oder in der Bedeutung.
 */
function rankQuery(code: ErrorCode, query: string, words: readonly string[], device?: string): number | undefined {
  const whole = rankCode(code, query)
  if (whole !== undefined) return whole
  let best: number | undefined
  for (const word of words) {
    const rank = rankCode(code, word) ?? rankText(code, word)
    if (device !== undefined && device.includes(normalizeForSearch(word)) && (rank === undefined || rank >= 2)) continue
    if (rank === undefined) return undefined
    best = best === undefined ? rank : Math.max(best, rank)
  }
  return best
}

/** Codes eines Satzes zur Anfrage, beste Treffer zuerst; leere Anfrage liefert alle */
export function filterCodes(codes: readonly ErrorCode[], query: string): ErrorCode[] {
  const words = splitWords(query)
  if (words.length === 0) return [...codes]
  return codes
    .map((code) => ({ code, rank: rankQuery(code, query, words) }))
    .filter((hit): hit is { code: ErrorCode; rank: number } => hit.rank !== undefined)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.code)
}

/** Geräte, bei denen jedes Wort der Anfrage vorkommt */
export function filterSets(sets: readonly ErrorCodeSetSummary[], query: string): ErrorCodeSetSummary[] {
  const words = splitWords(query).map(normalizeForSearch)
  if (words.length === 0) return [...sets]
  return sets.filter((set) => {
    const device = deviceText(set)
    return words.every((word) => device.includes(word))
  })
}

export interface ErrorCodeHit {
  set: ErrorCodeSetEntry
  code: ErrorCode
}

/** Sucht in allen Sätzen; jeder Treffer nennt sein Gerät, weil Codes nur je Gerätereihe gelten */
export function searchErrorCodes(sets: readonly ErrorCodeSetEntry[], query: string): ErrorCodeHit[] {
  const words = splitWords(query)
  if (words.length === 0) return []
  const hits: (ErrorCodeHit & { rank: number })[] = []
  for (const set of sets) {
    const device = deviceText(set)
    for (const code of set.codes) {
      const rank = rankQuery(code, query, words, device)
      if (rank !== undefined) hits.push({ set, code, rank })
    }
  }
  return hits.sort((a, b) => a.rank - b.rank).map(({ set, code }) => ({ set, code }))
}
