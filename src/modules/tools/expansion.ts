import { evaluateFormula } from '../formulas/engine'
import { rearrangedId, withRearrangements } from '../formulas/rearrangements'
import type { FormulaEntry } from '../formulas/schema'
import type { ExpansionClampTable, ExpansionCompensatorSet, ExpansionTool } from './expansionTool'

/** Rechen-Einheiten des Tools */
export const ALPHA_UNIT = 'mm/(m*K)'
export const LENGTH_UNIT = 'm'
export const DIAMETER_UNIT = 'mm'

export interface ExpansionFormulas {
  lengthChange: FormulaEntry
  bendingLeg: FormulaEntry
  uBend: FormulaEntry
  pressureForce: FormulaEntry
  fixpointForce: FormulaEntry
  /** Umstellung der Längenausdehnung nach l0: Rohrlänge für eine zulässige Längenänderung */
  sectionLength: FormulaEntry
  /** Umstellung der Biegeschenkel-Formel nach dl: aufnehmbare Längenänderung */
  bendingLegCapacity: FormulaEntry
  /** Umstellung der U-Bogen-Formel nach dl: aufnehmbare Längenänderung */
  uBendCapacity: FormulaEntry
}

/** Symbole der Umstellungen, die das Tool nutzt (ein Test prüft sie gegen die Formelsammlung) */
export const REARRANGED_SYMBOLS = { sectionLength: 'l0', bendingLegCapacity: 'dl', uBendCapacity: 'dl' } as const

/** Die Formeln, auf die das Tool verweist; fehlt eine, ist der Inhalt fehlerhaft */
export function resolveExpansionFormulas(tool: ExpansionTool, formulas: readonly FormulaEntry[]): ExpansionFormulas {
  // Umgestellte Seiten entstehen aus den Formeln; stehen sie schon in der Liste, findet find die erste Fassung
  const all = withRearrangements(formulas)
  const find = (id: string) => {
    const formula = all.find((candidate) => candidate.id === id)
    if (!formula) throw new Error(`Formel "${id}" fehlt`)
    return formula
  }
  const lengthChange = find(tool.formulas.lengthChange)
  const bendingLeg = find(tool.formulas.bendingLeg)
  const uBend = find(tool.formulas.uBend)
  return {
    lengthChange,
    bendingLeg,
    uBend,
    pressureForce: find(tool.formulas.pressureForce),
    fixpointForce: find(tool.formulas.fixpointForce),
    sectionLength: find(rearrangedId(lengthChange, REARRANGED_SYMBOLS.sectionLength)),
    bendingLegCapacity: find(rearrangedId(bendingLeg, REARRANGED_SYMBOLS.bendingLegCapacity)),
    uBendCapacity: find(rearrangedId(uBend, REARRANGED_SYMBOLS.uBendCapacity)),
  }
}

export interface ExpansionInput {
  /** Längenausdehnungskoeffizient in mm/(m·K) */
  alpha?: number
  /** Werkstoffkonstante für L-, Z- und T-Form */
  c?: number
  /** Werkstoffkonstante für U-Bögen */
  u?: number
  /** Rohrlänge in m */
  length?: number
  /** Temperaturdifferenz in K */
  temperatureDifference?: number
  /** Rohraußendurchmesser in mm */
  outerDiameter?: number
}

export interface ExpansionResult {
  /** Längenänderung in mm */
  lengthChange?: number
  /** Biegeschenkellänge L-, Z- und T-Form in mm */
  bendingLeg?: number
  /** Schenkellänge U-Bogen in mm */
  uBend?: number
}

/** Längenänderung und Schenkellängen; fehlt eine Eingabe, bleibt das betroffene Ergebnis leer */
export function expansionResult(formulas: ExpansionFormulas, input: ExpansionInput): ExpansionResult {
  const { alpha, c, u, length, temperatureDifference, outerDiameter } = input
  if (alpha === undefined || length === undefined || temperatureDifference === undefined) return {}
  const lengthChange = evaluateFormula(
    formulas.lengthChange,
    {
      alpha: { value: alpha, unit: ALPHA_UNIT },
      l0: { value: length, unit: LENGTH_UNIT },
      dT: { value: temperatureDifference, unit: 'K' },
    },
    'mm',
  )
  if (outerDiameter === undefined) return { lengthChange }
  const leg = (formula: FormulaEntry, symbol: string, constant: number | undefined) =>
    constant === undefined
      ? undefined
      : evaluateFormula(
          formula,
          {
            [symbol]: { value: constant, unit: '' },
            da: { value: outerDiameter, unit: DIAMETER_UNIT },
            dl: { value: lengthChange, unit: 'mm' },
          },
          'mm',
        )
  return {
    lengthChange,
    bendingLeg: leg(formulas.bendingLeg, 'C', c),
    uBend: leg(formulas.uBend, 'U', u),
  }
}

/** Kompensator für den Rohraußendurchmesser (gleicher Durchmesser wie in der Tabelle), sonst undefined */
export function compensatorFor(set: ExpansionCompensatorSet, outerDiameter: number) {
  return set.sizes.find((size) => Math.abs(size.outerDiameter - outerDiameter) < 0.05)
}

/** Nötige Zahl Kompensatoren (je einer zwischen zwei Fixpunkten) für eine Längenänderung in mm */
export const compensatorCount = (lengthChange: number, absorption: number): number =>
  Math.max(1, Math.ceil(lengthChange / absorption - 1e-9))

/** Längenänderung in mm, die ein Biegeschenkel (C) bzw. U-Bogen (U) mit vorhandener Schenkellänge in mm aufnehmen kann */
export function legCapacity(
  formulas: ExpansionFormulas,
  form: 'bendingLeg' | 'uBend',
  { constant, leg, outerDiameter }: { constant: number; leg: number; outerDiameter: number },
): number {
  const formula = form === 'bendingLeg' ? formulas.bendingLegCapacity : formulas.uBendCapacity
  const [legSymbol, constantSymbol] = form === 'bendingLeg' ? ['LBS', 'C'] : ['LU', 'U']
  return evaluateFormula(
    formula,
    {
      [legSymbol]: { value: leg, unit: 'mm' },
      [constantSymbol]: { value: constant, unit: '' },
      da: { value: outerDiameter, unit: DIAMETER_UNIT },
    },
    'mm',
  )
}

/** Größte Rohrlänge in m, deren Längenänderung höchstens allowedChange (mm) beträgt */
export function maxSectionLength(
  formulas: ExpansionFormulas,
  { alpha, temperatureDifference, allowedChange }: { alpha: number; temperatureDifference: number; allowedChange: number },
): number {
  return evaluateFormula(
    formulas.sectionLength,
    {
      dl: { value: allowedChange, unit: 'mm' },
      alpha: { value: alpha, unit: ALPHA_UNIT },
      dT: { value: temperatureDifference, unit: 'K' },
    },
    LENGTH_UNIT,
  )
}

/**
 * Teilt eine gerade Strecke in gleich lange Abschnitte zwischen Festpunkten, keiner länger als maxLength.
 * Je Abschnitt eine Ausgleichsstelle (Kompensator, U-Bogen oder Biegeschenkel).
 */
export function sectionPlan(totalLength: number, maxLength: number): { count: number; length: number } {
  const count = Math.max(1, Math.ceil(totalLength / maxLength - 1e-9))
  return { count, length: totalLength / count }
}

/** Größter Schellenabstand für den Rohraußendurchmesser (gleicher Durchmesser wie in der Tabelle), sonst undefined */
export function clampSpacingFor(table: ExpansionClampTable, outerDiameter: number) {
  return table.sizes.find((size) => Math.abs(size.outerDiameter - outerDiameter) < 0.05)
}

/**
 * Gleitschellen zwischen zwei Festpunkten (ohne diese), damit kein Feld länger als der Schellenabstand ist:
 * Felder = Länge / Abstand aufgerundet, Schellen = Felder − 1.
 */
export const slidingClampCount = (length: number, spacing: number): number =>
  Math.max(0, Math.ceil(length / spacing - 1e-9) - 1)

/** Druckkraft in N aus Überdruck (bar) und wirksamer Fläche (cm²) */
export function pressureForce(formulas: ExpansionFormulas, { pressure, area }: { pressure: number; area: number }): number {
  return evaluateFormula(formulas.pressureForce, { p: { value: pressure, unit: 'bar' }, A: { value: area, unit: 'cm^2' } }, 'N')
}

/** Festpunktkraft in N aus Druck-, Feder- und Reibungskraft (je in N) */
export function fixpointForce(
  formulas: ExpansionFormulas,
  { pressure, spring, friction }: { pressure: number; spring: number; friction: number },
): number {
  return evaluateFormula(
    formulas.fixpointForce,
    { FH: { value: pressure, unit: 'N' }, FF: { value: spring, unit: 'N' }, FR: { value: friction, unit: 'N' } },
    'N',
  )
}
