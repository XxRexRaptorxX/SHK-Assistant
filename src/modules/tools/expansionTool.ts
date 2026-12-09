import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Dehnungsausgleich-Tools ("kind": "expansion"): Rohrsystem wählen, Rohrlänge, Temperaturen und Außendurchmesser
// eingeben; das Tool rechnet die Längenänderung und daraus die Biegeschenkellänge für L-, Z- und T-Form sowie die
// Schenkellänge eines U-Bogens. Gerechnet wird ausschließlich mit den Formeln der Formelsammlung (formulas, per
// Kennung); die Werkstoffwerte α, C und U stehen je Rohrsystem mit Quelle im Inhalt. Optional schlägt das Tool
// Axial-Kompensatoren aus einer Herstellertabelle vor. Die Rechnung selbst steht in expansion.ts.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)

const refSchema = z.strictObject({ source: key, where: text })
const sourceSchema = z.strictObject({ key, name: text, source: text })

/** Ein Werkstoffwert mit Quelle */
const constantSchema = z.strictObject({
  value: z.number().positive(),
  ref: refSchema,
  /** Wie der Wert hergeleitet wurde, wenn die Quelle ihn nicht als Zahl nennt (z. B. aus einem Diagramm); gilt als ungeprüft */
  derived: text.optional(),
})

const systemSchema = z.strictObject({
  key,
  label: text,
  /** Gruppe in der Auswahl, z. B. Hersteller oder „Allgemeine Werkstoffe“ */
  group: text,
  note: text.optional(),
  /** Längenausdehnungskoeffizient in mm/(m·K) */
  alpha: constantSchema,
  /** Werkstoffkonstante C für L-, Z- und T-Form; fehlt = Quelle nennt keinen Wert */
  c: constantSchema.optional(),
  /** Werkstoffkonstante U für U-Bögen; fehlt = Quelle nennt keinen Wert */
  u: constantSchema.optional(),
  /** Größter Außendurchmesser in mm, für den C und U laut Quelle gelten */
  maxDiameter: z.number().positive().optional(),
  /** key einer Kompensator-Tabelle (compensators), die zu diesem System passt */
  compensators: key.optional(),
  /** key einer Schellenabstands-Tabelle (clampTables), die zu diesem System passt */
  clamps: key.optional(),
  /** Hinweise nur für dieses System, z. B. Festpunktabstand */
  notes: z.array(z.strictObject({ text, ref: refSchema })).default([]),
})

const clampTableSchema = z.strictObject({
  key,
  label: text,
  /** z. B. „Anhaltswert für den Werkstoff, nicht vom Systemhersteller“ */
  note: text.optional(),
  ref: refSchema,
  sizes: z
    .array(
      z.strictObject({
        /** Rohraußendurchmesser in mm */
        outerDiameter: z.number().positive(),
        /** Größter Schellenabstand waagerecht in m */
        spacing: z.number().positive(),
        /** z. B. abweichender Wert eines anderen Regelwerks */
        note: text.optional(),
        /** Quelle dieser Zeile, falls abweichend von der Tabelle */
        ref: refSchema.optional(),
      }),
    )
    .min(1),
})

const compensatorSetSchema = z.strictObject({
  key,
  label: text,
  /** Einsatzbedingungen laut Quelle, z. B. Auslegung der Dehnungsaufnahme */
  note: text,
  /** Druck in MPa, auf den sich maxFixpointLoad bezieht */
  pressure: z.number().positive().optional(),
  ref: refSchema,
  sizes: z
    .array(
      z.strictObject({
        /** Bezeichnung wie in der Quelle, z. B. „22/20“ */
        label: text,
        /** Rohraußendurchmesser in mm */
        outerDiameter: z.number().positive(),
        /** Größte Dehnungsaufnahme in mm */
        absorption: z.number().positive(),
        /** Wirksamer Balgquerschnitt in cm² (für die Druckkraft auf den Festpunkt) */
        area: z.number().positive().optional(),
        /** Maximale Festpunktbelastung in N laut Hersteller, bezogen auf pressure */
        maxFixpointLoad: z.number().positive().optional(),
      }),
    )
    .min(1),
})

const exampleSchema = z.strictObject({
  note: text,
  ref: refSchema,
  system: key,
  /** Rohrlänge in m */
  length: z.number().positive(),
  /** Temperaturdifferenz in K */
  temperatureDifference: z.number().positive(),
  /** Rohraußendurchmesser in mm */
  outerDiameter: z.number().positive(),
  /** Erwartete Werte in mm laut Quelle */
  expected: z.strictObject({
    lengthChange: z.number().positive(),
    bendingLeg: z.number().positive().optional(),
    uBend: z.number().positive().optional(),
  }),
  /** relativ, z. B. weil die Quelle gerundet hat */
  tolerance: z.number().positive().max(0.05).default(0.001),
})

const formulaId = z.string().startsWith('formula.')
const figureId = z.string().startsWith('figure.')

export const expansionToolSchema = defineEntrySchema({
  kind: z.literal('expansion'),
  title: text,
  summary: text,
  tags: topicTagsSchema,
  description: text,
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  keywords: z.array(text).default([]),
  related: relatedToolsSchema,
  sources: z.array(sourceSchema).min(1),
  /** Formeln der Formelsammlung, mit denen das Tool rechnet (Symbole siehe EXPANSION_FORMULA_SYMBOLS) */
  formulas: z.strictObject({
    lengthChange: formulaId,
    bendingLeg: formulaId,
    uBend: formulaId,
    /** Druckkraft F = p · A (Symbole p, A) */
    pressureForce: formulaId,
    /** Festpunktkraft F_P = F_H + F_F + F_R (Symbole FH, FF, FR) */
    fixpointForce: formulaId,
  }),
  figures: z.strictObject({
    bendingLeg: figureId,
    uBend: figureId,
    /** Ergebnis „Leitung aufteilen“ je Ausführung: Kompensatoren, U-Bögen, Biegeschenkel (Z-Versprünge) */
    sections: figureId,
    sectionsUBend: figureId,
    sectionsBendingLeg: figureId,
    /** Kleine Sinnbilder auf den Kacheln „Ausgleich je Abschnitt“ */
    methodCompensator: figureId,
    methodUBend: figureId,
    methodBendingLeg: figureId,
  }),
  defaultSystem: key,
  systems: z.array(systemSchema).min(1),
  compensators: z.array(compensatorSetSchema).default([]),
  clampTables: z.array(clampTableSchema).default([]),
  /** Montageregeln als eigene Kurzfassung mit Quelle */
  rules: z.array(z.strictObject({ text, ref: refSchema })).default([]),
  examples: z.array(exampleSchema).min(1),
})

export type ExpansionTool = z.output<typeof expansionToolSchema>
export type ExpansionSystem = ExpansionTool['systems'][number]
export type ExpansionConstant = NonNullable<ExpansionSystem['c']>
export type ExpansionCompensatorSet = ExpansionTool['compensators'][number]
export type ExpansionClampTable = ExpansionTool['clampTables'][number]
export type ExpansionRef = z.output<typeof refSchema>

/** Symbole, die das Tool in den verwiesenen Formeln erwartet (ein Test prüft sie gegen die Formelsammlung) */
export const EXPANSION_FORMULA_SYMBOLS = {
  lengthChange: ['alpha', 'l0', 'dT'],
  bendingLeg: ['C', 'da', 'dl'],
  uBend: ['U', 'da', 'dl'],
  pressureForce: ['p', 'A'],
  fixpointForce: ['FH', 'FF', 'FR'],
} as const

export function expansionRefText(tool: ExpansionTool, ref: ExpansionRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

/** Formeln und Skizzen, auf die das Tool verweist (Prüfung beim Build) */
export const expansionReferences = (tool: ExpansionTool): string[] => [
  ...Object.values(tool.formulas),
  ...Object.values(tool.figures),
]

export function checkExpansionTool(tool: ExpansionTool): string[] {
  const issues: string[] = []
  const sourceKeys = tool.sources.map((source) => source.key)
  const systemKeys = tool.systems.map((system) => system.key)
  const compensatorKeys = tool.compensators.map((set) => set.key)
  const clampKeys = tool.clampTables.map((table) => table.key)
  const duplicates = (keys: string[], where: string) => {
    if (new Set(keys).size !== keys.length) issues.push(`${where}: key doppelt vergeben`)
  }
  duplicates(sourceKeys, 'sources')
  duplicates(systemKeys, 'systems')
  duplicates(compensatorKeys, 'compensators')
  duplicates(clampKeys, 'clampTables')
  const used = new Set<string>()
  const checkRef = (ref: ExpansionRef, where: string) => {
    used.add(ref.source)
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
  }
  if (!systemKeys.includes(tool.defaultSystem)) issues.push(`defaultSystem: unbekanntes System "${tool.defaultSystem}"`)
  for (const system of tool.systems) {
    const where = `systems (${system.key})`
    checkRef(system.alpha.ref, `${where}.alpha`)
    if (system.c) checkRef(system.c.ref, `${where}.c`)
    if (system.u) checkRef(system.u.ref, `${where}.u`)
    if (!system.c && !system.u && !system.compensators) issues.push(`${where}: weder C, U noch Kompensatoren`)
    if (system.compensators && !compensatorKeys.includes(system.compensators)) {
      issues.push(`${where}: unbekannte Kompensator-Tabelle "${system.compensators}"`)
    }
    if (system.clamps && !clampKeys.includes(system.clamps)) issues.push(`${where}: unbekannte Schellenabstands-Tabelle "${system.clamps}"`)
    system.notes.forEach((note, index) => checkRef(note.ref, `${where}.notes[${index}]`))
  }
  for (const set of tool.compensators) {
    checkRef(set.ref, `compensators (${set.key})`)
    const diameters = set.sizes.map((size) => size.outerDiameter)
    if (new Set(diameters).size !== diameters.length) issues.push(`compensators (${set.key}): Durchmesser doppelt`)
    if (diameters.some((value, index) => index > 0 && value < diameters[index - 1]!)) {
      issues.push(`compensators (${set.key}): Größen aufsteigend sortieren`)
    }
    if (!tool.systems.some((system) => system.compensators === set.key)) issues.push(`compensators (${set.key}): von keinem System genutzt`)
    if (set.sizes.some((size) => size.maxFixpointLoad !== undefined) && set.pressure === undefined) {
      issues.push(`compensators (${set.key}): pressure fehlt (Bezug der Festpunktbelastung)`)
    }
  }
  for (const table of tool.clampTables) {
    checkRef(table.ref, `clampTables (${table.key})`)
    table.sizes.forEach((size) => size.ref && checkRef(size.ref, `clampTables (${table.key}) ${size.outerDiameter} mm`))
    const diameters = table.sizes.map((size) => size.outerDiameter)
    if (new Set(diameters).size !== diameters.length) issues.push(`clampTables (${table.key}): Durchmesser doppelt`)
    if (diameters.some((value, index) => index > 0 && value < diameters[index - 1]!)) {
      issues.push(`clampTables (${table.key}): Größen aufsteigend sortieren`)
    }
    if (!tool.systems.some((system) => system.clamps === table.key)) issues.push(`clampTables (${table.key}): von keinem System genutzt`)
  }
  tool.rules.forEach((rule, index) => checkRef(rule.ref, `rules[${index}]`))
  tool.examples.forEach((example, index) => {
    checkRef(example.ref, `examples[${index}]`)
    const system = tool.systems.find((candidate) => candidate.key === example.system)
    if (!system) issues.push(`examples[${index}]: unbekanntes System "${example.system}"`)
    else {
      if (example.expected.bendingLeg !== undefined && !system.c) issues.push(`examples[${index}]: System ohne C`)
      if (example.expected.uBend !== undefined && !system.u) issues.push(`examples[${index}]: System ohne U`)
    }
  })
  for (const source of sourceKeys) if (!used.has(source)) issues.push(`sources (${source}): wird nirgends genutzt`)
  return issues
}

export function expansionKeywords(tool: ExpansionTool): string[] {
  return [...tool.keywords, ...tool.systems.map((system) => system.label), ...tool.compensators.map((set) => set.label)]
}
