import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineCollection, defineEntrySchema } from '../../content/schema/base.ts'
import { ERROR_CODE_ID_PREFIX } from './constants.ts'

const text = z.string().trim().min(1)

/** Herstellerdokument, aus dem die Codes stammen (nur Verweis, kein Text daraus) */
const documentSchema = z.strictObject({
  /** z. B. „Serviceanleitung Vitodens 200-W“ */
  title: text,
  /** Dokumentnummer des Herstellers, leer wenn keine */
  number: z.string().trim(),
  /** Ausgabe bzw. Stand laut Dokument, z. B. „03/2016“ */
  edition: z.string().trim(),
  url: z.url(),
  /** Seiten der Fehlertabelle, z. B. „120–135“ */
  pages: z.string().trim(),
})

const codeSchema = z.strictObject({
  /** Code wie im Display, z. B. „F.22“, „6A“, „E 140“ */
  code: text,
  /** Zusatz- bzw. Unterscode, z. B. Buderus-Zusatzcode „227“ */
  subCode: z.string().trim().optional(),
  /** Bedeutung, eigene Kurzbeschreibung */
  meaning: text,
  /** Verhalten der Anlage bzw. Art der Störung (blockierend, verriegelnd …), wenn das Dokument es nennt */
  behavior: z.string().trim().min(1).optional(),
  /** Mögliche Ursachen in der Reihenfolge des Dokuments, mit Maßnahme, wenn das Dokument sie zuordnet */
  causes: z.array(z.strictObject({ text, remedy: text.optional() })),
  /** Maßnahmen bzw. Prüfschritte ohne feste Zuordnung zu einer Ursache */
  remedies: z.array(text),
  /** Seite im Dokument (bei mehreren Dokumenten mit Kurzname) */
  page: z.string().trim().optional(),
})

/**
 * Ein Satz Fehlercodes, den eine oder mehrere Gerätereihen gemeinsam nutzen.
 * Codes gelten immer je Gerätereihe/Regelung, nie pauschal je Hersteller.
 */
export const errorCodeSetSchema = defineEntrySchema({
  manufacturer: text,
  /** z. B. „Gas-Brennwertgerät“, „Luft/Wasser-Wärmepumpe“, „Pelletkessel“ */
  deviceType: text,
  /** Gerätereihen bzw. Typen, die genau diese Codes nutzen */
  series: z.array(text).min(1),
  /** Regelung bzw. Feuerungsautomat, leer wenn nicht genannt */
  controller: z.string().trim(),
  /** Gültigkeit laut Dokument (Baujahre, Herstellnummern, Softwarestand), leer wenn nicht genannt */
  validity: z.string().trim(),
  documents: z.array(documentSchema).min(1),
  codes: z.array(codeSchema).min(1),
})

export type ErrorCodeSetEntry = z.output<typeof errorCodeSetSchema>

/** Jeder Code (mit Zusatzcode) darf je Satz nur einmal vorkommen */
export function checkErrorCodeSet(entry: ErrorCodeSetEntry): string[] {
  const seen = new Set<string>()
  const errors: string[] = []
  for (const item of entry.codes) {
    const key = item.subCode ? `${item.code} / ${item.subCode}` : item.code
    if (seen.has(key)) errors.push(`Code doppelt: ${key}`)
    seen.add(key)
  }
  return errors
}

export const errorCodeCollection = defineCollection({
  dir: 'error-codes',
  idPrefix: ERROR_CODE_ID_PREFIX,
  schema: errorCodeSetSchema,
  check: checkErrorCodeSet,
})
