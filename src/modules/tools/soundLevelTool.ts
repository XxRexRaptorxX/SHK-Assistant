import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { editionSchema } from './edition.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Lautstärke-Tools ("kind": "soundLevel"): Schallpegel eingeben und mit Alltagsgeräuschen vergleichen (Lärmskala),
// umschaltbar auf Höchstwerte je Anwendung (z. B. Betrieb einer Wärmepumpe beim Nachbarn), im Dropdown zu wählen.
// Vergleichswerte und Höchstwerte stehen ausschließlich im Inhalt mit Quelle. Das Tool bewertet nicht, ob ein
// eingegebener Wert zulässig ist: die Messgrößen der Regelwerke (Beurteilungspegel, LEX,8h, LAF,max,n …)
// unterscheiden sich, ein Vergleich mit einem einzelnen Messwert wäre irreführend.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')

/** Kennzeichen eines Eintrags, zu dem noch kein belegter Inhalt vorliegt */
export const CONTENT_MISSING = 'TODO: Inhalt fehlt'

const statementSchema = z.strictObject({
  text: z.string().trim().min(1),
  source: z.string().trim().min(1),
})

const referenceSchema = z.strictObject({
  key,
  /** Geräuschquelle, z. B. „Normale Unterhaltung“ */
  label: z.string().trim().min(1),
  /** Pegel in der Einheit referenceUnit; bei einem Bereich der gerundete Mittelwert */
  level: z.number(),
  /** Bereich laut Quelle, wenn sie keinen Einzelwert nennt */
  range: z.strictObject({ min: z.number(), max: z.number() }).optional(),
  /** Messabstand bzw. Messort laut Quelle, z. B. „1 m“ oder „am Ohr“ */
  distance: z.string().trim().default(''),
  /** Einheit, wenn sie von referenceUnit abweicht, z. B. „dB(A)“ bei A-bewerteten Angaben der Quelle */
  unit: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1),
})

const columnSchema = z.strictObject({
  /** Spaltenkopf, z. B. „tags“ oder „Wohn- und Schlafräume“ */
  label: z.string().trim().min(1),
  /** Zusatz in eigener Zeile, die nicht umbricht, z. B. „6–22 Uhr“ */
  note: z.string().trim().default(''),
  /** Einheit der Werte, z. B. „dB(A)“ oder „dB(C)“ */
  unit: z.string().trim().min(1),
})

const limitRowSchema = z.strictObject({
  label: z.string().trim().min(1),
  /** Ein Wert je Spalte; null = kein Zahlenwert (Grund in note) */
  values: z.array(z.number().nullable()).min(1),
  note: z.string().trim().default(''),
})

const categorySchema = z.strictObject({
  key,
  /** Anwendung, z. B. „Betrieb Wärmepumpe: Lärm beim Nachbarn“ */
  title: z.string().trim().min(1),
  /** Regelwerk mit Fundstelle, z. B. „TA Lärm, Nr. 6.1“ */
  regulation: z.string().trim().min(1),
  /** Fassung, nach der die Werte eingetragen sind; Pflicht, sobald Werte vorliegen */
  edition: editionSchema.optional(),
  /** Weitere Suchbegriffe, z. B. „Außengerät“, „Nachbar“ */
  keywords: z.array(z.string().trim().min(1)).default([]),
  /** Was wo gemessen bzw. beurteilt wird */
  quantity: z.string().trim().default(''),
  columns: z.array(columnSchema).min(1),
  rows: z.array(limitRowSchema).default([]),
  notes: z.array(statementSchema).default([]),
  source: z.string().trim().default(''),
  /** Ohne belegte Werte: beginnt mit „TODO: Inhalt fehlt“ und sagt, was fehlt */
  todo: z.string().trim().optional(),
})

export const soundLevelToolSchema = defineEntrySchema({
  kind: z.literal('soundLevel'),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  tags: topicTagsSchema,
  description: z.string().trim().min(1),
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  related: relatedToolsSchema,
  input: z.strictObject({
    label: z.string().trim().min(1),
    /** Angezeigte Einheit, z. B. „dB“ (keine mathjs-Einheit, daher fest) */
    unit: z.string().trim().min(1),
    text: z.string().trim().default(''),
  }),
  /** Einheit der Vergleichswerte, z. B. „dB“ */
  referenceUnit: z.string().trim().min(1),
  references: z.array(referenceSchema).min(2),
  /** Faustregeln zum Rechnen mit Pegeln, mit Quelle */
  hints: z.array(statementSchema).default([]),
  categories: z.array(categorySchema).min(1),
  closingNote: z.string().trim().min(1),
})

export type SoundLevelTool = z.output<typeof soundLevelToolSchema>
export type SoundReference = SoundLevelTool['references'][number]
export type SoundCategory = SoundLevelTool['categories'][number]

/** Einheit eines Vergleichswerts: eigene oder die des Tools */
export const referenceUnitOf = (tool: SoundLevelTool, reference: SoundReference): string =>
  reference.unit ?? tool.referenceUnit

/** Vergleichswerte vom leisesten zum lautesten; gleich laute in Inhaltsreihenfolge */
export function sortedReferences(tool: SoundLevelTool): SoundReference[] {
  return [...tool.references].sort((a, b) => a.level - b.level)
}

export interface LevelComparison {
  /** Vergleichswerte mit dem kleinsten Abstand zum eingegebenen Pegel (mehrere bei Gleichstand) */
  nearest: SoundReference[]
  /** Lautester Vergleichswert, der leiser ist als die Eingabe */
  quieter: SoundReference | undefined
  /** Leisester Vergleichswert, der lauter ist als die Eingabe */
  louder: SoundReference | undefined
}

/** Eingegebenen Pegel in die Lärmskala einordnen */
export function compareLevel(tool: SoundLevelTool, level: number): LevelComparison {
  const sorted = sortedReferences(tool)
  const smallest = Math.min(...sorted.map((reference) => Math.abs(reference.level - level)))
  const below = sorted.filter((reference) => reference.level < level)
  return {
    nearest: sorted.filter((reference) => Math.abs(reference.level - level) === smallest),
    quieter: below.length > 0 ? below.filter((reference) => reference.level === below.at(-1)!.level).at(-1) : undefined,
    louder: sorted.find((reference) => reference.level > level),
  }
}

const duplicates = (values: string[]) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]

export function checkSoundLevelTool(tool: SoundLevelTool): string[] {
  const issues: string[] = []
  for (const value of duplicates(tool.references.map((reference) => reference.key))) {
    issues.push(`references: key "${value}" doppelt vergeben`)
  }
  for (const reference of tool.references) {
    const where = `references (${reference.label})`
    const range = reference.range
    if (range) {
      if (range.min > range.max) issues.push(`${where}: range.min größer als max`)
      else if (reference.level !== Math.round((range.min + range.max) / 2)) {
        issues.push(`${where}: level muss der gerundete Mittelwert von range sein`)
      }
    }
  }
  for (const value of duplicates(tool.categories.map((category) => category.key))) {
    issues.push(`categories: key "${value}" doppelt vergeben`)
  }
  for (const category of tool.categories) {
    const where = `categories (${category.title})`
    if (category.todo !== undefined && !category.todo.startsWith(CONTENT_MISSING)) {
      issues.push(`${where}: todo beginnt nicht mit "${CONTENT_MISSING}"`)
    }
    if (category.rows.length === 0 && category.todo === undefined) issues.push(`${where}: rows leer und kein todo`)
    if (category.todo !== undefined && tool.status === 'verified') issues.push(`${where}: Inhalt fehlt, aber Eintrag ist verified`)
    if (category.rows.length > 0) {
      if (!category.source) issues.push(`${where}: source fehlt`)
      if (!category.edition) issues.push(`${where}: edition fehlt`)
      if (!category.quantity) issues.push(`${where}: quantity fehlt`)
    }
    for (const row of category.rows) {
      if (row.values.length !== category.columns.length) {
        issues.push(`${where}, ${row.label}: ${row.values.length} Werte, aber ${category.columns.length} Spalten`)
      }
      if (row.values.some((value) => value === null) && !row.note) issues.push(`${where}, ${row.label}: Wert fehlt ohne note`)
    }
  }
  return issues
}

/** Suchbegriffe für die globale Suche und den Filter der Tool-Liste */
export function soundLevelKeywords(tool: SoundLevelTool): string[] {
  return [
    ...tool.references.map((reference) => reference.label),
    ...tool.categories.flatMap((category) => [category.title, category.regulation, ...category.keywords]),
  ]
}
