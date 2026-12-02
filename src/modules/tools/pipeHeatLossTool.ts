import type { EvalFunction } from 'mathjs'
import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { math } from '../../lib/math.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Wärmeverlust-Tools ("kind": "pipeHeatLoss"): Rohr, Temperaturen und Oberfläche wählen, den Wärmeverlust je Meter
// ohne Dämmung mit mehreren Dämmstärken vergleichen. Alle Formeln stehen als mathjs-Ausdrücke im Inhalt (model),
// ebenso Rohrmaße, Emissionsgrade und Wärmeleitfähigkeiten. Formeln, die es auch in der Formelsammlung gibt, verweisen
// nur per Kennung darauf (PIPE_FORMULA_KEYS); ihr Ausdruck kommt zur Laufzeit aus content.formulas
// (resolvePipeHeatLossModel), damit er nur an einer Stelle gepflegt wird. Der Code rechnet nur die Iteration der
// Oberflächentemperatur: Konvektion und Strahlung hängen von ihr ab, sie selbst vom Wärmeverlust.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)

const refSchema = z.strictObject({ source: key, where: text })
const sourceSchema = z.strictObject({ key, name: text, source: text })

const formulaSchema = z.strictObject({ expression: text, text, ref: refSchema })
/** Verweis auf eine Formel der Formelsammlung; deren Symbole müssen zu den hier genannten passen */
const formulaRefSchema = z.strictObject({ formula: z.string().startsWith('formula.'), text, ref: refSchema })

const inputSchema = z.strictObject({
  label: text,
  unit: text,
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  default: z.number(),
})

const surfaceSchema = z.strictObject({
  key,
  label: text,
  emissivity: z.number().positive().max(1),
  note: text.optional(),
  ref: refSchema,
})

const seriesSchema = z.strictObject({
  key,
  label: text,
  ref: refSchema,
  /** Quelle der Zoll-Angaben; Pflicht, sobald eine Abmessung inch hat */
  inchRef: refSchema.optional(),
  /** true: Außendurchmesser im Auswahlfeld zusätzlich anzeigen (wenn label ihn nicht enthält, z. B. „DN 20“) */
  showDiameter: z.boolean().default(false),
  /** Außendurchmesser in mm, optional die Nennweite in Zoll (z. B. 1/2") */
  sizes: z.array(z.strictObject({ label: text, outerDiameter: z.number().positive(), inch: text.optional() })).min(1),
  defaultSize: text,
})

const materialSchema = z.strictObject({
  key,
  label: text,
  /** Wärmeleitfähigkeit in W/(m·K) */
  lambda: z.number().positive(),
  note: text.optional(),
  ref: refSchema,
})

const orientationSchema = z.enum(['horizontal', 'vertical'])

const exampleSchema = z.strictObject({
  note: text,
  ref: refSchema,
  /** mm */
  outerDiameter: z.number().positive(),
  medium: z.number(),
  ambient: z.number(),
  orientation: orientationSchema,
  emissivity: z.number().positive().max(1),
  /** Dämmdicke in mm; fehlt = ungedämmt */
  thickness: z.number().positive().optional(),
  lambda: z.number().positive().optional(),
  /** Erwarteter Wärmeverlust in W/m */
  expected: z.number(),
  /** relativ */
  tolerance: z.number().positive().default(0.001),
})

export const pipeHeatLossToolSchema = defineEntrySchema({
  kind: z.literal('pipeHeatLoss'),
  title: text,
  summary: text,
  tags: topicTagsSchema,
  description: text,
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  keywords: z.array(text).default([]),
  related: relatedToolsSchema,
  closingNote: text,
  sources: z.array(sourceSchema).min(1),
  model: z.strictObject({
    stefanBoltzmann: z.number().positive(),
    stefanBoltzmannRef: refSchema,
    /** Formel mit den Symbolen da, di (m), lambda (W/(m·K)) → R1 (m·K/W); nur im Rechenweg */
    insulationResistance: formulaRefSchema,
    /** Formel mit den Symbolen da (m), alpha (W/(m²·K)) → Ra (m·K/W); nur im Rechenweg */
    surfaceResistance: formulaRefSchema,
    /** Formel mit den Symbolen tM, tL (°C), da, di (m), lambda, alpha → q (W/m) */
    heatLoss: formulaRefSchema,
    /** Formel mit den Symbolen da (m), alpha, tO, tL → q (W/m) */
    bareHeatLoss: formulaRefSchema,
    /** Symbole: tL, q, da, alpha → tO (°C) */
    surfaceTemperature: formulaSchema,
    /** Symbole: eps, sigma, tO, tL → αr (W/(m²·K)) */
    radiation: formulaSchema,
    convection: z.strictObject({
      /** Symbole: dT (K), da (m) → αk (W/(m²·K)) */
      horizontalLaminar: text,
      horizontalTurbulent: text,
      vertical: text,
      /** laminar, solange da³ · dT ≤ laminarLimit (m³·K) */
      laminarLimit: z.number().positive(),
      /** Gültigkeit: Mittel aus Oberflächen- und Lufttemperatur in °C */
      meanMin: z.number(),
      meanMax: z.number(),
      text,
      ref: refSchema,
    }),
  }),
  inputs: z.strictObject({ medium: inputSchema, ambient: inputSchema }),
  pipeSeries: z.array(seriesSchema).min(1),
  defaultSeries: key,
  bareSurfaces: z.array(surfaceSchema).min(1),
  insulationMaterials: z.array(materialSchema).min(1),
  defaultInsulation: key,
  insulationSurfaces: z.array(surfaceSchema).min(1),
  defaultInsulationSurface: key,
  /** Vorbelegte Dämmdicken in mm */
  defaultThicknesses: z.array(z.number().positive()).min(1),
  examples: z.array(exampleSchema).min(1),
  infos: z.array(z.strictObject({ title: text, text, ref: refSchema })).default([]),
})

export type PipeHeatLossTool = z.output<typeof pipeHeatLossToolSchema>
export type PipeHeatLossModel = PipeHeatLossTool['model']

/** Teile des Modells, die auf die Formelsammlung verweisen */
export const PIPE_FORMULA_KEYS = ['insulationResistance', 'surfaceResistance', 'heatLoss', 'bareHeatLoss'] as const
type PipeFormulaKey = (typeof PIPE_FORMULA_KEYS)[number]

/** Modell mit den Ausdrücken aus der Formelsammlung */
export type ResolvedPipeHeatLossModel = Omit<PipeHeatLossModel, PipeFormulaKey> & {
  [K in PipeFormulaKey]: PipeHeatLossModel[K] & { expression: string }
}

/** Kennungen der Formeln, auf die das Tool verweist (für die Prüfung der Verweise beim Build) */
export const pipeHeatLossFormulaIds = (tool: PipeHeatLossTool): string[] =>
  PIPE_FORMULA_KEYS.map((key) => tool.model[key].formula)

/** Setzt die Ausdrücke der verwiesenen Formeln ein; fehlt eine, ist der Inhalt fehlerhaft */
export function resolvePipeHeatLossModel(
  model: PipeHeatLossModel,
  formulas: readonly { id: string; expression: string }[],
): ResolvedPipeHeatLossModel {
  const resolve = (key: PipeFormulaKey) => {
    const formula = formulas.find((candidate) => candidate.id === model[key].formula)
    if (!formula) throw new Error(`model.${key}: Formel "${model[key].formula}" fehlt`)
    return { ...model[key], expression: formula.expression }
  }
  return {
    ...model,
    insulationResistance: resolve('insulationResistance'),
    surfaceResistance: resolve('surfaceResistance'),
    heatLoss: resolve('heatLoss'),
    bareHeatLoss: resolve('bareHeatLoss'),
  }
}
export type PipeHeatLossRef = z.output<typeof refSchema>
export type PipeOrientation = z.infer<typeof orientationSchema>

const compiled = new Map<string, EvalFunction>()

/** mathjs-Ausdruck aus dem Inhalt auswerten (kompiliert und zwischengespeichert) */
export function evaluateExpression(expression: string, scope: Record<string, number>): number {
  let code = compiled.get(expression)
  if (!code) {
    code = math.compile(expression)
    compiled.set(expression, code)
  }
  const value: unknown = code.evaluate({ ...scope })
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Ausdruck ergibt keine Zahl: ${expression}`)
  return value
}

/** Konvektiver Wärmeübergangskoeffizient (freie Konvektion) in W/(m²·K); da in m, dT in K */
export function convectionCoefficient(model: PipeHeatLossModel, orientation: PipeOrientation, da: number, dT: number): number {
  const difference = Math.abs(dT)
  if (difference === 0) return 0
  const { convection } = model
  const expression =
    orientation === 'vertical'
      ? convection.vertical
      : da ** 3 * difference <= convection.laminarLimit
        ? convection.horizontalLaminar
        : convection.horizontalTurbulent
  return evaluateExpression(expression, { dT: difference, da })
}

/** Strahlungsanteil des Wärmeübergangs in W/(m²·K) */
export function radiationCoefficient(model: PipeHeatLossModel, emissivity: number, surface: number, ambient: number): number {
  return evaluateExpression(model.radiation.expression, {
    eps: emissivity,
    sigma: model.stefanBoltzmann,
    tO: surface,
    tL: ambient,
  })
}

/** Wärmeverlust je Meter einer gedämmten Leitung bei gegebenem äußerem Wärmeübergangskoeffizienten */
export function insulatedHeatLoss(
  model: ResolvedPipeHeatLossModel,
  params: { di: number; da: number; lambda: number; alpha: number; medium: number; ambient: number },
): number {
  return evaluateExpression(model.heatLoss.expression, {
    tM: params.medium,
    tL: params.ambient,
    da: params.da,
    di: params.di,
    lambda: params.lambda,
    alpha: params.alpha,
  })
}

export interface PipeHeatLossCase {
  /** Außendurchmesser des Rohres in mm */
  pipeDiameter: number
  medium: number
  ambient: number
  orientation: PipeOrientation
  /** Emissionsgrad der Oberfläche (Rohr bzw. Dämmung) */
  emissivity: number
  /** Dämmdicke in mm; 0 = ungedämmt */
  thickness: number
  /** W/(m·K), nur mit Dämmung nötig */
  lambda?: number
}

export interface PipeHeatLossResult {
  /** Wärmeverlust in W/m */
  heatLoss: number
  /** Oberflächentemperatur in °C */
  surface: number
  /** Gesamtwärmeübergangskoeffizient außen in W/(m²·K) */
  alpha: number
  convection: number
  radiation: number
  /** Außendurchmesser (mit Dämmung) in mm */
  outerDiameter: number
  /** Mittel aus Oberflächen- und Lufttemperatur liegt außerhalb der Gültigkeit der Konvektionsformeln */
  outsideValidity: boolean
}

const MAX_ITERATIONS = 200

/**
 * Wärmeverlust je Meter. Ungedämmt: Oberfläche = Mediumtemperatur. Gedämmt: Oberflächentemperatur schätzen
 * (10 K über der Raumluft wie im Rechenbeispiel der Quelle), Konvektion und Strahlung rechnen, daraus Wärmeverlust
 * und neue Oberflächentemperatur, bis sie sich nicht mehr ändert.
 */
export function pipeHeatLoss(model: ResolvedPipeHeatLossModel, input: PipeHeatLossCase): PipeHeatLossResult {
  const di = input.pipeDiameter / 1000
  const da = (input.pipeDiameter + 2 * input.thickness) / 1000
  const alphaAt = (surface: number) => {
    const convection = convectionCoefficient(model, input.orientation, da, surface - input.ambient)
    const radiation = radiationCoefficient(model, input.emissivity, surface, input.ambient)
    return { convection, radiation, alpha: convection + radiation }
  }
  const finish = (surface: number, heatLoss: number, coefficients: ReturnType<typeof alphaAt>): PipeHeatLossResult => {
    const mean = (surface + input.ambient) / 2
    return {
      heatLoss,
      surface,
      ...coefficients,
      outerDiameter: da * 1000,
      outsideValidity: mean < model.convection.meanMin || mean > model.convection.meanMax,
    }
  }

  if (input.thickness <= 0) {
    const surface = input.medium
    const coefficients = alphaAt(surface)
    const heatLoss = evaluateExpression(model.bareHeatLoss.expression, { da, alpha: coefficients.alpha, tO: surface, tL: input.ambient })
    return finish(surface, heatLoss, coefficients)
  }

  if (input.lambda === undefined) throw new Error('Wärmeleitfähigkeit der Dämmung fehlt')
  const lambda = input.lambda
  const direction = Math.sign(input.medium - input.ambient)
  let surface = input.ambient + 10 * (direction === 0 ? 1 : direction)
  let coefficients = alphaAt(surface)
  let heatLoss = 0
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    coefficients = alphaAt(surface)
    heatLoss = insulatedHeatLoss(model, { di, da, lambda, alpha: coefficients.alpha, medium: input.medium, ambient: input.ambient })
    const next = evaluateExpression(model.surfaceTemperature.expression, {
      tL: input.ambient,
      q: heatLoss,
      da,
      alpha: coefficients.alpha,
    })
    // Gedämpft, damit die Näherung nicht pendelt
    const damped = (surface + next) / 2
    if (Math.abs(damped - surface) < 1e-7) {
      surface = damped
      break
    }
    surface = damped
  }
  return finish(surface, heatLoss, coefficients)
}

export type PipeSeries = PipeHeatLossTool['pipeSeries'][number]

/** Text einer Abmessung im Auswahlfeld, z. B. „DN 20 · 3/4″ · Ø 26,9 mm“ oder „22 × 1 mm“ */
export function pipeSizeText(series: PipeSeries, size: PipeSeries['sizes'][number]): string {
  const diameter = `Ø ${String(size.outerDiameter).replace('.', ',')} mm`
  return [size.label, size.inch, series.showDiameter ? diameter : undefined].filter(Boolean).join(' · ')
}

export function pipeHeatLossRefText(tool: PipeHeatLossTool, ref: PipeHeatLossRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

export function checkPipeHeatLossTool(tool: PipeHeatLossTool): string[] {
  const issues: string[] = []
  const sourceKeys = tool.sources.map((source) => source.key)
  if (new Set(sourceKeys).size !== sourceKeys.length) issues.push('sources: key doppelt vergeben')
  const used = new Set<string>()
  const checkRef = (ref: PipeHeatLossRef, where: string) => {
    used.add(ref.source)
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
  }
  const { model } = tool
  checkRef(model.stefanBoltzmannRef, 'model.stefanBoltzmannRef')
  for (const name of ['insulationResistance', 'surfaceResistance', 'heatLoss', 'bareHeatLoss', 'surfaceTemperature', 'radiation'] as const) {
    checkRef(model[name].ref, `model.${name}`)
  }
  checkRef(model.convection.ref, 'model.convection')
  // Ausdrücke mit Beispielwerten auswerten: nur bekannte Symbole, Ergebnis eine Zahl. Die Formeln aus der
  // Formelsammlung prüft checkPipeHeatLossFormulas (im Test), weil die Prüfung hier nur das Tool sieht.
  const probes: [string, string, Record<string, number>][] = [
    ['surfaceTemperature', model.surfaceTemperature.expression, { tL: 20, q: 10, da: 0.06, alpha: 8 }],
    ['radiation', model.radiation.expression, { eps: 0.9, sigma: model.stefanBoltzmann, tO: 30, tL: 20 }],
    ['convection.horizontalLaminar', model.convection.horizontalLaminar, { dT: 10, da: 0.06 }],
    ['convection.horizontalTurbulent', model.convection.horizontalTurbulent, { dT: 10, da: 0.06 }],
    ['convection.vertical', model.convection.vertical, { dT: 10, da: 0.06 }],
  ]
  for (const [name, expression, scope] of probes) {
    try {
      evaluateExpression(expression, scope)
    } catch (error) {
      issues.push(`model.${name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (model.convection.meanMin >= model.convection.meanMax) issues.push('model.convection: meanMin muss kleiner als meanMax sein')
  for (const name of ['medium', 'ambient'] as const) {
    const input = tool.inputs[name]
    if (input.min >= input.max) issues.push(`inputs.${name}: min muss kleiner als max sein`)
    if (input.default < input.min || input.default > input.max) issues.push(`inputs.${name}: default außerhalb von min/max`)
  }
  const unique = (where: string, keys: string[]) => {
    if (new Set(keys).size !== keys.length) issues.push(`${where}: key doppelt vergeben`)
  }
  unique('pipeSeries', tool.pipeSeries.map((series) => series.key))
  if (!tool.pipeSeries.some((series) => series.key === tool.defaultSeries)) issues.push(`defaultSeries: unbekannte Reihe "${tool.defaultSeries}"`)
  for (const series of tool.pipeSeries) {
    checkRef(series.ref, `pipeSeries (${series.key})`)
    if (series.inchRef) checkRef(series.inchRef, `pipeSeries (${series.key}).inchRef`)
    else if (series.sizes.some((size) => size.inch)) issues.push(`pipeSeries (${series.key}): Zoll-Angaben ohne inchRef`)
    unique(`pipeSeries (${series.key}).sizes`, series.sizes.map((size) => size.label))
    if (!series.sizes.some((size) => size.label === series.defaultSize)) {
      issues.push(`pipeSeries (${series.key}): defaultSize "${series.defaultSize}" fehlt in sizes`)
    }
  }
  unique('bareSurfaces', tool.bareSurfaces.map((surface) => surface.key))
  unique('insulationSurfaces', tool.insulationSurfaces.map((surface) => surface.key))
  unique('insulationMaterials', tool.insulationMaterials.map((material) => material.key))
  tool.bareSurfaces.forEach((surface) => checkRef(surface.ref, `bareSurfaces (${surface.key})`))
  tool.insulationSurfaces.forEach((surface) => checkRef(surface.ref, `insulationSurfaces (${surface.key})`))
  tool.insulationMaterials.forEach((material) => checkRef(material.ref, `insulationMaterials (${material.key})`))
  if (!tool.insulationMaterials.some((material) => material.key === tool.defaultInsulation)) {
    issues.push(`defaultInsulation: unbekannter Dämmstoff "${tool.defaultInsulation}"`)
  }
  if (!tool.insulationSurfaces.some((surface) => surface.key === tool.defaultInsulationSurface)) {
    issues.push(`defaultInsulationSurface: unbekannte Oberfläche "${tool.defaultInsulationSurface}"`)
  }
  tool.infos.forEach((info, index) => checkRef(info.ref, `infos[${index}] (${info.title})`))
  tool.examples.forEach((example, index) => {
    checkRef(example.ref, `examples[${index}]`)
    if (example.thickness !== undefined && example.lambda === undefined) issues.push(`examples[${index}]: lambda fehlt zur Dämmdicke`)
  })
  for (const source of sourceKeys) if (!used.has(source)) issues.push(`sources (${source}): wird nirgends zitiert`)
  return issues
}

/**
 * Prüft das Tool zusammen mit der Formelsammlung: Verweise vorhanden, Symbole passend (Probe-Auswertung) und
 * die Beispiele aus der Quelle werden nachgerechnet.
 */
export function checkPipeHeatLossFormulas(tool: PipeHeatLossTool, formulas: readonly { id: string; expression: string }[]): string[] {
  let model: ResolvedPipeHeatLossModel
  try {
    model = resolvePipeHeatLossModel(tool.model, formulas)
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)]
  }
  const issues: string[] = []
  const probes: [PipeFormulaKey, Record<string, number>][] = [
    ['insulationResistance', { da: 0.06, di: 0.02, lambda: 0.04 }],
    ['surfaceResistance', { da: 0.06, alpha: 8 }],
    ['heatLoss', { tM: 60, tL: 20, da: 0.06, di: 0.02, lambda: 0.04, alpha: 8 }],
    ['bareHeatLoss', { da: 0.02, alpha: 10, tO: 60, tL: 20 }],
  ]
  for (const [name, scope] of probes) {
    try {
      evaluateExpression(model[name].expression, scope)
    } catch (error) {
      issues.push(`model.${name} (${model[name].formula}): ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (issues.length > 0) return issues
  tool.examples.forEach((example, index) => {
    const result = pipeHeatLoss(model, {
      pipeDiameter: example.outerDiameter,
      medium: example.medium,
      ambient: example.ambient,
      orientation: example.orientation,
      emissivity: example.emissivity,
      thickness: example.thickness ?? 0,
      lambda: example.lambda,
    })
    const deviation = Math.abs(result.heatLoss - example.expected) / Math.abs(example.expected)
    if (deviation > example.tolerance) {
      issues.push(`examples[${index}]: ${result.heatLoss.toFixed(2)} W/m statt ${example.expected} W/m (${example.note})`)
    }
  })
  return issues
}

export function pipeHeatLossKeywords(tool: PipeHeatLossTool): string[] {
  return [
    ...tool.keywords,
    ...tool.insulationMaterials.map((material) => material.label),
    ...tool.pipeSeries.map((series) => series.label),
    ...tool.infos.map((info) => info.title),
  ]
}
