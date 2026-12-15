import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Biege-Tools ("kind": "pipeBend"): Biegegerät, Rohrdurchmesser und Biegewinkel wählen, dazu die gemessene Schenkellänge
// und wohin sie gemessen ist (Rohrmitte, Außen- oder Innenkante, Wand). Ergebnis ist das Maß, das vom Rohrende angezeichnet
// und an die Marke der Biegeform gelegt wird: Schenkellänge L1 − Rückmaß LR (Herstellertabelle). Verfahren ohne Rückmaß
// (z. B. REMS: Maßstrich direkt an die Markierung) legen L1 selbst an. Mit dem zweiten Schenkel kommt die Gesamtlänge
// dazu (L1 + L2 ∓ Mindermaß LM, je Verfahren und Winkel laut Quelle).
// Rückmaß, Mindermaß und Biegeradius stehen je Gerät und Durchmesser im Inhalt; der Code rechnet nur die Summen.
// Eigene Geräte der Nutzer (pipeBendDevices.ts) nutzen dieselben Typen ohne Fundstelle.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)

const refSchema = z.strictObject({ source: key, where: text })
const sourceSchema = z.strictObject({ key, name: text, source: text })

/**
 * Gängige Biegewinkel. Die hinterlegten Herstellertabellen nennen Werte nur für 45°, 90° und 180°; die übrigen Winkel
 * nutzen eigene Geräte mit Werten aus der jeweiligen Geräteanleitung
 */
export const BEND_ANGLES = ['15', '30', '45', '60', '90', '135', '180'] as const
const angleSchema = z.enum(BEND_ANGLES)
export type BendAngle = (typeof BEND_ANGLES)[number]

/** Gesamtlänge aus L1 und L2: L1 + L2, L1 + L2 − LM, L1 + L2 + LM oder keine Angabe in der Quelle */
const totalRuleSchema = z.enum(['sum', 'minusReduction', 'plusReduction', 'none'])
export type TotalRule = z.output<typeof totalRuleSchema>

/** Biegeverfahren, z. B. Ziehbiegen (Anlegemaß a) oder Stoßbiegen (Biegepunkt b) */
const methodSchema = z.strictObject({
  key,
  /** z. B. „Ziehbiegen“ */
  label: text,
  /** Name des Ergebnisses, z. B. „Anlegemaß“ */
  resultLabel: text,
  /** Formelzeichen des Ergebnisses, z. B. „a“ */
  resultSymbol: text,
  /** Rechenweg als Zeile über dem Ergebnis, z. B. „a = L1 − LR“ */
  resultFormula: text,
  /** false: kein Rückmaß, angelegt wird die Schenkellänge selbst (Zeilen ohne setback) */
  usesSetback: z.boolean().default(true),
  /** Name des Abzugs wie in der Quelle, z. B. „Rückmaß LR“ oder „Korrekturmaß X“ */
  setbackLabel: text.default('Rückmaß LR'),
  /** Was man mit dem Ergebnis macht, z. B. wo die Anzeichnung angelegt wird */
  instruction: text,
  /** Marke an der Biegeform, an die die Anzeichnung kommt, wie in der Quelle, z. B. „0°-Marke“; steht in der Anlege-Skizze */
  markLabel: text,
  /** Gesamtlänge je Winkel; Winkel ohne Eintrag gibt es bei diesem Verfahren nicht */
  total: z.partialRecord(angleSchema, totalRuleSchema),
  ref: refSchema,
  /**
   * Rückmaß für weitere Winkel herleiten (eigene Rechnung, siehe pipeBendDerive.ts): LR(θ) = A + B · f(θ), A und B aus den
   * Tabellenwerten für 45° und 90° derselben Zeile. f nach Lage der Marke: start = tan(θ/2) (Marke am Bogenanfang),
   * middle = tan(θ/2) − θ/2 (Marke in Bogenmitte). Nur wenn B höchstens um tolerance vom Biegeradius abweicht.
   * Für hergeleitete Winkel gibt es keine Gesamtlänge (totalNote sagt warum)
   */
  derive: z
    .strictObject({
      angles: z.array(angleSchema).min(1),
      shape: z.enum(['start', 'middle']),
      tolerance: z.number().positive().max(1),
      note: text,
      totalNote: text,
    })
    .optional(),
  /**
   * Mindermaß herleiten, wo die Tabelle keins nennt (eigene Rechnung, siehe pipeBendDerive.ts): LM = 2 · r · tan(θ/2) − r · θ.
   * r = fit: aus 45°- und 90°-Rückmaß kalibrierter Radius (derive muss stimmen), r = table: Biegeradius der Tabelle.
   * Nennt die Zeile ein Mindermaß für 90°, muss die Geometrie es auf tolerance mm treffen, sonst wird nichts hergeleitet.
   * Ohne 180° (Messung bis Scheitel)
   */
  deriveReduction: z
    .strictObject({
      radius: z.enum(['fit', 'table']),
      tolerance: z.number().positive(),
      note: text,
    })
    .optional(),
})

/** Eine Zeile der Biegetabelle */
const rowSchema = z.strictObject({
  /** Rohrdurchmesser wie in der Quelle, z. B. „12“, „4,75/5“, „1 1/2“ oder „12 U“ (ummantelt) */
  d: text,
  unit: z.enum(['mm', 'inch']),
  /** Wanddicke in mm, wenn die Quelle sie nennt, z. B. „2,0“ */
  wall: text.optional(),
  /** Biegesegment wie in der Tabelle der Quelle, z. B. „22, 18 U, 7/8“; wird zum Rohr-Ø und im Ergebnis angezeigt */
  segment: text.optional(),
  /** Artikelnummer des Biegesegments, wenn die Quelle sie nennt; unterscheidet Segmente gleicher Größe */
  article: text.optional(),
  /** Beschriftung im Dropdown statt der aus d gebildeten, z. B. „22 mm · R 77 · Aluminium“ */
  label: text.optional(),
  /** Hinweise der Quelle zu dieser Zeile (Fußnoten, nötiges Zubehör), eigene Kurzfassung */
  notes: z.array(text).default([]),
  /** Außendurchmesser in mm, nur wenn die Quelle ihn nennt; nötig für Messungen bis Außen- oder Innenkante */
  od: z.number().positive().optional(),
  /** Biegeradius R in mm (neutrale Achse bzw. wie in der Quelle) */
  radius: z.number().positive().optional(),
  /** Biegeradius der Innenseite in mm, wenn die Quelle ihn nennt */
  innerRadius: z.number().positive().optional(),
  /** Rückmaß LR in mm je Winkel; leer bei Verfahren ohne Rückmaß */
  setback: z.partialRecord(angleSchema, z.number().nonnegative()).default({}),
  /** Mindermaß LM in mm je Winkel; fehlt, wenn die Quelle „-“ nennt */
  reduction: z.partialRecord(angleSchema, z.number().nonnegative()).default({}),
})

/** Biegegerät mit seiner Tabelle */
const deviceSchema = z.strictObject({
  key,
  manufacturer: text,
  /** Name wie in der Quelle, z. B. „ROBEND H + W / H + W PLUS“ */
  label: text,
  /** Kleine zweite Zeile, z. B. „Verbundrohr“ */
  note: z.string().trim().default(''),
  /** key des Verfahrens */
  method: key,
  ref: refSchema,
  rows: z.array(rowSchema).min(1),
})

/** Wohin die Schenkellänge gemessen ist */
const referenceSchema = z.strictObject({
  key,
  label: text,
  note: z.string().trim().default(''),
  /** Bei diesen Winkeln wählbar */
  angles: z.array(angleSchema).min(1),
  /**
   * measure: L1 = Maß + diameterFactor × Außendurchmesser (0 = Rohrmitte, −0,5 = Außenkante, +0,5 = Innenkante);
   * wall: L1 = Rohrende bis Wand − Wand bis Rohrmitte
   */
  type: z.enum(['measure', 'wall']),
  diameterFactor: z.number().default(0),
  /** Beschriftung des Maßes, z. B. „Rohrende bis Außenkante“ */
  inputLabel: text,
  /** Nur bei wall: Beschriftung des Wandabstands */
  wallLabel: text.optional(),
  ref: refSchema,
})

const TODO_PREFIX = 'TODO: Inhalt fehlt'

export const pipeBendToolSchema = defineEntrySchema({
  kind: z.literal('pipeBend'),
  title: text,
  summary: text,
  tags: topicTagsSchema,
  description: text,
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  keywords: z.array(text).default([]),
  related: relatedToolsSchema,
  sources: z.array(sourceSchema).min(1),
  methods: z.array(methodSchema).min(1),
  devices: z.array(deviceSchema).min(1),
  references: z.array(referenceSchema).min(1),
  /** Eingabe des zweiten Schenkels für die Gesamtlänge */
  secondLeg: z.strictObject({ label: text, text }),
  closingNote: text,
  /** Fehlende Inhalte, jeweils beginnend mit „TODO: Inhalt fehlt“; bei verified nicht erlaubt */
  todos: z.array(text).default([]),
})

export type PipeBendTool = z.output<typeof pipeBendToolSchema>
export type PipeBendMethod = PipeBendTool['methods'][number]
export type PipeBendDevice = PipeBendTool['devices'][number]
export type PipeBendRow = PipeBendDevice['rows'][number]
export type PipeBendReference = PipeBendTool['references'][number]
export type PipeBendRef = PipeBendDevice['ref']

/** Gerät aus dem Inhalt oder eigenes Gerät (custom, ohne Fundstelle) */
export type BendDevice = Omit<PipeBendDevice, 'ref'> & { ref?: PipeBendRef; custom?: boolean }

/** Fundstelle als Text, z. B. „Rothenberger Biege-Tabellen, PDF-S. 6“ */
export function pipeBendRefText(tool: PipeBendTool, ref: PipeBendRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

/** Kurzname des Biegesegments: erste Größe der Beschriftung, z. B. „22“ aus „22, 18 U, 7/8“ */
export const segmentShort = (segment: string) => segment.split(',')[0]!.trim()

/** Eindeutiger Schlüssel einer Tabellenzeile im Gerät, z. B. „14x2,0“, „12 U@14“ oder „22@581460“ */
export function rowKey(row: PipeBendRow): string {
  const segment = row.article ?? (row.segment ? segmentShort(row.segment) : undefined)
  return `${row.d}${row.unit === 'inch' ? '″' : ''}${row.wall ? `x${row.wall}` : ''}${segment ? `@${segment}` : ''}`
}

const SHEATHED = / U$/

/**
 * Durchmesser als Text, z. B. „12 mm“, „14 × 2,0 mm“, „1 1/2″“ oder „12 mm ummantelt (Segment 14)“. Das Segment steht
 * nur bei ummantelten Rohren dabei, weil sie in mehrere Segmente passen
 */
export function rowLabel(row: PipeBendRow): string {
  if (row.label) return row.label
  if (row.unit === 'inch') return `${row.d}″`
  if (SHEATHED.test(row.d)) {
    const segment = row.segment ? ` (Segment ${segmentShort(row.segment)})` : ''
    return `${row.d.replace(SHEATHED, '')} mm ummantelt${segment}`
  }
  return `${row.wall ? `${row.d} × ${row.wall}` : row.d} mm`
}

export const methodOf = (tool: PipeBendTool, device: Pick<BendDevice, 'method'>): PipeBendMethod =>
  tool.methods.find((method) => method.key === device.method) ?? tool.methods[0]!

/** Winkel des Verfahrens, aufsteigend */
export const methodAngles = (method: PipeBendMethod): BendAngle[] =>
  BEND_ANGLES.filter((angle) => method.total[angle] !== undefined)

/** Winkel, die in dieser Zeile gehen: beim Verfahren mit Rückmaß nur Winkel mit Tabellenwert */
export function anglesFor(method: PipeBendMethod, row: PipeBendRow): BendAngle[] {
  return methodAngles(method).filter((angle) => !method.usesSetback || row.setback[angle] !== undefined)
}

/** Messbezüge für diesen Winkel; Außen- und Innenkante nur, wenn die Quelle den Außendurchmesser nennt */
export function referencesFor(tool: PipeBendTool, row: PipeBendRow, angle: BendAngle): PipeBendReference[] {
  return tool.references.filter(
    (reference) =>
      reference.angles.includes(angle) &&
      (reference.type === 'wall' || reference.diameterFactor === 0 || row.od !== undefined),
  )
}

/** Eingaben in mm; undefined = leer */
export interface PipeBendInput {
  /** Gemessenes Maß (bei wall: Rohrende bis Wand) */
  measure: number
  /** Nur bei wall: Wand bis Rohrmitte */
  wallOffset?: number
  /** Zweiter Schenkel, gemessen wie der erste (bei wall bis Rohrmitte) */
  secondLeg?: number
}

export interface PipeBendResult {
  /** Schenkellänge L1 bis Rohrmitte */
  legLength: number
  /** Rückmaß LR (0 bei Verfahren ohne Rückmaß) */
  setback: number
  /** Ergebnis: L1 − LR (Anlegemaß, Biegepunkt bzw. Maßstrich) */
  mark: number
  radius?: number
  innerRadius?: number
  /** Zweiter Schenkel L2 bis Rohrmitte */
  secondLegLength?: number
  /** Mindermaß LM laut Tabelle (auch wenn die Regel es nicht nutzt) */
  reduction?: number
  totalRule: TotalRule
  /** Gesamtlänge; fehlt ohne L2, ohne Regel oder wenn die Regel ein Mindermaß braucht, das die Tabelle nicht nennt */
  total?: number
}

/** Maß bis Rohrmitte umrechnen: bei Außenkante minus, bei Innenkante plus halber Außendurchmesser */
function toCenter(reference: PipeBendReference, row: PipeBendRow, value: number): number {
  return reference.type === 'wall' ? value : value + reference.diameterFactor * (row.od ?? 0)
}

/** Anlegemaß bzw. Biegepunkt und Gesamtlänge; undefined, wenn der Winkel in der Zeile fehlt */
export function pipeBendResult(
  method: PipeBendMethod,
  row: PipeBendRow,
  angle: BendAngle,
  reference: PipeBendReference,
  input: PipeBendInput,
): PipeBendResult | undefined {
  const setback = method.usesSetback ? row.setback[angle] : 0
  const totalRule = method.total[angle]
  if (setback === undefined || totalRule === undefined) return undefined
  const legLength = reference.type === 'wall' ? input.measure - (input.wallOffset ?? 0) : toCenter(reference, row, input.measure)
  const reduction = row.reduction[angle]
  const secondLegLength =
    input.secondLeg === undefined || totalRule === 'none' ? undefined : toCenter(reference, row, input.secondLeg)
  let total: number | undefined
  if (secondLegLength !== undefined) {
    if (totalRule === 'sum') total = legLength + secondLegLength
    else if (reduction !== undefined) {
      total = legLength + secondLegLength + (totalRule === 'plusReduction' ? reduction : -reduction)
    }
  }
  return {
    legLength,
    setback,
    mark: legLength - setback,
    radius: row.radius,
    innerRadius: row.innerRadius,
    secondLegLength,
    reduction,
    totalRule,
    total,
  }
}

function duplicates(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

/** Fehler in einer Gerätetabelle; gilt für Inhalt und eigene Geräte */
export function checkBendRows(method: PipeBendMethod | undefined, rows: readonly PipeBendRow[], where: string): string[] {
  const issues: string[] = []
  for (const value of duplicates(rows.map(rowKey))) issues.push(`${where}: Durchmesser "${value}" doppelt`)
  rows.forEach((row) => {
    const rowWhere = `${where}, ${rowLabel(row)}`
    const angles = Object.keys(row.setback) as BendAngle[]
    for (const angle of Object.keys(row.reduction) as BendAngle[]) {
      if (method?.usesSetback !== false && row.setback[angle] === undefined) {
        issues.push(`${rowWhere}: Mindermaß bei ${angle}° ohne Rückmaß`)
      }
      if (method && method.total[angle] === undefined) issues.push(`${rowWhere}: ${angle}° gibt es beim Verfahren "${method.key}" nicht`)
    }
    if (!method) return
    if (method.usesSetback && angles.length === 0) issues.push(`${rowWhere}: kein Rückmaß`)
    if (!method.usesSetback && angles.length > 0) issues.push(`${rowWhere}: Rückmaß beim Verfahren "${method.key}" ohne Rückmaß`)
    for (const angle of angles) {
      if (method.total[angle] === undefined) issues.push(`${rowWhere}: ${angle}° gibt es beim Verfahren "${method.key}" nicht`)
    }
  })
  return [...new Set(issues)]
}

export function checkPipeBendTool(tool: PipeBendTool): string[] {
  const issues: string[] = []
  const sourceKeys = tool.sources.map((source) => source.key)
  const methodKeys = tool.methods.map((method) => method.key)
  for (const value of duplicates(sourceKeys)) issues.push(`sources: key "${value}" doppelt vergeben`)
  for (const value of duplicates(methodKeys)) issues.push(`methods: key "${value}" doppelt vergeben`)
  for (const value of duplicates(tool.devices.map((device) => device.key))) issues.push(`devices: key "${value}" doppelt vergeben`)
  for (const value of duplicates(tool.references.map((reference) => reference.key))) {
    issues.push(`references: key "${value}" doppelt vergeben`)
  }

  const usedSources = new Set<string>()
  const checkRef = (ref: PipeBendRef, where: string) => {
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
    usedSources.add(ref.source)
  }

  tool.methods.forEach((method) => {
    checkRef(method.ref, `methods (${method.key})`)
    if (methodAngles(method).length === 0) issues.push(`methods (${method.key}): kein Winkel in total`)
    for (const angle of method.derive?.angles ?? []) {
      if (method.total[angle] !== undefined) issues.push(`methods (${method.key}): ${angle}° steht in total und in derive`)
    }
    if (method.derive && !method.usesSetback) issues.push(`methods (${method.key}): derive braucht ein Verfahren mit Rückmaß`)
  })
  tool.references.forEach((reference) => {
    const where = `references (${reference.key})`
    checkRef(reference.ref, where)
    if (reference.type === 'wall' && !reference.wallLabel) issues.push(`${where}: wallLabel fehlt`)
    if (reference.type === 'measure' && reference.wallLabel) issues.push(`${where}: wallLabel nur bei type "wall"`)
    if (reference.type === 'wall' && reference.diameterFactor !== 0) issues.push(`${where}: diameterFactor nur bei type "measure"`)
  })

  tool.devices.forEach((device) => {
    const where = `devices (${device.key})`
    checkRef(device.ref, where)
    const method = tool.methods.find((candidate) => candidate.key === device.method)
    if (!method) issues.push(`${where}: unbekanntes Verfahren "${device.method}"`)
    issues.push(...checkBendRows(method, device.rows, where))
  })

  // Jeder angebotene Winkel braucht mindestens einen Messbezug, der immer geht (Rohrmitte oder Wand)
  for (const method of tool.methods) {
    for (const angle of methodAngles(method)) {
      const always = tool.references.some(
        (reference) => reference.angles.includes(angle) && (reference.type === 'wall' || reference.diameterFactor === 0),
      )
      if (!always) issues.push(`references: kein Messbezug ohne Außendurchmesser für ${angle}°`)
    }
  }

  for (const source of sourceKeys) {
    if (!usedSources.has(source)) issues.push(`sources (${source}): wird nirgends zitiert`)
  }
  tool.todos.forEach((todo, index) => {
    if (!todo.startsWith(TODO_PREFIX)) issues.push(`todos[${index}]: muss mit „${TODO_PREFIX}“ beginnen`)
  })
  if (tool.todos.length > 0 && tool.status === 'verified') issues.push('todos: bei verified nicht erlaubt')
  return [...new Set(issues)]
}

/** Suchbegriffe für die globale Suche */
export function pipeBendKeywords(tool: PipeBendTool): string[] {
  return [
    ...tool.keywords,
    ...tool.methods.flatMap((method) => [method.label, method.resultLabel]),
    ...tool.devices.flatMap((device) => [device.label, device.manufacturer, `${device.manufacturer} ${device.label}`]),
  ]
}
