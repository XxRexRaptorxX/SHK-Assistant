import type { ErrorCodeSetEntry } from './schema'

/** Lädt die Fehlercodes erst bei Bedarf (eigene Datei im Bundle, vom Service Worker vorgecacht) */
export async function loadErrorCodes(): Promise<ErrorCodeSetEntry[]> {
  return (await import('virtual:content/errorCodes')).default
}
