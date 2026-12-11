import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineCollection, defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { FIGURE_ID_PREFIX } from '../figures/constants.ts'
import { FORMULA_ID_PREFIX } from './constants.ts'
import { checkFormula } from './engine.ts'
import { checkRearrangements } from './rearrangements.ts'

/** Bezeichner in der Formel: Buchstabe, dann Buchstaben/Ziffern/_ (z. B. "Q", "dT", "c_w") */
const symbol = z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'Symbol: nur A-Z, a-z, 0-9 und _')

/** mathjs-Einheit, z. B. "kW", "m^3/h", "kJ/(kg K)"; leer = ohne Einheit */
const unit = z.string().trim()

/**
 * Angezeigte Einheit für Werte ohne mathjs-Einheit, z. B. "%" oder "Vol.-%".
 * Steht wie eine feste Einheit hinter dem Feld, rechnet aber nicht mit.
 */
const unitLabel = z.string().trim().min(1).optional()

const variableSchema = z.strictObject({
  symbol,
  /** Anzeige statt Symbol, z. B. "ΔT" für "dT" */
  label: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  /** Lexikon-Begriff für die Verlinkung, wenn name genauer ist (z. B. "Masse" bei "Masse des kalten Stoffes") */
  term: z.string().trim().min(1).optional(),
  unit,
  unitLabel,
  /** Weitere wählbare Eingabeeinheiten (müssen zur Haupteinheit passen) */
  units: z.array(unit).default([]),
  description: z.string().default(''),
  /** Erlaubter Bereich in der Haupteinheit, z. B. 0 bis 1 für cos φ */
  min: z.number().optional(),
  max: z.number().optional(),
  /** Vorbelegung im Rechner in der Haupteinheit, z. B. ein Faustwert; bleibt änderbar */
  default: z.number().optional(),
  /** "altitude": Knopf „GPS“ füllt das Feld mit der Höhe des Standorts (nur bei Längeneinheiten) */
  locate: z.literal('altitude').optional(),
})

const constantSchema = z.strictObject({
  symbol,
  label: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  /** Lexikon-Begriff für die Verlinkung, wenn name genauer ist (z. B. "Masse" bei "Masse des kalten Stoffes") */
  term: z.string().trim().min(1).optional(),
  /** Wert mit Einheit als mathjs-Ausdruck, z. B. "4.19 kJ/(kg K)" */
  value: z.string().trim().min(1),
})

const resultSchema = z.strictObject({
  symbol,
  label: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  /** Lexikon-Begriff für die Verlinkung, wenn name genauer ist (z. B. "Masse" bei "Masse des kalten Stoffes") */
  term: z.string().trim().min(1).optional(),
  unit,
  unitLabel,
  units: z.array(unit).default([]),
  /** Kleinstes sinnvolles Ergebnis in der Haupteinheit, z. B. 0 bei einer Fläche; darunter gilt minMessage */
  min: z.number().optional(),
  /** Hinweis, wenn das Ergebnis unter min liegt oder kein reelles Ergebnis entsteht */
  minMessage: z.string().trim().min(1).optional(),
  /** Nachkommastellen in der Anzeige */
  decimals: z.number().int().min(0).max(6).default(2),
})

const exampleSchema = z.strictObject({
  /** Eingaben je Symbol: Zahl (in der Haupteinheit) oder Text mit Einheit, z. B. "10 kW" */
  inputs: z.record(z.string(), z.union([z.number(), z.string()])),
  /** Referenzwert: Zahl (in der Ergebniseinheit) oder Text mit Einheit */
  expected: z.union([z.number(), z.string()]),
  /** Erlaubte relative Abweichung, Standard 0,1 % */
  tolerance: z.number().positive().max(0.1).default(0.001),
  note: z.string().optional(),
})

/**
 * Ausführliche Erklärung im eingeklappten Block unter dem Ergebnis (Aufbau siehe content/README.md).
 * Das Rechenbeispiel dazwischen erzeugt die App aus dem ersten Testbeispiel.
 */
const explanationSchema = z.strictObject({
  /** Rechenweg: wie man von den Eingaben Schritt für Schritt zum Ergebnis kommt und warum */
  working: z.string().trim().min(1),
  /** Was das Ergebnis aussagt bzw. beschreibt */
  meaning: z.string().trim().min(1),
})

/** Felder einer Formel; Tools nutzen dieselben (siehe tools/schema.ts) */
export const formulaShape = {
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  /** Eingeklappte Erklärung unter dem Ergebnis; bei Formeln Pflicht (ein Test prüft das) */
  explanation: explanationSchema.optional(),
  /** Gruppierung in der Liste, z. B. "Hydraulik" */
  category: z.string().trim().default(''),
  /** Unterkategorie innerhalb der Kategorie (nur Formelsammlung), z. B. "Pumpen" */
  subcategory: z.string().trim().min(1).optional(),
  /** Geometrische Form, z. B. "Kreis"; Formeln derselben Form (auch des zugehörigen Körpers) sind verwandt */
  shape: z.string().trim().min(1).optional(),
  variables: z.array(variableSchema).default([]),
  constants: z.array(constantSchema).default([]),
  result: resultSchema.optional(),
  /** mathjs-Ausdruck mit den Symbolen, z. B. "Q / (c * dT)"; bei draft darf er fehlen */
  expression: z.string().trim().default(''),
  examples: z.array(exampleSchema).default([]),
  /** Optionale Skizze aus content/figures, z. B. "figure.kreis" */
  figure: z.string().trim().min(1).optional(),
  /** Formelzeile, Legende und Überschrift „Rechner“ weglassen, z. B. bei einfachen Tools */
  hideFormula: z.boolean().optional(),
  /** Formelzeile und Legende unter dem Ergebnis statt über dem Rechner, z. B. bei Tools, die man meist nur ausrechnet */
  formulaBelow: z.boolean().optional(),
}

/** Pflichtangaben einer geprüften Formel */
export function checkFormulaRequirements(
  entry: { status: string; expression: string; result?: unknown; examples: unknown[] },
  ctx: z.RefinementCtx,
) {
  if (entry.status !== 'verified') return
  if (entry.expression === '') {
    ctx.addIssue({ code: 'custom', path: ['expression'], message: 'Pflicht bei status "verified"' })
  }
  if (!entry.result) {
    ctx.addIssue({ code: 'custom', path: ['result'], message: 'Pflicht bei status "verified"' })
  }
  if (entry.examples.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['examples'], message: 'Mindestens ein Testbeispiel bei status "verified"' })
  }
}

/**
 * Umstellung der Formel nach einer ihrer Eingaben. Entweder eine eigene Seite, die aus dieser Formel
 * entsteht (expression + title), oder ein Verweis auf eine vorhandene Formel (formula).
 */
const rearrangementSchema = z
  .strictObject({
    /** Gesuchte Größe: Symbol einer Variable dieser Formel */
    symbol,
    /** Umgestellte Formel als mathjs-Ausdruck mit denselben Symbolen */
    expression: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1).optional(),
    /** Ohne Angabe: Hinweis auf die Ausgangsformel */
    description: z.string().trim().min(1).optional(),
    /** Erklärung der umgestellten Seite (Pflicht bei expression, ein Test prüft das) */
    explanation: explanationSchema.optional(),
    /** Nachkommastellen des Ergebnisses, Standard 2 */
    decimals: z.number().int().min(0).max(6).optional(),
    /** Kleinstes sinnvolles Ergebnis, sonst das min der Variable */
    min: z.number().optional(),
    /** Hinweis, wenn das Ergebnis unter min liegt */
    minMessage: z.string().trim().min(1).optional(),
    /** Vorhandene Formel, die genau diese Umstellung ist */
    formula: z.string().trim().min(1).optional(),
  })
  .superRefine((item, ctx) => {
    if ((item.expression === undefined) === (item.formula === undefined)) {
      ctx.addIssue({ code: 'custom', message: 'Genau eines von expression und formula angeben' })
    }
    if (item.expression !== undefined && item.title === undefined) {
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'Pflicht bei expression' })
    }
  })

export const formulaEntrySchema = defineEntrySchema({
  ...formulaShape,
  /** Themen-Tags wie bei Tools; steuern u. a., in welchen Modi die Formel erscheint */
  tags: topicTagsSchema,
  rearrangements: z.array(rearrangementSchema).optional(),
}).superRefine(checkFormulaRequirements)

export type FormulaEntry = z.output<typeof formulaEntrySchema>
export type FormulaVariable = z.output<typeof variableSchema>
export type FormulaExample = z.output<typeof exampleSchema>
export type FormulaRearrangement = z.output<typeof rearrangementSchema>
export type FormulaExplanation = z.output<typeof explanationSchema>

export const formulaCollection = defineCollection({
  dir: 'formulas',
  idPrefix: FORMULA_ID_PREFIX,
  schema: formulaEntrySchema,
  check: (entry) => [
    ...checkFormula(entry),
    ...[...entry.variables, ...(entry.result ? [entry.result] : [])]
      .filter((item) => item.unitLabel !== undefined && (item.unit !== '' || item.units.length > 0))
      .map((item) => `${item.symbol}: unitLabel nur bei Werten ohne Einheit (unit "")`),
    ...(entry.figure && !entry.figure.startsWith(`${FIGURE_ID_PREFIX}.`)
      ? [`figure: "${entry.figure}" ist keine Skizze (muss mit "${FIGURE_ID_PREFIX}." beginnen)`]
      : []),
    // Umgestellte Seiten rechnen das Testbeispiel rückwärts nach
    ...checkRearrangements(entry, checkFormula),
  ],
  // Der Build prüft, dass Skizze und verwiesene Formeln existieren
  references: (entry) => [
    ...(entry.figure ? [entry.figure] : []),
    ...(entry.rearrangements ?? []).flatMap((item) => (item.formula ? [item.formula] : [])),
  ],
})
