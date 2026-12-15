import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Dichtstoff-Tools ("kind": "sealantFinder"): Man tippt die Anforderungen an (z. B. Außen, Glas, überstreichbar)
// und gibt optional den Temperaturbereich ein. Das Tool zeigt die Dichtstoffe und Kleber eines Herstellers, die
// laut Quelle alle Anforderungen erfüllen, darunter die, zu denen die Quelle nicht alles sagt, und eingeklappt die
// ungeeigneten mit Grund. Ausgewertet wird nur, was die Quelle ausdrücklich nennt: Fehlt eine Angabe, gilt sie als
// offen, nie als erfüllt oder als nicht erfüllt.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')

const criterionSchema = z.strictObject({
  key,
  /** Beschriftung der Schaltfläche, z. B. „Außen“ */
  label: z.string().trim().min(1),
  /** Gruppe, unter der die Schaltfläche steht, z. B. „Einsatzort“; Reihenfolge wie im Inhalt */
  group: z.string().trim().min(1),
})

const temperatureSchema = z.strictObject({
  /** Temperaturbeständigkeit in °C laut Quelle */
  min: z.number(),
  max: z.number(),
  /** Kurzzeitig zulässige Höchsttemperatur in °C, z. B. 300; zählt nicht für den Filter */
  peak: z.number().optional(),
})

const productSchema = z.strictObject({
  key,
  /** Bezeichnung des Herstellers, z. B. „S 17“ */
  designation: z.string().trim().min(1),
  /** Produktname, z. B. „Silikon Acetat“ */
  name: z.string().trim().min(1),
  /** Rohstoffbasis, z. B. „Silikon, essigvernetzend“ */
  basis: z.string().trim().min(1),
  /** Anforderungen, die laut Quelle erfüllt sind (keys aus criteria) */
  yes: z.array(key).default([]),
  /** Anforderungen, die laut Quelle nicht erfüllt sind oder für die das Produkt nicht geeignet ist */
  no: z.array(key).default([]),
  /** Einschränkung oder Wortlaut zu einer Anforderung aus yes oder no: key → Text */
  conditions: z.record(z.string(), z.string().trim().min(1)).default({}),
  temperature: temperatureSchema.optional(),
  /** Zulässige Gesamtverformung bzw. praktische Bewegungsaufnahme, z. B. „25 %“ */
  movement: z.string().trim().default(''),
  colors: z.array(z.string().trim().min(1)).default([]),
  /** Hautbildezeit laut Quelle, z. B. „ca. 10 Minuten“ */
  skinTime: z.string().trim().default(''),
  /** Durchhärtung laut Quelle, z. B. „ca. 2 mm in 24 Stunden“ */
  cureRate: z.string().trim().default(''),
  /** Zugfestigkeit bzw. Klebefestigkeit mit Prüfnorm, z. B. „1,7 N/mm² (DIN 53504)“ */
  strength: z.string().trim().default(''),
  /** Eine Artikelnummer ohne Zusatz, z. B. „0898 314 2“; steht oben rechts in der Karte */
  article: z.string().trim().default(''),
  /** Weitere Hinweise aus der Quelle, eigene Kurzfassung */
  notes: z.array(z.string().trim().min(1)).default([]),
  /** Fundstelle, z. B. „Katalog S. 38, 41“ */
  source: z.string().trim().min(1),
})

export const sealantToolSchema = defineEntrySchema({
  kind: z.literal('sealantFinder'),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  tags: topicTagsSchema,
  description: z.string().trim().min(1),
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  related: relatedToolsSchema,
  /** Hersteller, z. B. „RECA“ */
  manufacturer: z.string().trim().min(1),
  criteria: z.array(criterionSchema).min(1),
  /**
   * Gruppen mit vielen Anforderungen (z. B. „Werkstoff und Untergrund“): erscheinen als Auswahlliste statt als
   * Schaltflächen, gewählte Einträge stehen als Chips zum Entfernen darunter
   */
  dropdownGroups: z.array(z.string().trim().min(1)).default([]),
  temperature: z.strictObject({
    label: z.string().trim().min(1),
    text: z.string().trim().default(''),
  }),
  products: z.array(productSchema).min(1),
})

export type SealantTool = z.output<typeof sealantToolSchema>
export type SealantProduct = SealantTool['products'][number]
export type SealantCriterion = SealantTool['criteria'][number]

/** yes: laut Quelle erfüllt; no: laut Quelle nicht erfüllt; open: Quelle sagt nichts dazu */
export type SealantRating = 'yes' | 'no' | 'open'

/** Gewünschter Temperaturbereich in °C; fehlt eine Grenze, zählt nur die andere */
export interface SealantTemperatureRequest {
  min?: number
  max?: number
}

export interface SealantCheck {
  /** key der Anforderung oder "temperature" */
  key: string
  label: string
  rating: SealantRating
  /** Einschränkung aus der Quelle */
  condition?: string
}

export interface SealantMatch {
  product: SealantProduct
  checks: SealantCheck[]
}

export interface SealantResult {
  /** Alle Anforderungen laut Quelle erfüllt */
  matches: SealantMatch[]
  /** Keine Anforderung verfehlt, aber zu mindestens einer keine Angabe */
  open: SealantMatch[]
  /** Mindestens eine Anforderung laut Quelle nicht erfüllt */
  excluded: SealantMatch[]
}

export const TEMPERATURE_KEY = 'temperature'

export const hasTemperatureRequest = (request: SealantTemperatureRequest) =>
  request.min !== undefined || request.max !== undefined

/** Temperaturbereich als Text, z. B. „−20 bis +80 °C“ */
export function temperatureText(min: number | undefined, max: number | undefined): string {
  const sign = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0')
  if (min !== undefined && max !== undefined) return `${sign(min)} bis ${sign(max)} °C`
  if (min !== undefined) return `ab ${sign(min)} °C`
  if (max !== undefined) return `bis ${sign(max)} °C`
  return ''
}

/** Hält das Produkt den gewünschten Bereich laut Quelle aus? Ohne Angabe offen */
export function rateTemperature(product: SealantProduct, request: SealantTemperatureRequest): SealantRating {
  if (!product.temperature) return 'open'
  const { min, max } = product.temperature
  const lowOk = request.min === undefined || request.min >= min
  const highOk = request.max === undefined || request.max <= max
  return lowOk && highOk ? 'yes' : 'no'
}

export function rateCriterion(product: SealantProduct, criterion: string): SealantRating {
  if (product.yes.includes(criterion)) return 'yes'
  if (product.no.includes(criterion)) return 'no'
  return 'open'
}

/** Produkte zu den gewählten Anforderungen, je Gruppe in der Reihenfolge des Inhalts */
export function findSealants(
  tool: SealantTool,
  selected: readonly string[],
  temperature: SealantTemperatureRequest = {},
): SealantResult {
  const criteria = tool.criteria.filter((criterion) => selected.includes(criterion.key))
  const result: SealantResult = { matches: [], open: [], excluded: [] }
  for (const product of tool.products) {
    const checks: SealantCheck[] = criteria.map((criterion) => ({
      key: criterion.key,
      label: criterion.label,
      rating: rateCriterion(product, criterion.key),
      condition: product.conditions[criterion.key],
    }))
    if (hasTemperatureRequest(temperature)) {
      checks.push({
        key: TEMPERATURE_KEY,
        label: `Temperatur ${temperatureText(temperature.min, temperature.max)}`,
        rating: rateTemperature(product, temperature),
      })
    }
    const match = { product, checks }
    if (checks.some((check) => check.rating === 'no')) result.excluded.push(match)
    else if (checks.some((check) => check.rating === 'open')) result.open.push(match)
    else result.matches.push(match)
  }
  return result
}

/** Gruppen der Anforderungen in der Reihenfolge ihres ersten Auftretens */
export function criterionGroups(tool: SealantTool): { name: string; criteria: SealantCriterion[] }[] {
  const groups: { name: string; criteria: SealantCriterion[] }[] = []
  for (const criterion of tool.criteria) {
    const group = groups.find((candidate) => candidate.name === criterion.group)
    if (group) group.criteria.push(criterion)
    else groups.push({ name: criterion.group, criteria: [criterion] })
  }
  return groups
}

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

export function checkSealantTool(tool: SealantTool): string[] {
  const issues: string[] = []
  const criterionKeys = tool.criteria.map((criterion) => criterion.key)
  for (const value of duplicates(criterionKeys)) issues.push(`criteria: key "${value}" doppelt vergeben`)
  for (const value of duplicates(tool.criteria.map((criterion) => criterion.label))) {
    issues.push(`criteria: label "${value}" doppelt vergeben`)
  }
  for (const value of duplicates(tool.products.map((product) => product.key))) issues.push(`products: key "${value}" doppelt vergeben`)
  for (const value of duplicates(tool.products.map((product) => product.designation))) {
    issues.push(`products: Bezeichnung "${value}" doppelt vergeben`)
  }

  const used = new Set<string>()
  for (const product of tool.products) {
    const where = `products (${product.designation})`
    for (const value of [...product.yes, ...product.no]) {
      used.add(value)
      if (!criterionKeys.includes(value)) issues.push(`${where}: unbekannte Anforderung "${value}"`)
    }
    for (const value of duplicates([...product.yes, ...product.no])) {
      issues.push(`${where}: Anforderung "${value}" doppelt oder in yes und no`)
    }
    for (const value of Object.keys(product.conditions)) {
      if (!product.yes.includes(value) && !product.no.includes(value)) {
        issues.push(`${where}: conditions "${value}" steht weder in yes noch in no`)
      }
    }
    const temperature = product.temperature
    if (temperature && temperature.min >= temperature.max) issues.push(`${where}: temperature min ist nicht kleiner als max`)
    if (temperature?.peak !== undefined && temperature.peak <= temperature.max) {
      issues.push(`${where}: temperature peak muss über max liegen`)
    }
  }
  for (const criterion of tool.criteria) {
    if (!used.has(criterion.key)) issues.push(`criteria (${criterion.label}): bei keinem Produkt angegeben`)
  }
  const groupNames = new Set(tool.criteria.map((criterion) => criterion.group))
  for (const group of tool.dropdownGroups) {
    if (!groupNames.has(group)) issues.push(`dropdownGroups: unbekannte Gruppe "${group}"`)
  }
  return issues
}

/** Suchbegriffe für die globale Suche */
export function sealantKeywords(tool: SealantTool): string[] {
  return [
    tool.manufacturer,
    ...tool.criteria.map((criterion) => criterion.label),
    ...tool.products.flatMap((product) => [
      product.designation,
      product.designation.replace(/\s+/g, ''),
      product.name,
      product.basis,
    ]),
  ]
}
