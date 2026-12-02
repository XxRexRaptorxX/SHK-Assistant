import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { editionSchema } from './edition.ts'
import { relatedToolsSchema } from './factorTool.ts'
import { conditionState, type ConditionState } from './workSafetyTool.ts'

// Flüssiggasprüfungs-Tools ("kind": "lpgInspection"): Regelwerk wählen (z. B. DVGW G 607 für privat genutzte
// Freizeitfahrzeuge oder DGUV/BetrSichV für gewerblich genutzte Fahrzeuge), den Prüfanlass und die eingebauten
// Bauteile antippen. Das Tool sammelt die Prüfschritte als Liste zum Abhaken, die Vorgaben je Bauteil und gesondert
// die abweichenden Bestimmungen für Altanlagen (Bestandsschutz). Fragen je Bauteil (z. B. Betriebsdruck 30 oder
// 50 mbar) blenden Vorgaben ein oder aus. Alle Texte, Fundstellen und Bedingungen stehen im Inhalt, nicht im Code.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)

/** Fundstelle: Quelle (key) und Stelle darin, z. B. „Abschn. 4.3“ */
const refSchema = z.strictObject({ source: key, where: text })

/** Wortwahl der Quelle (nicht der Rechtsrang); Prüfschritte und Bestandsschutz haben eigene Etiketten */
export const LPG_RULE_LEVELS = {
  forbidden: { label: 'Verboten' },
  required: { label: 'Pflicht' },
  exception: { label: 'Ausnahme' },
  note: { label: 'Hinweis' },
} as const

export type LpgRuleLevel = keyof typeof LPG_RULE_LEVELS
const LEVEL_KEYS = Object.keys(LPG_RULE_LEVELS) as [LpgRuleLevel, ...LpgRuleLevel[]]

/**
 * Art einer Angabe: „task“ landet im Prüfablauf zum Abhaken, „rule“ in der Karte des Bauteils,
 * „legacy“ (abweichende Bestimmung für Altanlagen) zusätzlich im Abschnitt Bestandsschutz.
 */
export const LPG_TOPICS = {
  task: { label: 'Prüfschritte' },
  rule: { label: 'Vorgaben' },
  legacy: { label: 'Bestandsschutz (Altanlagen)' },
} as const

export type LpgTopic = keyof typeof LPG_TOPICS
const TOPIC_KEYS = Object.keys(LPG_TOPICS) as [LpgTopic, ...LpgTopic[]]

/** Bedingung: Die Antwort auf die Frage (key des Bauteils) ist eine dieser Optionen */
const conditionSchema = z.strictObject({ question: key, is: z.array(key).min(1) })

const ruleSchema = z.strictObject({
  topic: z.enum(TOPIC_KEYS),
  /** Bei Prüfschritten ohne Bedeutung, Vorgabe „required“ */
  level: z.enum(LEVEL_KEYS).default('required'),
  /** Eigene Kurzfassung, kein Text aus der Quelle */
  text,
  ref: refSchema,
  /** Regelwerke, für die die Angabe gilt; leer = alle, in denen das Bauteil vorkommt */
  regimes: z.array(key).default([]),
  /** Prüfanlässe, für die die Angabe gilt; leer = alle */
  occasions: z.array(key).default([]),
  /** Alle Bedingungen müssen passen; leer = gilt immer */
  when: z.array(conditionSchema).default([]),
})

const optionSchema = z.strictObject({ key, label: text })

const questionSchema = z.strictObject({
  key,
  /** Frage, z. B. „Mit welchem Betriebsdruck arbeitet die Anlage?“ */
  text,
  /** Kurzform für „Gilt bei …“, z. B. „Betriebsdruck“ */
  label: text,
  note: z.string().trim().default(''),
  options: z
    .array(optionSchema)
    .min(2)
    .default([
      { key: 'yes', label: 'Ja' },
      { key: 'no', label: 'Nein' },
    ]),
})

const componentSchema = z.strictObject({
  key,
  group: key,
  label: text,
  note: z.string().trim().default(''),
  aliases: z.array(text).default([]),
  /** Gehört zu jeder Anlage (z. B. „Gesamte Anlage“): nicht wählbar, immer dabei */
  always: z.boolean().default(false),
  /** Regelwerke, in denen das Bauteil wählbar ist; leer = alle */
  regimes: z.array(key).default([]),
  questions: z.array(questionSchema).default([]),
  rules: z.array(ruleSchema).default([]),
  related: relatedToolsSchema,
  /** Solange Angaben fehlen: beginnt mit „TODO: Inhalt fehlt“ */
  todo: z.string().trim().default(''),
})

const sourceSchema = z.strictObject({
  key,
  /** Kurzname für die Fundstellen, z. B. „DGUV Regel 110-010“ */
  name: text,
  /** Dokument mit Ausgabe und Link */
  source: text,
})

/** Eckdaten eines Regelwerks, z. B. Prüfpflicht, Prüfer, Frist und Nachweis */
const factSchema = z.strictObject({ label: text, text, ref: refSchema })

const regimeSchema = z.strictObject({
  key,
  /** Beschriftung in der Leiste, z. B. „DVGW G 607“ */
  label: text,
  /** Für wen, z. B. „privat genutzte Freizeitfahrzeuge“; steht unter der Leiste */
  note: text,
  /** Fassung, nach der das Tool gebaut wurde; klein unter der Beschriftung */
  edition: editionSchema,
  facts: z.array(factSchema).min(1),
  /** Hinweis über dem Bestandsschutz, z. B. was als Altanlage gilt */
  legacyNote: text,
})

const occasionSchema = z.strictObject({
  key,
  label: text,
  /** Regelwerke, die den Anlass kennen; leer = alle */
  regimes: z.array(key).default([]),
})

export const lpgInspectionToolSchema = defineEntrySchema({
  kind: z.literal('lpgInspection'),
  title: text,
  summary: text,
  tags: topicTagsSchema,
  description: text,
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  keywords: z.array(text).default([]),
  /** Einschränkungen des Tools, stehen am Seitenende */
  closingNote: text,
  sources: z.array(sourceSchema).min(1),
  /** Regelwerke als Leiste; das erste ist vorausgewählt */
  regimes: z.array(regimeSchema).min(1),
  /** Prüfanlässe als Leiste; der erste passende ist vorausgewählt */
  occasions: z.array(occasionSchema).min(1),
  /** Gruppen der Bauteile in Anzeigereihenfolge */
  groups: z.array(z.strictObject({ key, label: text })).min(1),
  components: z.array(componentSchema).min(1),
  related: relatedToolsSchema,
})

export type LpgInspectionTool = z.output<typeof lpgInspectionToolSchema>
export type LpgComponent = LpgInspectionTool['components'][number]
export type LpgRule = LpgComponent['rules'][number]
export type LpgCondition = LpgRule['when'][number]
export type LpgQuestion = LpgComponent['questions'][number]
export type LpgRef = LpgRule['ref']
export type LpgRegime = LpgInspectionTool['regimes'][number]
export type LpgOccasion = LpgInspectionTool['occasions'][number]

/** Antworten je Bauteil: Bauteil-key → Frage-key → Options-key */
export type LpgAnswers = Record<string, Record<string, string>>

/** Stellung der Leisten */
export interface LpgSelection {
  regime: string
  occasion: string
}

const appliesTo = (keys: readonly string[], value: string) => keys.length === 0 || keys.includes(value)

/** Prüfanlässe, die das Regelwerk kennt */
export const occasionsFor = (tool: LpgInspectionTool, regime: string): LpgOccasion[] =>
  tool.occasions.filter((occasion) => appliesTo(occasion.regimes, regime))

/** Bauteile, die im Regelwerk vorkommen (immer dabei und wählbar), in der Reihenfolge des Inhalts */
export const componentsFor = (tool: LpgInspectionTool, regime: string): LpgComponent[] =>
  tool.components.filter((component) => appliesTo(component.regimes, regime))

/** Angaben, die zu Regelwerk und Anlass passen, ohne Blick auf die Antworten */
const candidateRules = (component: LpgComponent, selection: LpgSelection): LpgRule[] =>
  component.rules.filter((rule) => appliesTo(rule.regimes, selection.regime) && appliesTo(rule.occasions, selection.occasion))

/** Bauteile der Prüfung: alle mit „always“ und die gewählten, in der Reihenfolge des Inhalts */
export function inspectedComponents(tool: LpgInspectionTool, regime: string, selected: readonly string[]): LpgComponent[] {
  return componentsFor(tool, regime).filter((component) => component.always || selected.includes(component.key))
}

/** Fragen, die bei Regelwerk und Anlass etwas ein- oder ausblenden; andere wären sinnlos */
export function activeQuestions(component: LpgComponent, selection: LpgSelection): LpgQuestion[] {
  const used = new Set(candidateRules(component, selection).flatMap((rule) => rule.when.map((condition) => condition.question)))
  return component.questions.filter((question) => used.has(question.key))
}

/** „Gilt bei …“-Text einer Bedingung, z. B. „Betriebsdruck: 50 mbar“ */
export function conditionLabel(component: LpgComponent, when: readonly LpgCondition[]): string {
  return when
    .map((condition) => {
      const question = component.questions.find((candidate) => candidate.key === condition.question)
      if (!question) return condition.question
      const options = condition.is.map((optionKey) => question.options.find((option) => option.key === optionKey)?.label ?? optionKey)
      return `${question.label}: ${options.join(' oder ')}`
    })
    .join('; ')
}

export interface LpgVisibleRule {
  component: LpgComponent
  rule: LpgRule
  /** Stabil je Bauteil und Position im Inhalt, z. B. für den Haken */
  id: string
  /** Bedingung noch offen: mit „Gilt bei …“ anzeigen */
  open: boolean
}

/** Angaben eines Themas zu Regelwerk, Anlass und Antworten; Reihenfolge wie im Inhalt */
export function visibleRules(
  component: LpgComponent,
  topic: LpgTopic,
  selection: LpgSelection,
  answers: Readonly<Record<string, string>> = {},
): LpgVisibleRule[] {
  return component.rules.flatMap((rule, index) => {
    if (rule.topic !== topic) return []
    if (!appliesTo(rule.regimes, selection.regime) || !appliesTo(rule.occasions, selection.occasion)) return []
    const state: ConditionState = conditionState(rule.when, answers)
    return state === 'unmet' ? [] : [{ component, rule, id: `${component.key}-${index}`, open: state === 'open' }]
  })
}

/** Ein Thema über alle Bauteile der Prüfung, z. B. der Prüfablauf oder der Bestandsschutz */
export function collectRules(
  components: readonly LpgComponent[],
  topic: LpgTopic,
  selection: LpgSelection,
  answers: LpgAnswers = {},
): LpgVisibleRule[] {
  return components.flatMap((component) => visibleRules(component, topic, selection, answers[component.key]))
}

/** Fundstelle als Text, z. B. „DGUV Regel 110-010, Abschn. 6.5“ */
export function refText(tool: LpgInspectionTool, ref: LpgRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

function duplicates(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

export function checkLpgInspectionTool(tool: LpgInspectionTool): string[] {
  const issues: string[] = []
  const sourceKeys = tool.sources.map((source) => source.key)
  const regimeKeys = tool.regimes.map((regime) => regime.key)
  const occasionKeys = tool.occasions.map((occasion) => occasion.key)
  const groupKeys = tool.groups.map((group) => group.key)
  const lists: [string, string[]][] = [
    ['sources', sourceKeys],
    ['regimes', regimeKeys],
    ['occasions', occasionKeys],
    ['groups', groupKeys],
    ['components', tool.components.map((component) => component.key)],
  ]
  for (const [name, keys] of lists) {
    for (const value of duplicates(keys)) issues.push(`${name}: key "${value}" doppelt vergeben`)
  }

  const usedSources = new Set<string>()
  const checkRef = (ref: LpgRef, where: string) => {
    usedSources.add(ref.source)
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
  }
  const checkKeys = (values: readonly string[], known: readonly string[], what: string, where: string) => {
    for (const value of values) if (!known.includes(value)) issues.push(`${where}: unbekannte ${what} "${value}"`)
  }

  for (const regime of tool.regimes) {
    regime.facts.forEach((fact, index) => checkRef(fact.ref, `regimes (${regime.key}), facts[${index}]`))
    if (occasionsFor(tool, regime.key).length === 0) issues.push(`regimes (${regime.key}): kein Prüfanlass`)
    if (!tool.components.some((component) => component.always && appliesTo(component.regimes, regime.key))) {
      issues.push(`regimes (${regime.key}): kein Bauteil mit always`)
    }
  }
  for (const occasion of tool.occasions) checkKeys(occasion.regimes, regimeKeys, 'Regelwerk', `occasions (${occasion.key})`)

  for (const component of tool.components) {
    const where = `components (${component.key})`
    if (!groupKeys.includes(component.group)) issues.push(`${where}: unbekannte Gruppe "${component.group}"`)
    checkKeys(component.regimes, regimeKeys, 'Regelwerk', where)
    for (const value of duplicates(component.questions.map((question) => question.key))) issues.push(`${where}: Frage "${value}" doppelt`)
    for (const question of component.questions) {
      for (const value of duplicates(question.options.map((option) => option.key))) {
        issues.push(`${where}, questions (${question.key}): Option "${value}" doppelt`)
      }
    }
    const usedQuestions = new Set<string>()
    component.rules.forEach((rule, index) => {
      const whereRule = `${where}, rules[${index}]`
      checkRef(rule.ref, whereRule)
      checkKeys(rule.regimes, regimeKeys, 'Regelwerk', whereRule)
      checkKeys(rule.occasions, occasionKeys, 'Prüfanlass', whereRule)
      // Eine Angabe für ein Regelwerk, in dem das Bauteil gar nicht wählbar ist, würde nie angezeigt
      if (component.regimes.length > 0) {
        for (const regime of rule.regimes) {
          if (!component.regimes.includes(regime)) issues.push(`${whereRule}: Bauteil gibt es im Regelwerk "${regime}" nicht`)
        }
      }
      for (const condition of rule.when) {
        usedQuestions.add(condition.question)
        const question = component.questions.find((candidate) => candidate.key === condition.question)
        if (!question) {
          issues.push(`${whereRule}: unbekannte Frage "${condition.question}"`)
          continue
        }
        for (const option of condition.is) {
          if (!question.options.some((candidate) => candidate.key === option)) {
            issues.push(`${whereRule}: unbekannte Option "${option}" bei "${condition.question}"`)
          }
        }
      }
    })
    for (const question of component.questions) {
      if (!usedQuestions.has(question.key)) issues.push(`${where}: Frage "${question.key}" wird nirgends verwendet`)
    }
    if (component.todo && !component.todo.startsWith('TODO: Inhalt fehlt')) issues.push(`${where}: todo muss mit „TODO: Inhalt fehlt“ beginnen`)
    if (component.todo && tool.status === 'verified') issues.push(`${where}: todo bei verified nicht erlaubt`)
    if (!component.todo && component.rules.length === 0) issues.push(`${where}: keine Angaben`)
    // Ohne TODO braucht jedes Regelwerk des Bauteils mindestens eine Angabe
    if (!component.todo) {
      for (const regime of component.regimes.length > 0 ? component.regimes : regimeKeys) {
        if (!component.rules.some((rule) => appliesTo(rule.regimes, regime))) issues.push(`${where}: keine Angaben für "${regime}"`)
      }
    }
  }

  for (const group of tool.groups) {
    if (!tool.components.some((component) => component.group === group.key)) issues.push(`groups (${group.key}): kein Bauteil`)
  }
  for (const source of sourceKeys) {
    if (!usedSources.has(source)) issues.push(`sources (${source}): wird nirgends zitiert`)
  }
  return issues
}

/** In den Bauteilen verwiesene Tools (related am Seitenende läuft über relatedTools in schema.ts) */
export const lpgInspectionReferences = (tool: LpgInspectionTool): string[] => tool.components.flatMap((component) => component.related)

/** Suchbegriffe für die globale Suche */
export function lpgInspectionKeywords(tool: LpgInspectionTool): string[] {
  return [
    ...tool.keywords,
    ...tool.regimes.flatMap((regime) => [regime.label, regime.note]),
    ...tool.occasions.map((occasion) => occasion.label),
    ...tool.groups.map((group) => group.label),
    ...tool.components.flatMap((component) => [component.label, ...component.aliases]),
    ...tool.sources.map((source) => source.name),
  ]
}
