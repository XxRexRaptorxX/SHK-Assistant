import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { editionSchema } from './edition.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Abstands-Tools ("kind": "flueClearances"): Was eingebaut wird (Feuerstätte, Schornstein, Abgasleitung,
// Verbindungsstück …) und an welches Bauteil es grenzt (brennbar, Holzbalken, Durchführung, nichtbrennbar …) wählen,
// dann die Abstände aus dem Regelwerk sehen. Jede Quelle ist ein wählbares Regelwerk (z. B. MFeuV, Bayern); Regeln und
// Hinweise gelten für das Regelwerk ihrer Fundstelle (ref.source). Das Regelwerk nennt meist mehrere Wege, die jeweils als erfüllt gelten
// („oder“); sie stehen alle nebeneinander. Die einzige Logik ist der Filter nach Abgastemperatur: Ein Weg, der nur bis zu
// einer bestimmten Abgastemperatur gilt, wird bei höherer Eingabe als „gilt nicht“ einsortiert. Es gibt keine Logik, die
// einen Abstand selbst ableitet; Werte, Bedingungen und Quellen stehen im Inhalt.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)
const keys = z.array(key).default([])

const refSchema = z.strictObject({ source: key, where: text })
/** Regelwerk: Auswahl über label/edition, Fundstellen mit name */
const sourceSchema = z.strictObject({
  key,
  /** Kurzname in den Fundstellen, z. B. „MFeuV (Stand 2017)“ */
  name: text,
  /** Beschriftung in der Auswahl, z. B. „Bayern (BayFeuV)“ */
  label: text,
  /** Fassung, nach der das Tool gebaut wurde: zweite, kleine Zeile in der Auswahl, z. B. „Stand 01.01.2013“ */
  edition: editionSchema,
  source: text,
})

const optionSchema = z.strictObject({
  key,
  /** Beschriftung, z. B. „Abgasleitung außerhalb von Schächten“ */
  label: text,
  /** Kleiner Zusatz, z. B. „Kessel, Therme, Ofen“ */
  note: z.string().trim().default(''),
  /** Weitere Suchbegriffe */
  aliases: z.array(text).default([]),
})

/** Ein Weg, den das Regelwerk als erfüllt ansieht, z. B. „40 cm“ oder „5 cm bei Ummantelung“ */
const ruleSchema = z.strictObject({
  /** Für diese Einbauten (key) */
  objects: z.array(key).min(1),
  /** Für diese Bauteile (key) */
  components: z.array(key).min(1),
  /** Abstand bzw. Maß wie in der Quelle, z. B. „40 cm“ */
  value: text,
  /** Wann der Wert gilt, eigene Kurzfassung; leer = ohne weitere Bedingung */
  condition: z.string().trim().default(''),
  /** Gilt nur bis zu dieser Abgastemperatur der Feuerstätte bei Nennleistung (°C, einschließlich) */
  maxFlueTemperature: z.number().positive().optional(),
  /** Zusatz, z. B. eine Ausnahme */
  note: z.string().trim().default(''),
  ref: refSchema,
})

/** Hinweis zu Einbau und/oder Bauteil, z. B. die Grenztemperatur am Bauteil */
const noteSchema = z.strictObject({
  /** Nur bei diesen Einbauten (key); leer = bei allen */
  objects: keys,
  /** Nur bei diesen Bauteilen (key); leer = bei allen */
  components: keys,
  text,
  ref: refSchema,
})

const TODO_PREFIX = 'TODO: Inhalt fehlt'

export const flueClearanceToolSchema = defineEntrySchema({
  kind: z.literal('flueClearances'),
  title: text,
  summary: text,
  tags: topicTagsSchema,
  description: text,
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  keywords: z.array(text).default([]),
  related: relatedToolsSchema,
  sources: z.array(sourceSchema).min(1),
  /** Was eingebaut wird, Reihenfolge = Anzeige */
  objects: z.array(optionSchema).min(1),
  /** Angrenzende Bauteile, Reihenfolge = Anzeige */
  components: z.array(optionSchema).min(1),
  /** Eingabe der Abgastemperatur als Filter */
  temperature: z.strictObject({ label: text, text }),
  rules: z.array(ruleSchema).min(1),
  notes: z.array(noteSchema).default([]),
  /** Fehlende Inhalte, jeweils beginnend mit „TODO: Inhalt fehlt“; bei verified nicht erlaubt */
  todos: z.array(text).default([]),
  closingNote: text,
})

export type FlueClearanceTool = z.output<typeof flueClearanceToolSchema>
export type FlueClearanceRule = FlueClearanceTool['rules'][number]
export type FlueClearanceNote = FlueClearanceTool['notes'][number]
export type FlueClearanceRef = FlueClearanceRule['ref']
export type FlueClearanceOption = FlueClearanceTool['objects'][number]

/** Fundstelle als Text, z. B. „MFeuV (Stand 2017), § 8 Abs. 2, S. 9“ */
export function flueClearanceRefText(tool: FlueClearanceTool, ref: FlueClearanceRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

/** Regeln des gewählten Regelwerks */
const rulesOf = (tool: FlueClearanceTool, regulation: string) => tool.rules.filter((rule) => rule.ref.source === regulation)

/** Bauteile, zu denen es im Regelwerk für diesen Einbau Abstände gibt, in der Reihenfolge des Inhalts */
export function componentsFor(tool: FlueClearanceTool, regulation: string, object: string): FlueClearanceOption[] {
  const rules = rulesOf(tool, regulation)
  return tool.components.filter((component) =>
    rules.some((rule) => rule.objects.includes(object) && rule.components.includes(component.key)),
  )
}

export interface FlueClearanceResult {
  /** Wege, die zur Auswahl (und ggf. zur Abgastemperatur) passen */
  applicable: FlueClearanceRule[]
  /** Wege, die nur bis zu einer niedrigeren Abgastemperatur gelten */
  tooHot: FlueClearanceRule[]
  notes: FlueClearanceNote[]
}

/** Wege und Hinweise des Regelwerks zu Einbau und Bauteil; flueTemperature in °C oder undefined (dann kein Filter) */
export function flueClearanceResult(
  tool: FlueClearanceTool,
  regulation: string,
  object: string,
  component: string,
  flueTemperature: number | undefined,
): FlueClearanceResult {
  const rules = rulesOf(tool, regulation).filter((rule) => rule.objects.includes(object) && rule.components.includes(component))
  const fits = (rule: FlueClearanceRule) =>
    flueTemperature === undefined || rule.maxFlueTemperature === undefined || flueTemperature <= rule.maxFlueTemperature
  const notes = tool.notes.filter(
    (note) =>
      note.ref.source === regulation &&
      (note.objects.length === 0 || note.objects.includes(object)) &&
      (note.components.length === 0 || note.components.includes(component)),
  )
  return { applicable: rules.filter(fits), tooHot: rules.filter((rule) => !fits(rule)), notes }
}

function duplicates(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

export function checkFlueClearanceTool(tool: FlueClearanceTool): string[] {
  const issues: string[] = []
  const sourceKeys = tool.sources.map((source) => source.key)
  const objectKeys = tool.objects.map((object) => object.key)
  const componentKeys = tool.components.map((component) => component.key)
  for (const value of duplicates(sourceKeys)) issues.push(`sources: key "${value}" doppelt vergeben`)
  for (const value of duplicates(objectKeys)) issues.push(`objects: key "${value}" doppelt vergeben`)
  for (const value of duplicates(componentKeys)) issues.push(`components: key "${value}" doppelt vergeben`)

  const usedSources = new Set<string>()
  const checkRef = (ref: FlueClearanceRef, where: string) => {
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
    usedSources.add(ref.source)
  }
  const checkKeys = (values: readonly string[], known: readonly string[], what: string, where: string) => {
    for (const value of values) {
      if (!known.includes(value)) issues.push(`${where}: unbekannte${what} "${value}"`)
    }
    for (const value of duplicates(values)) issues.push(`${where}: "${value}" doppelt`)
  }

  tool.rules.forEach((rule, index) => {
    const where = `rules[${index}] (${rule.value})`
    checkKeys(rule.objects, objectKeys, 'r Einbau', where)
    checkKeys(rule.components, componentKeys, 's Bauteil', where)
    checkRef(rule.ref, where)
  })
  tool.notes.forEach((note, index) => {
    const where = `notes[${index}]`
    checkKeys(note.objects, objectKeys, 'r Einbau', where)
    checkKeys(note.components, componentKeys, 's Bauteil', where)
    checkRef(note.ref, where)
  })

  // Einbau oder Bauteil ohne Weg würde angeboten, aber nie etwas zeigen
  for (const object of objectKeys) {
    if (!tool.rules.some((rule) => rule.objects.includes(object))) issues.push(`objects (${object}): kommt in keiner Regel vor`)
  }
  for (const component of componentKeys) {
    if (!tool.rules.some((rule) => rule.components.includes(component))) {
      issues.push(`components (${component}): kommt in keiner Regel vor`)
    }
  }
  for (const source of sourceKeys) {
    if (!usedSources.has(source)) issues.push(`sources (${source}): wird nirgends zitiert`)
    // Jedes Regelwerk muss jeden Einbau abdecken, sonst bliebe die Auswahl leer
    for (const object of objectKeys) {
      if (usedSources.has(source) && !rulesOf(tool, source).some((rule) => rule.objects.includes(object))) {
        issues.push(`sources (${source}): keine Regel für Einbau "${object}"`)
      }
    }
  }
  tool.todos.forEach((todo, index) => {
    if (!todo.startsWith(TODO_PREFIX)) issues.push(`todos[${index}]: muss mit „${TODO_PREFIX}“ beginnen`)
  })
  if (tool.todos.length > 0 && tool.status === 'verified') issues.push('todos: bei verified nicht erlaubt')
  return issues
}

/** Suchbegriffe für die globale Suche */
export function flueClearanceKeywords(tool: FlueClearanceTool): string[] {
  return [
    ...tool.keywords,
    ...[...tool.objects, ...tool.components].flatMap((option) => [option.label, ...option.aliases]),
    ...tool.sources.flatMap((source) => [source.name, source.label]),
  ]
}
