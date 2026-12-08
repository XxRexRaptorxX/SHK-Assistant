import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { relatedToolsSchema } from './factorTool.ts'

// Zuschnitt-Tools ("kind": "pipeCut"): Rohrsystem und Abmessung wählen, an beiden Enden das Fitting (Bogen, T-Stück im
// Durchgang oder Abzweig) oder ein freies Rohrende, dazu das gemessene Mittenmaß. Rohrlänge = Maß − Wandabstände −
// Z-Maße. Die Z-Maße stehen je Modell und Abmessung im Inhalt, mit Quelle (Herstellerkatalog); der Code rechnet nur
// die Subtraktion. Z-Maß = Abstand von der Fittingmitte bis zum Rohranschlag.

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')
const text = z.string().trim().min(1)

const refSchema = z.strictObject({ source: key, where: text })
const sourceSchema = z.strictObject({ key, name: text, source: text })

/** Eine Zeile der Herstellertabelle */
const rowSchema = z.strictObject({
  /**
   * Abmessungen wie in der Quelle, z. B. „22“, „76,1“, „¾“ oder ein Gewinde wie „Rp ½“. Bogen: [d];
   * T-Stück: [Durchgang, Abzweig, Durchgang]; gerades Fitting und Winkel: [Seite 1, Seite 2]
   */
  d: z.array(text).min(1).max(3),
  /** Z-Maße in mm: je Anschluss (Bogen, T-Stück, Winkel) bzw. ein Wert (gerades Fitting) */
  z: z.array(z.number().nonnegative()).min(1).max(3),
  /** Z-Maße einer älteren Ausführung (z. B. Viega „Vorgängerversion“, Spalte Z*), gleiche Reihenfolge */
  zPrevious: z.array(z.number().nonnegative()).min(1).max(3).optional(),
  /** Längen L in mm, gleiche Reihenfolge wie z: je Anschluss Fittingmitte bis Vorderkante (Einstecktiefe = L − Z), bei geraden Fittings die Gesamtlänge */
  l: z.array(z.number().positive()).min(1).max(3).optional(),
  /** Weitere Maße der Herstellertabelle in mm: SW, SW1, SW2 (Schlüsselweiten), H1, H2 (Höhen beim Überbogen) */
  extra: z.partialRecord(z.enum(['SW', 'SW1', 'SW2', 'H1', 'H2']), z.number().positive()).optional(),
  /** Artikelnummer des Herstellers */
  article: text.optional(),
})

/** Art eines Endes für die Skizze: Pressanschluss, Außen- oder Innengewinde, Einsteckende */
const endSchema = z.enum(['press', 'male', 'female', 'spigot'])

const fittingSchema = z.strictObject({
  key,
  /**
   * elbow = Bogen, tee = T-Stück (Z1–Z3), inline = gerades Fitting mit einem Z (Abstand der Rohr- bzw. Gewindeenden),
   * angle = Winkel bzw. Wandscheibe (Z1 Pressseite, Z2 Gewindeseite)
   */
  type: z.enum(['elbow', 'tee', 'inline', 'angle']),
  /** Winkel in Grad, nur bei Bögen (auch Bögen mit Einsteckende) */
  angle: z.number().positive().max(90).optional(),
  /** Anzeigename, z. B. „Muffe“ oder „T-Stück mit Innengewinde“; Pflicht bei inline und angle */
  label: text.optional(),
  /** Überschrift beim Nachschlagen, z. B. „Muffen und Reduzierungen“; Pflicht bei inline und angle */
  group: text.optional(),
  /** Art der beiden Enden (inline, angle) */
  ends: z.tuple([endSchema, endSchema]).optional(),
  /** Gerades Fitting mit Bogen über ein anderes Rohr (Überbogen) */
  crossover: z.boolean().optional(),
  /** Modell bzw. Baureihe, z. B. „Modell 2416“ */
  model: text.optional(),
  ref: refSchema,
  /** Eigene Zeilen; leer, wenn alle Zeilen über sameAs kommen */
  rows: z.array(rowSchema).default([]),
  /**
   * Zeilen eines Fittings desselben Herstellers mitnutzen, wenn der Katalog für beide dieselben Maße nennt.
   * articles: Abmessung („22“, „22×15×22“) → eigene Artikelnummer (leer, wenn der Hersteller keine nennt);
   * nur die genannten Abmessungen werden übernommen
   */
  sameAs: z.strictObject({ system: key, fitting: key, articles: z.record(text, z.string()) }).optional(),
})

const systemSchema = z.strictObject({
  key,
  manufacturer: text,
  /** Name des Systems, z. B. „Profipress“ */
  label: text,
  /** Kurze eigene Beschreibung des Systems (sinngemäß nach Herstellerangaben, nicht kopiert) mit Fundstelle */
  description: text.optional(),
  descriptionRef: refSchema.optional(),
  /** Rohr und Werkstoff, z. B. „Kupferrohr, Pressverbinder aus Kupfer“ */
  note: text,
  /**
   * Genaue Werkstoffe laut Hersteller. Metalle als Kurzname mit Werkstoffnummer, z. B. „X5CrNiMo17-12-2 (1.4401)“,
   * Kunststoffe ausgeschrieben mit Kürzel, z. B. „Polyphenylsulfon (PPSU)“
   */
  material: z
    .strictObject({
      fitting: z.array(text).min(1),
      pipe: z.array(text).min(1).optional(),
    })
    .optional(),
  materialRef: refSchema.optional(),
  /** Anzeige der Abmessung: mm (Außendurchmesser) oder Zoll */
  sizeUnit: z.enum(['mm', 'inch']),
  /** Presskontur der Pressbacken, z. B. „V“ oder „TH oder U“; fehlt bei Schiebehülsen und ohne Quelle */
  contour: text.optional(),
  /** Abweichende Kontur der XL-Größen (ab 64 mm), z. B. „VF“ */
  contourXl: text.optional(),
  contourRef: refSchema.optional(),
  /** Name der älteren Ausführung, wenn Zeilen zPrevious haben, z. B. „Vorgängerversion“ */
  previousLabel: text.optional(),
  previousNote: text.optional(),
  /** Hinweis zum System, z. B. Lieferstatus oder Maßänderung */
  notice: text.optional(),
  noticeRef: refSchema.optional(),
  /**
   * Mindestabstand a zwischen zwei Pressstellen auf einem Rohr laut Hersteller, je Abmessung und ggf. Presswerkzeug.
   * Mindestrohrlänge zwischen zwei Fittings = Einschubtiefe 1 + a + Einschubtiefe 2
   */
  pressGap: z
    .array(
      z.strictObject({
        d: z.array(text).min(1),
        a: z.number().nonnegative(),
        tool: z.enum(['Pressbacke', 'Pressring']).optional(),
        ref: refSchema,
      }),
    )
    .optional(),
  fittings: z.array(fittingSchema).min(1),
})

const TODO_PREFIX = 'TODO: Inhalt fehlt'

export const pipeCutToolSchema = defineEntrySchema({
  kind: z.literal('pipeCut'),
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
  systems: z.array(systemSchema).min(1),
  /** Fehlende Inhalte, jeweils beginnend mit „TODO: Inhalt fehlt“; bei verified nicht erlaubt */
  todos: z.array(text).default([]),
})

export type PipeCutTool = z.output<typeof pipeCutToolSchema>
export type PipeCutSystem = PipeCutTool['systems'][number]
export type PipeCutFitting = PipeCutSystem['fittings'][number]
export type PipeCutRow = PipeCutFitting['rows'][number]
export type PipeCutRef = PipeCutFitting['ref']

/** Index der Anschlüsse eines T-Stücks */
export const TEE_RUN_A = 0
export const TEE_BRANCH = 1
export const TEE_RUN_B = 2

/** Gewindeangabe wie „R ½“ oder „Rp ¾“ statt einer Rohrabmessung */
export const isThread = (size: string) => /^(R|Rp|G) /.test(size)

/**
 * Bogen mit Pressende und Einsteckende (i/a): type angle mit ends [press, spigot] und Winkel.
 * Anschluss 1 = Pressseite (Z, L), Anschluss 2 = Einsteckende (Z = L = Mitte bis Ende des Einsteckendes)
 */
export const isSpigotElbow = (fitting: Pick<PipeCutFitting, 'type' | 'ends'>): boolean =>
  fitting.type === 'angle' && fitting.ends?.[0] === 'press' && fitting.ends[1] === 'spigot'

/** Abmessung als Text, z. B. „22 mm“, „¾″“ oder „Rp ½“ */
export function sizeText(system: PipeCutSystem, size: string): string {
  if (isThread(size)) return size
  return system.sizeUnit === 'inch' ? `${size}″` : `${size} mm`
}

const sizeNumber = (size: string) => Number(size.replace(',', '.'))

/** Ab dieser Abmessung (mm) gilt contourXl */
const XL_FROM = 64

/** Presskontur für diese Abmessung */
export const contourFor = (system: PipeCutSystem, size: string): string | undefined =>
  system.contourXl && sizeNumber(size) >= XL_FROM ? system.contourXl : system.contour

/** Abmessungen der Bögen und T-Stücke des Systems (ohne Gewinde); mm aufsteigend, Zoll in der Reihenfolge des Inhalts */
export function systemSizes(system: PipeCutSystem): string[] {
  const sizes = [
    ...new Set(
      system.fittings
        .filter((fitting) => fitting.type === 'elbow' || fitting.type === 'tee')
        .flatMap((fitting) => fitting.rows.flatMap((row) => row.d.filter((d) => !isThread(d)))),
    ),
  ]
  return system.sizeUnit === 'mm' ? sizes.sort((a, b) => sizeNumber(a) - sizeNumber(b)) : sizes
}

/** Weitere Fittings (gerade Fittings, Winkel) einer Bezeichnung, die ein Ende in dieser Abmessung haben */
export interface ExtraFitting {
  /** label des Fittings, z. B. „Muffe“ */
  label: string
  group: string
  picks: { key: string; fitting: PipeCutFitting; row: PipeCutRow }[]
}

/** Pressseite (Z, L, Z*) des Bogens mit Einsteckende gleich dem Bogen i/i gleicher Größe und gleichen Winkels? */
export function spigotLikeElbow(system: PipeCutSystem, fitting: PipeCutFitting, row: PipeCutRow): boolean {
  const elbow = elbowPick(system, row.d[0]!, fitting.angle!)?.row
  if (!elbow || elbow.z[0] !== row.z[0] || elbow.l?.[0] !== row.l?.[0]) return false
  return !row.zPrevious || row.zPrevious[0] === (elbow.zPrevious?.[0] ?? elbow.z[0])
}

/** Weitere Fittings mit einem Ende in dieser Abmessung, nach Bezeichnung zusammengefasst; gleiche Enden zuerst */
export function extraFittings(system: PipeCutSystem, size: string): ExtraFitting[] {
  const byLabel = new Map<string, ExtraFitting>()
  for (const fitting of system.fittings) {
    if (fitting.type !== 'inline' && fitting.type !== 'angle') continue
    fitting.rows.forEach((row, index) => {
      if (!row.d.includes(size)) return
      // Bögen mit Einsteckende sind vollständig hinterlegt (für die Direktverbindung im Rechner);
      // beim Nachschlagen nur zeigen, wenn die Pressseite vom Bogen i/i abweicht
      if (isSpigotElbow(fitting) && spigotLikeElbow(system, fitting, row)) return
      const label = fitting.label!
      if (!byLabel.has(label)) byLabel.set(label, { label, group: fitting.group!, picks: [] })
      byLabel.get(label)!.picks.push({ key: `${fitting.key}:${index}`, fitting, row })
    })
  }
  const equal = (row: PipeCutRow) => row.d.every((d) => d === size)
  return [...byLabel.values()].map((extra) => ({
    ...extra,
    picks: [...extra.picks.filter((pick) => equal(pick.row)), ...extra.picks.filter((pick) => !equal(pick.row))],
  }))
}

const FRACTIONS: Record<string, number> = { '⅛': 0.125, '¼': 0.25, '⅜': 0.375, '½': 0.5, '⅝': 0.625, '¾': 0.75 }

/** Zahlenwert zum Sortieren, z. B. „76,1“, „1 ¼“ oder „Rp ½“ */
const sizeValue = (size: string) =>
  Number(size.replace(',', '.').match(/\d+(\.\d+)?/)?.[0] ?? 0) + [...size].reduce((sum, char) => sum + (FRACTIONS[char] ?? 0), 0)

/** Abmessung am anderen Ende eines Fittings mit zwei Anschlüssen */
export const otherSize = (row: PipeCutRow, size: string): string => (row.d[0] === size ? row.d[1]! : row.d[0]!)

/** Mögliche zweite Größen zu dieser Größe: Mitte der T-Stücke und anderes Ende der weiteren Fittings, aufsteigend */
export function secondSizes(system: PipeCutSystem, size: string): { pipes: string[]; inner: string[]; outer: string[] } {
  const all = [
    ...new Set([
      ...teesFrom(system, size).map(({ row }) => row.d[TEE_BRANCH]!),
      ...extraFittings(system, size).flatMap(({ picks }) => picks.map(({ row }) => otherSize(row, size))),
    ]),
  ].sort((a, b) => sizeValue(a) - sizeValue(b))
  return {
    pipes: all.filter((d) => !isThread(d)),
    inner: all.filter((d) => d.startsWith('Rp ')),
    outer: all.filter((d) => d.startsWith('R ')),
  }
}

/** Was an einem Ende sitzt */
export type EndKind = 'none' | 'elbow' | 'teeRun' | 'teeBranch'

export interface EndChoice {
  /** z. B. „elbow:90“, „teeRun“, „teeBranch“, „none“ */
  key: string
  kind: EndKind
  label: string
  angle?: number
}

/** Ein konkretes Fitting an einem Ende: Tabellenzeile und Anschluss */
export interface FittingPick {
  /** fitting.key:Zeile:Anschluss */
  key: string
  fitting: PipeCutFitting
  row: PipeCutRow
  leg: number
  /** z. B. „22 × 15 × 22“ */
  label: string
}

const elbows = (system: PipeCutSystem) => system.fittings.filter((fitting) => fitting.type === 'elbow')
const tees = (system: PipeCutSystem) => system.fittings.filter((fitting) => fitting.type === 'tee')

/** Wahlmöglichkeiten für ein Ende bei dieser Abmessung: Bögen je Winkel (groß zuerst), T-Stück, ohne Fitting */
export function endChoices(system: PipeCutSystem, size: string): EndChoice[] {
  const angles = [
    ...new Set(
      elbows(system)
        .filter((fitting) => fitting.rows.some((row) => row.d[0] === size))
        .map((fitting) => fitting.angle!),
    ),
  ].sort((a, b) => b - a)
  const choices: EndChoice[] = angles.map((angle) => ({ key: `elbow:${angle}`, kind: 'elbow', label: `Bogen ${angle}°`, angle }))
  if (teePicks(system, size, 'teeRun').length > 0) choices.push({ key: 'teeRun', kind: 'teeRun', label: 'T-Stück, Durchgang' })
  if (teePicks(system, size, 'teeBranch').length > 0) choices.push({ key: 'teeBranch', kind: 'teeBranch', label: 'T-Stück, Abzweig' })
  choices.push({ key: 'none', kind: 'none', label: 'Ohne Fitting (Rohrende)' })
  return choices
}

const teeLabel = (system: PipeCutSystem, row: PipeCutRow) =>
  row.d.join(' × ') + (system.sizeUnit === 'inch' ? '″' : '')

/**
 * T-Stücke, in die ein Rohr dieser Abmessung am Durchgang bzw. Abzweig passt. Gleiche T-Stücke zuerst.
 * Hat ein T-Stück beide Durchgänge in dieser Abmessung, aber verschiedene Z-Maße, gibt es beide Seiten zur Wahl.
 */
export function teePicks(system: PipeCutSystem, size: string, kind: 'teeRun' | 'teeBranch'): FittingPick[] {
  const picks: FittingPick[] = []
  for (const fitting of tees(system)) {
    fitting.rows.forEach((row, index) => {
      const legs = kind === 'teeBranch' ? [TEE_BRANCH] : [TEE_RUN_A, TEE_RUN_B]
      const matching = legs.filter((leg) => row.d[leg] === size)
      const sameRun = matching.length === 2 && row.z[TEE_RUN_A] === row.z[TEE_RUN_B]
      for (const leg of sameRun ? [TEE_RUN_A] : matching) {
        const side = matching.length === 2 && !sameRun ? (leg === TEE_RUN_A ? ' (Seite d1)' : ' (Seite d3)') : ''
        picks.push({ key: `${fitting.key}:${index}:${leg}`, fitting, row, leg, label: teeLabel(system, row) + side })
      }
    })
  }
  const equal = (pick: FittingPick) => pick.row.d.every((d) => d === size)
  return [...picks.filter(equal), ...picks.filter((pick) => !equal(pick))]
}

/** T-Stücke mit Durchgang d1 in dieser Abmessung, je Kombination d1 × d2 × d3 einmal (erste Zeile im Inhalt) */
export function teesFrom(system: PipeCutSystem, size: string): { fitting: PipeCutFitting; row: PipeCutRow }[] {
  const seen = new Set<string>()
  return tees(system).flatMap((fitting) =>
    fitting.rows.flatMap((row) => {
      const key = row.d.join('×')
      if (row.d[TEE_RUN_A] !== size || seen.has(key)) return []
      seen.add(key)
      return [{ fitting, row }]
    }),
  )
}

/** Bogen mit diesem Winkel und dieser Abmessung (erste passende Zeile im Inhalt) */
export function elbowPick(system: PipeCutSystem, size: string, angle: number): FittingPick | undefined {
  for (const fitting of elbows(system)) {
    if (fitting.angle !== angle) continue
    const index = fitting.rows.findIndex((row) => row.d[0] === size)
    if (index >= 0) return { key: `${fitting.key}:${index}:0`, fitting, row: fitting.rows[index]!, leg: 0, label: `Bogen ${angle}°` }
  }
  return undefined
}

/** Anfangs- bzw. Endelement im Rechner: woran das Maß beginnt oder endet */
export type ElementKind = 'elbowCenter' | 'teeCenter' | 'stop' | 'elbowFront' | 'teeFront'

export const isElbowElement = (kind: ElementKind) => kind === 'elbowCenter' || kind === 'elbowFront'
export const isTeeElement = (kind: ElementKind) => kind === 'teeCenter' || kind === 'teeFront'
export const isFrontElement = (kind: ElementKind) => kind === 'elbowFront' || kind === 'teeFront'

/** Winkel der Bögen in dieser Abmessung, groß zuerst */
export const elbowAngles = (system: PipeCutSystem, size: string): number[] =>
  endChoices(system, size).flatMap((choice) => (choice.kind === 'elbow' ? [choice.angle!] : []))

export interface TeeOption {
  /** fitting.key:Zeile */
  key: string
  /** Überschrift in der Auswahlliste */
  group: 'Gleich' | 'Reduziert' | 'Mit Gewindeabgang'
  label: string
  fitting: PipeCutFitting
  row: PipeCutRow
}

/** T-Stücke, in die ein Rohr dieser Abmessung passt (an irgendeinem Anschluss), je Kombination einmal; ohne size alle */
export function teesWith(system: PipeCutSystem, size?: string): TeeOption[] {
  const seen = new Set<string>()
  const options = tees(system).flatMap((fitting) =>
    fitting.rows.flatMap((row, index): TeeOption[] => {
      const label = teeLabel(system, row)
      if ((size !== undefined && !row.d.includes(size)) || seen.has(label)) return []
      seen.add(label)
      const group = row.d.some(isThread) ? 'Mit Gewindeabgang' : row.d.every((d) => d === row.d[0]) ? 'Gleich' : 'Reduziert'
      return [{ key: `${fitting.key}:${index}`, group, label, fitting, row }]
    }),
  )
  return (['Gleich', 'Reduziert', 'Mit Gewindeabgang'] as const).flatMap((group) => options.filter((option) => option.group === group))
}

/**
 * Anschlüsse des T-Stücks, in denen ein Rohr stecken kann: Durchgang oder Mitte (Abgang). Mit size nur die passenden.
 * Die beiden Durchgänge sind zusammengefasst, wenn Abmessung und Maß (Z-Maß bzw. ab Vorderkante Einschubtiefe) gleich sind.
 */
export function teeLegOptions(system: PipeCutSystem, tee: TeeOption, front: boolean, size?: string): { leg: number; label: string }[] {
  const { row } = tee
  const value = (leg: number) =>
    front ? String(row.l ? Math.round((row.l[leg]! - row.z[leg]!) * 10) : '') : `${row.z[leg]}|${row.zPrevious?.[leg] ?? ''}`
  const sameRunSize = row.d[TEE_RUN_A] === row.d[TEE_RUN_B]
  const merged = sameRunSize && value(TEE_RUN_A) === value(TEE_RUN_B)
  const sameSize = row.d.every((d) => d === row.d[0])
  return (merged ? [TEE_RUN_A, TEE_BRANCH] : [TEE_RUN_A, TEE_BRANCH, TEE_RUN_B])
    .filter((leg) => !isThread(row.d[leg]!) && (size === undefined || row.d[leg] === size))
    .map((leg) => {
      const side = !merged && sameRunSize && leg !== TEE_BRANCH ? (leg === TEE_RUN_A ? ' d1' : ' d3') : ''
      const text = sameSize ? '' : ` (${sizeText(system, row.d[leg]!)})`
      return { leg, label: `${leg === TEE_BRANCH ? 'Mitte' : 'Durchgang'}${side}${text}` }
    })
}

/** Ein Ende der Rechnung */
export interface CutEnd {
  /** Fitting oder undefined bei freiem Rohrende */
  pick?: FittingPick
  /** Abstand Wand bis Rohrachse in mm, wenn das Maß an einer Wand endet; sonst 0 */
  wall: number
  /** true: Maß beginnt an der Vorderkante dieses Fittings; das Rohr steckt um die Einstecktiefe darin */
  front?: boolean
}

/** Einstecktiefe L − Z des Anschlusses, wenn die Quelle L nennt */
export const insertionDepth = (pick: FittingPick): number | undefined =>
  pick.row.l ? Math.round((pick.row.l[pick.leg]! - pick.row.z[pick.leg]!) * 10) / 10 : undefined

/** Einschubtiefe an einem Pressanschluss eines geraden Fittings oder Winkels */
export interface SocketDepth {
  /** Abmessung des Anschlusses */
  d: string
  depth: number
  /** true: nicht aus L − Z dieser Zeile bestimmbar, sondern vom Bogen 90° gleicher Größe übernommen */
  approximate: boolean
}

/** Einschubtiefen der Pressanschlüsse; Gewinde und Einsteckenden haben keine */
export function socketDepths(system: PipeCutSystem, fitting: PipeCutFitting, row: PipeCutRow): SocketDepth[] {
  if (!row.l || !fitting.ends) return []
  const total = Math.round((row.l[0]! - row.z[0]!) * 10) / 10
  const sockets = row.d.filter((_, index) => fitting.ends![index] === 'press')
  const exact = (d: string, depth: number): SocketDepth => ({ d, depth, approximate: false })
  const threadInside = fitting.type === 'inline' && fitting.ends.includes('female')
  if (!threadInside) {
    if (sockets.length === 1) return [exact(sockets[0]!, total)]
    // Halbe Millimeter entstehen nur, weil der Hersteller L und Z einzeln rundet
    if (sockets.length === 2 && sockets[0] === sockets[1] && Number.isInteger(total / 2)) return [exact(sockets[0]!, total / 2)]
  }
  // L − Z enthält hier zwei verschiedene Tiefen bzw. die Gewindelänge: vom Bogen übernehmen, wenn es zur Summe passt
  const depths = sockets.map((d) => {
    const elbow = elbowPick(system, d, 90)
    return elbow ? insertionDepth(elbow) : undefined
  })
  if (depths.some((depth) => depth === undefined)) return []
  const rest = total - depths.reduce<number>((sum, depth) => sum + depth!, 0)
  if (threadInside ? rest <= 0 : Math.abs(rest) > 2) return []
  return [...new Set(sockets)].map((d) => ({ d, depth: depths[sockets.indexOf(d)]!, approximate: true }))
}

export const endZ = (end: CutEnd): number => (end.pick && !end.front ? end.pick.row.z[end.pick.leg]! : 0)
export const endZPrevious = (end: CutEnd): number | undefined =>
  !end.front && end.pick?.row.zPrevious ? end.pick.row.zPrevious[end.pick.leg] : undefined
/** Zugabe an einem Vorderkanten-Ende (Einstecktiefe), sonst 0 */
export const endAllowance = (end: CutEnd): number => (end.front && end.pick ? (insertionDepth(end.pick) ?? 0) : 0)

export interface CutResult {
  /** Zuschnittlänge in mm */
  length: number
  /** Zuschnitt, wenn ältere Ausführungen (zPrevious) verbaut sind; nur wenn es sich unterscheidet */
  previousLength?: number
}

/** Rohrlänge = gemessenes Maß + Einstecktiefen (Vorderkante) − Wandabstände − Z-Maße (alles in mm) */
/** Mindestabstand zwischen zwei Pressstellen laut Hersteller */
export type PressGap = NonNullable<PipeCutSystem['pressGap']>[number]

export interface MinPipe {
  /** Mindestrohrlänge in mm: beide Einschubtiefen plus kleinster zulässiger Pressabstand */
  min: number
  depths: [number, number]
  /** Herstellerangaben zum Pressabstand für diese Abmessung (z. B. je Pressbacke und Pressring); leer = keine Angabe */
  gaps: PressGap[]
  /** kleinster Pressabstand, der in min steckt */
  gap?: PressGap
}

/**
 * Mindestrohrlänge zwischen zwei Fittings: Das Rohr muss in beiden bis zum Anschlag stecken (Einschubtiefen L − Z)
 * und zwischen den Pressstellen muss der Mindestabstand des Herstellers frei bleiben. Ohne bekannte Einschubtiefen undefined.
 */
export function minPipeLength(system: PipeCutSystem, size: string, picks: readonly [FittingPick | undefined, FittingPick | undefined]): MinPipe | undefined {
  const [first, second] = picks
  if (!first || !second) return undefined
  const e1 = insertionDepth(first)
  const e2 = insertionDepth(second)
  if (e1 === undefined || e2 === undefined) return undefined
  const gaps = (system.pressGap ?? []).filter((gap) => gap.d.includes(size))
  const gap = gaps.reduce<PressGap | undefined>((best, candidate) => (!best || candidate.a < best.a ? candidate : best), undefined)
  return { min: e1 + e2 + (gap?.a ?? 0), depths: [e1, e2], gaps, gap }
}

export interface DirectConnection {
  /** Bogen mit Einsteckende (i/a) und Bogen i/i, das Einsteckende steckt bis zum Anschlag im Bogen i/i */
  spigot: FittingPick
  elbow: FittingPick
  /** Mittenmaß zwischen den Bögen: Mitte bis Ende des Einsteckendes + Z des Bogens i/i */
  center: number
  /** Versatz, den die Direktverbindung ergibt */
  offset: number
}

/**
 * Versprung ohne Rohrstück: ein Bogen mit Einsteckende direkt in einem Bogen i/i gleichen Winkels.
 * Mittenmaß = Einsteckende (Mitte bis Ende) + Z-Maß des Bogens i/i; Versatz = Mittenmaß × sin(Winkel). Je Ausführung ein Eintrag.
 */
export function directConnections(system: PipeCutSystem, size: string, angle: number): DirectConnection[] {
  const elbow = elbowPick(system, size, angle)
  if (!elbow) return []
  return system.fittings.flatMap((fitting) =>
    isSpigotElbow(fitting) && fitting.angle === angle
      ? fitting.rows.flatMap((row, index) => {
          if (row.d[0] !== size) return []
          const spigot: FittingPick = { key: `${fitting.key}:${index}:1`, fitting, row, leg: 1, label: fitting.label! }
          const center = row.z[1]! + elbow.row.z[0]!
          return [{ spigot, elbow, center, offset: center * Math.sin((angle * Math.PI) / 180) }]
        })
      : [],
  )
}

/** Versprung mit zwei Bögen: Versatz der parallelen Leitungsachsen in mm, Ablenkwinkel der Bögen */
export interface OffsetResult extends CutResult {
  /** Mittenmaß auf der Schräge (Bogenmitte bis Bogenmitte) */
  diagonal: number
  /** Versatz der Achsen, ggf. nach Abzug des Wandabstands */
  offset: number
}

/**
 * Rohrlänge im Versprung zwischen zwei Bögen gleichen Winkels: Die Schräge zwischen den Bogenmitten ist
 * Versatz / sin(Winkel), bei 45° also Versatz × √2; davon gehen die Z-Maße beider Bögen ab.
 * wall: Wandabstand der neuen Leitung, wenn der Versatz als Wand bis Achse der anderen Leitung gemessen ist.
 */
export function offsetCutLength(measure: number, wall: number, angle: number, ends: readonly [FittingPick, FittingPick]): OffsetResult {
  const offset = measure - wall
  const diagonal = offset / Math.sin((angle * Math.PI) / 180)
  const z = (pick: FittingPick) => pick.row.z[pick.leg]!
  const zPrevious = (pick: FittingPick) => pick.row.zPrevious?.[pick.leg] ?? z(pick)
  const length = diagonal - z(ends[0]) - z(ends[1])
  const previousLength = diagonal - zPrevious(ends[0]) - zPrevious(ends[1])
  return { offset, diagonal, length, ...(previousLength !== length && { previousLength }) }
}

export function pipeCutLength(measure: number, ends: readonly CutEnd[]): CutResult {
  const walls = ends.reduce((sum, end) => sum + end.wall - endAllowance(end), 0)
  const length = measure - walls - ends.reduce((sum, end) => sum + endZ(end), 0)
  const hasPrevious = ends.some((end) => endZPrevious(end) !== undefined)
  if (!hasPrevious) return { length }
  const previousLength = measure - walls - ends.reduce((sum, end) => sum + (endZPrevious(end) ?? endZ(end)), 0)
  return previousLength === length ? { length } : { length, previousLength }
}

/** Fundstelle als Text, z. B. „Viega Online-Katalog, Profipress-Bogen 90° - Modell 2416, Reiter „Z-Maße““ */
export function pipeCutRefText(tool: PipeCutTool, ref: PipeCutRef): string {
  const source = tool.sources.find((candidate) => candidate.key === ref.source)
  return `${source?.name ?? ref.source}, ${ref.where}`
}

function duplicates(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

const resolved = new WeakMap<PipeCutTool, PipeCutTool>()

/** Setzt die über sameAs mitgenutzten Zeilen ein; Ergebnis je Tool gemerkt */
export function resolvePipeCutTool(tool: PipeCutTool): PipeCutTool {
  const known = resolved.get(tool)
  if (known) return known
  const rowsOf = (fitting: PipeCutFitting): PipeCutRow[] => {
    const { sameAs } = fitting
    if (!sameAs) return fitting.rows
    const origin = tool.systems.find((system) => system.key === sameAs.system)?.fittings.find((other) => other.key === sameAs.fitting)
    const shared = (origin?.rows ?? []).flatMap((row) => {
      const article = sameAs.articles[row.d.join('×')]
      if (article === undefined) return []
      const { article: _own, ...values } = row
      return [article ? { ...values, article } : values]
    })
    return [...shared, ...fitting.rows]
  }
  const result: PipeCutTool = {
    ...tool,
    systems: tool.systems.map((system) => ({
      ...system,
      fittings: system.fittings.map(({ sameAs, ...fitting }) => ({ ...fitting, rows: rowsOf({ ...fitting, sameAs }) })),
    })),
  }
  resolved.set(tool, result)
  resolved.set(result, result)
  return result
}

/** Prüft die Verweise selbst: Ziel vorhanden, gleicher Hersteller, gleiche Art, keine Kette, jede Abmessung vorhanden */
function checkSameAs(tool: PipeCutTool): string[] {
  const issues: string[] = []
  for (const system of tool.systems) {
    for (const fitting of system.fittings) {
      const { sameAs } = fitting
      if (!sameAs) continue
      const at = `systems (${system.key}), ${fitting.key}: sameAs`
      const target = tool.systems.find((candidate) => candidate.key === sameAs.system)
      const origin = target?.fittings.find((candidate) => candidate.key === sameAs.fitting)
      if (!target || !origin) issues.push(`${at}: "${sameAs.system}/${sameAs.fitting}" gibt es nicht`)
      else {
        if (target.manufacturer !== system.manufacturer) issues.push(`${at}: nur innerhalb eines Herstellers`)
        if (origin.type !== fitting.type || origin.angle !== fitting.angle) issues.push(`${at}: andere Fittingart`)
        if (origin.sameAs) issues.push(`${at}: Ziel verweist selbst weiter`)
        for (const size of Object.keys(sameAs.articles)) {
          if (!origin.rows.some((row) => row.d.join('×') === size)) issues.push(`${at}: Abmessung ${size} fehlt beim Ziel`)
        }
      }
    }
  }
  return issues
}

export function checkPipeCutTool(raw: PipeCutTool): string[] {
  const issues: string[] = checkSameAs(raw)
  const tool = resolvePipeCutTool(raw)
  const sourceKeys = tool.sources.map((source) => source.key)
  const used = new Set<string>()
  const checkRef = (ref: PipeCutRef | undefined, where: string) => {
    if (!ref) return
    if (!sourceKeys.includes(ref.source)) issues.push(`${where}: unbekannte Quelle "${ref.source}"`)
    used.add(ref.source)
  }
  for (const value of duplicates(sourceKeys)) issues.push(`sources: key "${value}" doppelt vergeben`)
  for (const value of duplicates(tool.systems.map((system) => system.key))) issues.push(`systems: key "${value}" doppelt vergeben`)

  for (const system of tool.systems) {
    const where = `systems (${system.key})`
    checkRef(system.noticeRef, where)
    checkRef(system.contourRef, where)
    checkRef(system.descriptionRef, where)
    checkRef(system.materialRef, where)
    system.pressGap?.forEach((gap) => checkRef(gap.ref, where))
    if (Boolean(system.material) !== Boolean(system.materialRef)) issues.push(`${where}: material und materialRef gehören zusammen`)
    if (Boolean(system.description) !== Boolean(system.descriptionRef)) issues.push(`${where}: description und descriptionRef gehören zusammen`)
    if (Boolean(system.contour) !== Boolean(system.contourRef)) issues.push(`${where}: contour und contourRef gehören zusammen`)
    if (system.contourXl && (!system.contour || system.sizeUnit !== 'mm')) issues.push(`${where}: contourXl nur mit contour und Größen in mm`)
    if (system.noticeRef && !system.notice) issues.push(`${where}: noticeRef ohne notice`)
    for (const value of duplicates(system.fittings.map((fitting) => fitting.key))) issues.push(`${where}: Fitting "${value}" doppelt`)
    const hasPrevious = system.fittings.some((fitting) => fitting.rows.some((row) => row.zPrevious))
    if (hasPrevious && !system.previousLabel) issues.push(`${where}: zPrevious ohne previousLabel`)
    // Gleiche Bogen-Abmessung in zwei Fittings wäre mehrdeutig
    const elbowKeys: string[] = []
    for (const fitting of system.fittings) {
      const at = `${where}, ${fitting.key}`
      checkRef(fitting.ref, at)
      // Anzahl Abmessungen (d) und Z-Maße (z, zPrevious, l) je Art
      const shape = { elbow: [1, 1], tee: [3, 3], inline: [2, 1], angle: [2, 2] }[fitting.type]
      const [dCount, zCount] = shape
      if (fitting.type === 'elbow' && fitting.angle === undefined) issues.push(`${at}: Bogen ohne angle`)
      const spigotElbow = isSpigotElbow(fitting)
      if (fitting.type !== 'elbow' && fitting.angle !== undefined && !spigotElbow) issues.push(`${at}: angle nur bei Bögen`)
      if (spigotElbow && fitting.angle === undefined) issues.push(`${at}: Bogen mit Einsteckende ohne angle`)
      const extra = fitting.type === 'inline' || fitting.type === 'angle'
      if (extra && (!fitting.label || !fitting.group || !fitting.ends)) issues.push(`${at}: label, group und ends Pflicht`)
      if (!extra && (fitting.group || fitting.ends || fitting.crossover)) issues.push(`${at}: group, ends und crossover nur bei inline und angle`)
      if (fitting.rows.length === 0) issues.push(`${at}: keine Zeilen`)
      fitting.rows.forEach((row, index) => {
        const rowAt = `${at}, rows[${index}] (${row.d.join('×')})`
        if (row.d.length !== dCount || row.z.length !== zCount) issues.push(`${rowAt}: ${dCount} Werte für d und ${zCount} für z erwartet`)
        if (row.zPrevious && row.zPrevious.length !== zCount) issues.push(`${rowAt}: ${zCount} Werte für zPrevious erwartet`)
        if (row.l && row.l.length !== zCount) issues.push(`${rowAt}: ${zCount} Werte für l erwartet`)
        // Am Einsteckende eines Bogens gibt es keinen Rohranschlag: dort ist Z = L (Mitte bis Ende des Einsteckendes)
        const spigotLeg = (leg: number) => spigotElbow && fitting.ends![leg] === 'spigot'
        if (row.l?.some((l, leg) => !spigotLeg(leg) && l <= row.z[leg]!)) issues.push(`${rowAt}: L muss größer als Z sein`)
        if (row.l?.some((l, leg) => spigotLeg(leg) && l !== row.z[leg])) issues.push(`${rowAt}: am Einsteckende muss Z = L sein`)
        if (fitting.type === 'elbow') elbowKeys.push(`${fitting.angle}° d${row.d[0]}`)
      })
      for (const value of duplicates(fitting.rows.map((row) => row.d.join('×')))) issues.push(`${at}: Abmessung ${value} doppelt`)
    }
    for (const value of duplicates(elbowKeys)) issues.push(`${where}: Bogen ${value} in mehreren Fittings`)
  }
  for (const source of sourceKeys) if (!used.has(source)) issues.push(`sources (${source}): wird nirgends zitiert`)
  tool.todos.forEach((todo, index) => {
    if (!todo.startsWith(TODO_PREFIX)) issues.push(`todos[${index}]: muss mit „${TODO_PREFIX}“ beginnen`)
  })
  if (tool.todos.length > 0 && tool.status === 'verified') issues.push('todos: bei verified nicht erlaubt')
  return issues
}

/** Suchbegriffe für die globale Suche */
export function pipeCutKeywords(tool: PipeCutTool): string[] {
  return [
    ...tool.keywords,
    ...tool.systems.flatMap((system) => [system.label, `${system.manufacturer} ${system.label}`, system.manufacturer]),
    ...tool.systems.flatMap((system) => system.fittings.flatMap((fitting) => (fitting.model ? [fitting.model] : []))),
  ]
}
