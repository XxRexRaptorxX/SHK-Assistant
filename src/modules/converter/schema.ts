import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineCollection, defineEntrySchema } from '../../content/schema/base.ts'
import { math } from '../../lib/math.ts'
import { FORMULA_ID_PREFIX } from '../formulas/constants.ts'
import { TOOL_ID_PREFIX } from '../tools/constants.ts'
import { isPendingUnit } from '../units/registry.ts'
import { CONVERTER_ID_PREFIX, FRACTION_DENOMINATORS, NUMERAL_SYSTEMS, RATIO_FORMS, SLOPE_FORMS } from './constants.ts'

/**
 * Arten von Umrechnern:
 * - units: Einheiten derselben Größe über mathjs (Druck, Länge …)
 * - factors: Richtwert-Faktoren aus dem Inhalt (z. B. Holzmaße), bewusst ohne mathjs,
 *   weil es keine festen Einheiten-Verhältnisse sind
 * - slope: Steigung in %, ‰, Grad, 1:x, Dezimalzahl und Bruch
 * - ratio: Prozent, Promille, Dezimalzahl und Bruch
 * - fractions: ein Bruch in verschiedenen Nennern (Halbe bis Hundertstel)
 * - numeral: ganze Zahlen in Dual-, Ternär-, Oktal-, Dezimal-, Duodezimal- und Hexadezimalsystem
 * - table: Nachschlagetabelle aus dem Inhalt (z. B. Rohrdimensionen)
 * - statistics: Zahlenliste → Durchschnitt, Median und getrimmte Mittelwerte
 */
export const CONVERTER_KINDS = ['units', 'factors', 'slope', 'ratio', 'fractions', 'numeral', 'table', 'statistics'] as const

const factorSchema = z.strictObject({
  /** Schlüssel für from/to, z. B. "fm" */
  key: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'key: nur a-z, 0-9 und Bindestriche'),
  label: z.string().trim().min(1),
  /** Menge, die einer gemeinsamen Bezugsmenge entspricht, z. B. 1 fm = 1,4 rm → fm: 1, rm: 1.4 */
  value: z.number().positive(),
  /**
   * Wie viele Bezugsmengen `value` entspricht (Standard 1). Erlaubt Werte so, wie sie in der Quelle stehen,
   * z. B. Heizwert 12,87 kWh je 1,96 l → value: 1.96, per: 12.87 (Bezugsmenge 1 kWh)
   */
  per: z.number().positive().optional(),
  /** Quelle des Faktors; erscheint in der Übersicht unter dem Umrechner hinter einem i-Knopf */
  source: z.string().trim().min(1).optional(),
  /** Zusatz, z. B. „Wassergehalt 20 %“ */
  note: z.string().trim().min(1).optional(),
  /** Überschrift in der Übersicht, unter der die Größe steht, z. B. „Holzpellets“ */
  group: z.string().trim().min(1).optional(),
})

export const converterEntrySchema = defineEntrySchema({
  title: z.string().trim().min(1),
  /** Formelzeichen der Größe, grau hinter dem Namen angezeigt, z. B. "A" → „Fläche A“ */
  symbol: z.string().trim().min(1).optional(),
  /** Gruppierung in der Liste, z. B. "Hydraulik" (leer = „Allgemein“) */
  category: z.string().trim().default(''),
  description: z.string().trim().default(''),
  kind: z.enum(CONVERTER_KINDS).default('units'),
  /** kind "factors": true = Richtwerte (mit „≈“, 3 Stellen), false = exakte Verhältnisse (z. B. Stückmaß) */
  approximate: z.boolean().default(true),
  /** kind "units": mathjs-Einheiten oder Zusatzeinheiten aus content/units */
  units: z.array(z.string().trim().min(1)).default([]),
  /** kind "factors": Größen mit ihren Faktoren */
  factors: z.array(factorSchema).default([]),
  /**
   * kind "factors": key der Bezugsgröße (value = per), z. B. "kwh". Mit ihr zeigt der Umrechner unter dem Rechner eine
   * Übersicht „1 Größe = … Bezugsgröße“ mit den Quellen der Faktoren.
   */
  base: z.string().trim().min(1).optional(),
  /** kind "units"/"factors": Voreinstellung "von" und "nach" */
  from: z.string().trim().default(''),
  to: z.string().trim().default(''),
  /** kind "units"/"factors": kleinster erlaubter Eingabewert, z. B. 0 (keine negativen Werte) */
  min: z.number().optional(),
  /**
   * Unübliche Einheiten (units), Größen (factors), Formen (slope, ratio), Nenner (fractions) bzw. Systeme (numeral), die bei der Einstellung
   * „Unübliche Einheiten ausblenden“ wegfallen
   */
  rare: z.array(z.string().trim().min(1)).default([]),
  /** Ausgeschriebene Namen je Einheit (units) bzw. Größe (factors), z. B. { "ml": "Milliliter" } */
  names: z.record(z.string(), z.string().trim().min(1)).default({}),
  /** kind "table": Spaltenüberschriften und Zeilen (Text je Zelle) */
  columns: z.array(z.string().trim().min(1)).default([]),
  rows: z.array(z.array(z.string())).default([]),
  /**
   * Verwandte Umrechner, Formeln und Tools, unten auf der Seite verlinkt, z. B. ["tool.oelduese"].
   * Sie stehen vor denen, die die Seite selbst über das Lexikon findet (siehe relatedLinks.ts).
   */
  converters: z.array(z.string().startsWith(`${CONVERTER_ID_PREFIX}.`)).default([]),
  formulas: z.array(z.string().startsWith(`${FORMULA_ID_PREFIX}.`)).default([]),
  tools: z.array(z.string().startsWith(`${TOOL_ID_PREFIX}.`)).default([]),
})

export type ConverterEntry = z.output<typeof converterEntrySchema>
export type ConverterKind = ConverterEntry['kind']
export type ConverterFactor = z.output<typeof factorSchema>

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function checkFromTo(entry: ConverterEntry, keys: readonly string[], listName: string): string[] {
  return (['from', 'to'] as const)
    .filter((key) => !keys.includes(entry[key]))
    .map((key) => `${key}: "${entry[key]}" steht nicht in ${listName}`)
}

function checkUnits(entry: ConverterEntry): string[] {
  const issues: string[] = []
  if (entry.units.length < 2) issues.push('units: mindestens zwei Einheiten nötig')
  const available: string[] = []
  for (const unit of entry.units) {
    if (isPendingUnit(unit)) continue // angekündigt, Definition folgt (Entwurf in content/units)
    try {
      math.unit(1, unit)
      available.push(unit)
    } catch (error) {
      issues.push(`Einheit "${unit}" unbekannt (${describeError(error)})`)
    }
  }
  const [first, ...rest] = available
  for (const unit of rest) {
    if (first && !math.unit(1, unit).equalBase(math.unit(1, first))) {
      issues.push(`Einheit "${unit}" passt nicht zu "${first}"`)
    }
  }
  if (new Set(entry.units).size !== entry.units.length) issues.push('Einheiten doppelt aufgeführt')
  return [...issues, ...checkFromTo(entry, entry.units, 'units')]
}

function checkFactors(entry: ConverterEntry): string[] {
  const issues: string[] = []
  const keys = entry.factors.map((factor) => factor.key)
  if (keys.length < 2) issues.push('factors: mindestens zwei Größen nötig')
  if (new Set(keys).size !== keys.length) issues.push('factors: key doppelt vergeben')
  if (entry.base) {
    const base = entry.factors.find((factor) => factor.key === entry.base)
    if (!base) issues.push(`base: "${entry.base}" steht nicht in factors`)
    else if (base.value !== (base.per ?? 1)) issues.push(`base: "${entry.base}" muss value = per haben (Bezugsgröße)`)
  }
  return [...issues, ...checkFromTo(entry, keys, 'factors')]
}

function checkTable(entry: ConverterEntry): string[] {
  const issues: string[] = []
  if (entry.columns.length === 0) issues.push('columns: mindestens eine Spalte nötig')
  if (entry.status === 'verified' && entry.rows.length === 0) issues.push('rows: Pflicht bei status "verified"')
  entry.rows.forEach((row, index) => {
    if (row.length !== entry.columns.length) {
      issues.push(`rows.${index}: ${row.length} Zellen, erwartet ${entry.columns.length}`)
    }
  })
  return issues
}

/** Auswählbare Schlüssel je Art (für "rare") */
function selectableKeys(entry: ConverterEntry): readonly string[] {
  switch (entry.kind) {
    case 'units':
      return entry.units
    case 'factors':
      return entry.factors.map((factor) => factor.key)
    case 'slope':
      return SLOPE_FORMS
    case 'ratio':
      return RATIO_FORMS
    case 'fractions':
      return FRACTION_DENOMINATORS
    case 'numeral':
      return NUMERAL_SYSTEMS
    default:
      return []
  }
}

function checkRare(entry: ConverterEntry): string[] {
  if (entry.rare.length === 0) return []
  const keys = selectableKeys(entry)
  const issues = entry.rare
    .filter((key) => !keys.includes(key))
    .map((key) => `rare: "${key}" gibt es bei kind "${entry.kind}" nicht`)
  if (keys.filter((key) => !entry.rare.includes(key)).length < 2) {
    issues.push('rare: mindestens zwei Einheiten müssen übrig bleiben')
  }
  return issues
}

/** Bei units/factors braucht jede Einheit einen ausgeschriebenen Namen, sonst keine Namen */
function checkNames(entry: ConverterEntry): string[] {
  const named = Object.keys(entry.names)
  if (entry.kind !== 'units' && entry.kind !== 'factors') {
    return named.length > 0 ? [`names: wird bei kind "${entry.kind}" nicht verwendet`] : []
  }
  const keys = selectableKeys(entry)
  return [
    ...keys.filter((key) => !named.includes(key)).map((key) => `names: Name für "${key}" fehlt`),
    ...named.filter((key) => !keys.includes(key)).map((key) => `names: "${key}" gibt es bei kind "${entry.kind}" nicht`),
  ]
}

/** Prüft je nach Art die passenden Felder; nicht benutzte Felder müssen leer sein. */
export function checkConverter(entry: ConverterEntry): string[] {
  return [...checkKind(entry), ...checkRare(entry), ...checkNames(entry), ...checkLinks(entry)]
}

/** Verweise ohne Dubletten und nicht auf sich selbst */
function checkLinks(entry: ConverterEntry): string[] {
  return (['converters', 'formulas', 'tools'] as const).flatMap((field) => [
    ...(new Set(entry[field]).size !== entry[field].length ? [`${field}: id doppelt aufgeführt`] : []),
    ...(entry[field].includes(entry.id) ? [`${field}: verweist auf sich selbst`] : []),
  ])
}

function checkKind(entry: ConverterEntry): string[] {
  const usesMin = entry.kind === 'units' || entry.kind === 'factors'
  const unused = (fields: (keyof ConverterEntry)[]) =>
    [...fields, ...(usesMin ? [] : (['min'] as const))]
      .filter((field) => {
        const value = entry[field]
        return Array.isArray(value) ? value.length > 0 : value !== '' && value !== undefined
      })
      .map((field) => `${field}: wird bei kind "${entry.kind}" nicht verwendet`)

  switch (entry.kind) {
    case 'units':
      return [...checkUnits(entry), ...unused(['factors', 'base', 'columns', 'rows'])]
    case 'factors':
      return [...checkFactors(entry), ...unused(['units', 'columns', 'rows'])]
    case 'table':
      return [...checkTable(entry), ...unused(['units', 'factors', 'base', 'from', 'to'])]
    case 'slope':
    case 'ratio':
    case 'fractions':
    case 'numeral':
    case 'statistics':
      return unused(['units', 'factors', 'base', 'from', 'to', 'columns', 'rows'])
  }
}

export const converterCollection = defineCollection({
  dir: 'converter',
  idPrefix: CONVERTER_ID_PREFIX,
  schema: converterEntrySchema,
  check: checkConverter,
  // Der Build prüft, dass die verlinkten Umrechner, Formeln und Tools existieren
  references: (entry) => [...entry.converters, ...entry.formulas, ...entry.tools],
})
