// Nur Typ-Import, damit die App das Schema (zod) nicht bündelt. Läuft beim Build im Content-Plugin.
import type { ErrorCodeSetEntry } from './schema.ts'

/**
 * Kurzangaben eines Codesatzes für Auswahl, Suche und Favoriten. Sie stecken in "virtual:content";
 * die Codes selbst werden erst bei Bedarf geladen (load.ts).
 */
export type ErrorCodeSetSummary = Pick<
  ErrorCodeSetEntry,
  'id' | 'status' | 'manufacturer' | 'deviceType' | 'series' | 'controller'
> & {
  /** Ausgaben der Anleitungen, z. B. „10/2009“ */
  editions: string[]
  codeCount: number
}

export function summarizeErrorCodeSet(entry: ErrorCodeSetEntry): ErrorCodeSetSummary {
  const { id, status, manufacturer, deviceType, series, controller, documents, codes } = entry
  return {
    id,
    status,
    manufacturer,
    deviceType,
    series,
    controller,
    editions: [...new Set(documents.map((document) => document.edition).filter((edition) => edition !== ''))],
    codeCount: codes.length,
  }
}
