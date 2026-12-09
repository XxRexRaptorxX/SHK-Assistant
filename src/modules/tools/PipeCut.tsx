import { useId, type ReactNode } from 'react'
import { useScopedState } from '../../lib/sessionState'
import { fieldBase } from '../../components/surfaces'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import {
  AngleSketch,
  CutSketch,
  OffsetSketch,
  FittingSketch,
  InlineSketch,
  TeeSketch,
  TileGrid,
  type InlineKind,
  type SketchElement,
  type SketchLeg,
  type SketchMeasure,
  type SketchTile,
  type TileValue,
} from './PipeCutSketch'
import {
  elbowAngles,
  contourFor,
  elbowPick,
  endChoices,
  endZ,
  endZPrevious,
  extraFittings,
  insertionDepth,
  isElbowElement,
  isFrontElement,
  isTeeElement,
  isThread,
  otherSize,
  pipeCutLength,
  offsetCutLength,
  minPipeLength,
  directConnections,
  type MinPipe,
  type PressGap,
  pipeCutRefText,
  resolvePipeCutTool,
  secondSizes,
  sizeText,
  socketDepths,
  isSpigotElbow,
  systemSizes,
  teeLegOptions,
  teesFrom,
  teesWith,
  TEE_BRANCH,
  TEE_RUN_A,
  TEE_RUN_B,
  type CutEnd,
  type ElementKind,
  type FittingPick,
  type PipeCutFitting,
  type PipeCutRow,
  type PipeCutSystem,
  type PipeCutTool,
  type TeeOption,
} from './pipeCutTool'

/** Rechen-Einheit aller Längen */
const MM = 'mm'
const LENGTH_UNITS = alternativeUnits(MM)

const resultCard = 'mt-6 rounded-2xl border-2 border-accent bg-surface p-4'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'
const info = 'mt-3 rounded-xl border-2 border-line bg-raised p-3 text-base'

/** Vorbelegte Einheit im Rechner: auf der Baustelle wird meist in cm gemessen */
const CALC_UNIT = 'cm'

/** Nachkommastellen je Einheit, damit ein ganzer bzw. halber Millimeter sichtbar bleibt */
const UNIT_DECIMALS: Record<string, number> = { mm: 1, cm: 2, dm: 3, m: 4, in: 2, ft: 3 }

/** Länge (mm) in der Einheit der Eingabe, z. B. „95,5 cm“; überflüssige Nullen am Ende entfallen */
export function lengthText(mm: number, unit: string): string {
  if (unit === MM) return mmText(mm)
  const value = math.unit(mm, MM).toNumber(unit)
  const decimals = UNIT_DECIMALS[unit] ?? 2
  const rounded = Number(value.toFixed(decimals))
  const shown = String(rounded).split('.')[1]?.length ?? 0
  return `${formatNumber(rounded, shown)} ${formatAnyUnit(unit)}`
}

/** Länge in mm: ganze mm ohne, sonst eine Nachkommastelle */
export const mmText = (value: number) => {
  const rounded = Math.round(value * 10) / 10
  return `${formatNumber(rounded, Number.isInteger(rounded) ? 0 : 1)} mm`
}

/** Eingabe in mm umrechnen: leer = undefined, error = keine gültige, nicht negative Zahl */
export function readLength(input: string, unit: string): { mm: number | undefined; error: boolean } {
  if (input.trim() === '') return { mm: undefined, error: false }
  const value = parseDecimal(input)
  if (value === undefined || value < 0) return { mm: undefined, error: true }
  return { mm: unit === MM ? value : math.unit(value, unit).toNumber(MM), error: false }
}

function LengthField({
  id,
  label,
  hint,
  value,
  unit,
  onChange,
  onUnitChange,
}: {
  id: string
  label: string
  hint?: string
  value: string
  unit: string
  onChange: (value: string) => void
  onUnitChange: (unit: string) => void
}) {
  const { error } = readLength(value, unit)
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block font-semibold">
        {label}
        <span className="sr-only"> in {formatAnyUnit(unit)}</span>
      </label>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-invalid={error}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldBase} w-32 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
        />
        <UnitSelect id={`${id}-unit`} label={`Einheit für ${label}`} units={LENGTH_UNITS} value={unit} onChange={onUnitChange} />
      </div>
      {error && <p className={warning}>Bitte eine Zahl ab 0 eingeben.</p>}
    </div>
  )
}

// ---------- Maße nachschlagen ----------

/** Zahl in mm ohne Einheit, z. B. „23“ oder „49,5“ */
const numberText = (value: number) => {
  const rounded = Math.round(value * 10) / 10
  return formatNumber(rounded, Number.isInteger(rounded) ? 0 : 1)
}

const TEE_LEG_NAMES = ['Durchgang d1', 'Mitte d2', 'Durchgang d3'] as const
const TEE_KEY = 'tee'

/** Großes Feld mit Skizze und allen Maßen eines Anschlusses */
function LegValues({
  system,
  row,
  leg,
  title,
  size,
}: {
  system: PipeCutSystem
  row: PipeCutRow
  leg: number
  title?: string
  size?: string
}) {
  const z = row.z[leg]!
  const previous = row.zPrevious?.[leg]
  return (
    <li className="rounded-lg bg-raised p-2 text-center">
      {title && <span className="block text-sm text-muted">{title}</span>}
      {size && <span className="block font-semibold">{size}</span>}
      <span className="block text-lg font-bold text-accent">Z = {numberText(z)}</span>
      {row.l && (
        <>
          {isThread(row.d[leg]!) ? (
            <span className="block">L − Z = {numberText(row.l[leg]! - z)} (Gewinde)</span>
          ) : (
            <span className="block text-lg font-bold">e = {numberText(row.l[leg]! - z)}</span>
          )}
          <span className="block">L = {numberText(row.l[leg]!)}</span>
        </>
      )}
      {previous !== undefined && previous !== z && (
        <span className="block text-sm">
          {system.previousLabel}: Z* = {numberText(previous)}
        </span>
      )}
    </li>
  )
}

/**
 * Werkstoffe des Systems in Grau unter dem Namen, immer gleich aufgebaut: „Fitting“ und „Rohr“ als Beschriftung,
 * daneben die Werkstoffe (Metalle mit Kurzname und Werkstoffnummer, Kunststoffe ausgeschrieben). Ohne Angabe: kurze Notiz.
 */
function SystemMaterial({ system, className = '' }: { system: PipeCutSystem; className?: string }) {
  const { material } = system
  if (!material) return <p className={`text-sm text-muted ${className}`}>{system.note}</p>
  const rows: [string, string[] | undefined][] = [
    ['Fitting', material.fitting],
    ['Rohr', material.pipe],
  ]
  return (
    <dl aria-label="Werkstoffe" className={`grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm leading-snug text-muted ${className}`}>
      {rows.map(([label, items]) =>
        items ? (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            {/* Jeder Werkstoff bleibt zusammen, umbrochen wird nur zwischen den Einträgen */}
            <dd>
              {items.map((item, index) => (
                <span key={item}>
                  {index > 0 && ' · '}
                  <span className={item.length <= 30 ? 'whitespace-nowrap' : undefined}>{item}</span>
                </span>
              ))}
            </dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}

/**
 * Mindestrohrlänge zwischen zwei Fittings: immer als kleine Zeile, als Warnung, wenn das Rohr kürzer ist.
 * Mindestrohrlänge = Einschubtiefe 1 + Mindestabstand der Pressstellen (Hersteller) + Einschubtiefe 2
 */
function MinPipeNote({ tool, minPipe, length }: { tool: PipeCutTool; minPipe: MinPipe; length: number }) {
  const [e1, e2] = minPipe.depths
  const { gap, gaps } = minPipe
  const short = length < minPipe.min - 0.05
  const toolText = (g: PressGap) => (g.tool ? ` mit ${g.tool}` : '')
  const others = gaps.filter((g) => g !== gap && g.a !== gap?.a)
  const formula = `${mmText(e1)} + ${gap ? `${mmText(gap.a)} + ` : ''}${mmText(e2)}`
  return (
    <div className={short ? warning : 'mt-3 text-sm text-muted'} role={short ? 'alert' : undefined}>
      <p>
        {short ? 'Rohr zu kurz: ' : ''}Mindestrohrlänge <strong>{mmText(minPipe.min)}</strong> ({formula})
      </p>
      <p className={short ? 'mt-1 text-sm font-normal' : ''}>
        Das Rohr muss in beiden Fittings bis zum Anschlag stecken (Einschubtiefen {mmText(e1)} und {mmText(e2)})
        {gap
          ? `, dazwischen ${mmText(gap.a)} Abstand der Pressstellen${toolText(gap)} laut Hersteller`
          : '; einen Mindestabstand der Pressstellen nennt die Quelle für dieses System nicht, im Zweifel beim Hersteller nachsehen'}
        .{others.map((g) => ` Mit ${g.tool ?? 'anderem Werkzeug'}: ${mmText(g.a)} Abstand.`).join('')}
      </p>
      {/* In der Warnung in Textfarbe der Warnung, sonst grau (Grau auf Orange wäre nicht lesbar) */}
      {gap && <p className={`mt-1 text-sm font-normal ${short ? '' : 'text-muted'}`}>Quelle Pressabstand: {pipeCutRefText(tool, gap.ref)}</p>}
    </div>
  )
}

/** Was Z (bzw. Z1/Z2) bei geraden Fittings und Winkeln bemaßt */
function extraMeaning(fitting: PipeCutFitting): string {
  if (isSpigotElbow(fitting)) {
    return 'Pressseite: Z = Mitte bis Rohranschlag, L = Mitte bis Vorderkante; Einsteckende: L = Mitte bis Ende des Einsteckendes (steckt im nächsten Pressfitting)'
  }
  if (fitting.type === 'angle') {
    return 'Z1 = Mitte bis Rohranschlag, Z2 = Mitte bis Ende des eingeschraubten Gewindes, L1/L2 = Mitte bis Vorderkante'
  }
  const [first, second] = fitting.ends!
  const z =
    first === 'spigot'
      ? 'Anfang des Einsteckendes bis Rohranschlag'
      : second === 'male'
        ? 'Rohranschlag bis Ende des Außengewindes'
        : second === 'female'
          ? 'Rohranschlag bis Ende des eingeschraubten Gewindes'
          : 'Abstand zwischen den beiden Rohrenden'
  return `Z = ${z}, L = Gesamtlänge`
}

function ExtraSketch({ fitting, measure, className }: { fitting: PipeCutFitting; measure: SketchMeasure; className: string }) {
  if (isSpigotElbow(fitting)) return <FittingSketch angle={fitting.angle} spigot measure={measure} className={className} />
  return fitting.type === 'angle' ? (
    <AngleSketch flange={fitting.label === 'Wandscheibe'} measure={measure} className={className} />
  ) : (
    <InlineSketch ends={fitting.ends!} kind={inlineKind(fitting)} measure={measure} className={className} />
  )
}

/** Bauform für die Skizze: Überbogen, Verschraubung, Reduzierung (zwei Rohrgrößen) oder Muffe/Übergang */
function inlineKind(fitting: PipeCutFitting): InlineKind {
  if (fitting.crossover) return 'crossover'
  if (fitting.group === 'Verschraubungen') return 'union'
  const sizes = fitting.rows[0]?.d ?? []
  return fitting.ends!.every((end) => end === 'press' || end === 'spigot') && sizes[0] !== sizes[1] ? 'reducer' : 'coupling'
}

const EXTRA_LABELS = {
  SW: 'Schlüsselweite SW',
  SW1: 'Schlüsselweite SW1',
  SW2: 'Schlüsselweite SW2',
  H1: 'Höhe H1',
  H2: 'Höhe H2',
} as const

/** Buchstaben in den Kacheln */
const LOOKUP_LEGEND = [
  { letter: 'Z', text: 'Z-Maß', color: 'text-accent' },
  { letter: 'e', text: 'Einschubtiefe', color: 'text-ink' },
  { letter: 'L', text: 'Baulänge', color: 'text-muted' },
  { letter: 'SW', text: 'Schlüsselweite', color: 'text-muted' },
  { letter: 'H', text: 'Höhe', color: 'text-muted' },
]

function ZLookup({
  tool,
  system,
  size,
  initialTee,
  initialFitting,
  children,
}: {
  tool: PipeCutTool
  system: PipeCutSystem
  size: string
  /** Größenauswahl, steht als erste der Einstellungen */
  children: ReactNode
  /** Vorauswahl Abzweig d2 und Durchgang d3 */
  initialTee?: [string, string]
  /** Vorauswahl für das Feld „Alle Maße“, z. B. „elbow:90“ oder „tee“ */
  initialFitting?: string
}) {
  const id = useId()
  const elbows = endChoices(system, size).flatMap((choice) => {
    if (choice.kind !== 'elbow') return []
    const pick = elbowPick(system, size, choice.angle!)
    return pick ? [{ key: choice.key, label: choice.label, angle: choice.angle!, pick }] : []
  })

  // Größe 2: zweiter Anschluss (Mitte des T-Stücks, anderes Ende von Reduzierung, Übergang …); undefined = beliebig.
  // Größe 3: zweiter Durchgang des T-Stücks
  const [chosenSecond, setSecond] = useScopedState('lookup.second', initialTee?.[0])
  const [chosenThird, setThird] = useScopedState('lookup.third', initialTee?.[1])
  const seconds = secondSizes(system, size)
  const second = [...seconds.pipes, ...seconds.inner, ...seconds.outer].find((d) => d === chosenSecond)
  const tees = teesFrom(system, size)
  const branches = [...new Set(tees.map((tee) => tee.row.d[TEE_BRANCH]!))]
  const branch = second ?? branches.find((d) => d === size) ?? branches[0]
  const thirds = [...new Set(tees.filter((tee) => tee.row.d[TEE_BRANCH] === branch).map((tee) => tee.row.d[TEE_RUN_B]!))]
  const third = thirds.find((d) => d === chosenThird) ?? thirds.find((d) => d === size) ?? thirds[0]
  const tee = tees.find((candidate) => candidate.row.d[TEE_BRANCH] === branch && candidate.row.d[TEE_RUN_B] === third)
  const teeName = tee ? `T-Stück ${tee.row.d.join(' × ')}${system.sizeUnit === 'inch' ? '″' : ''}` : ''

  // Muffen, Übergänge, Verschraubungen …: je Bezeichnung eine Kachel, die Ausführung wählt man im Feld „Alle Maße“
  const [chosenExtra, setExtra] = useScopedState<string | undefined>('lookup.extra', undefined)
  const extras = extraFittings(system, size).flatMap((extra) => {
    // Mit gewählter Größe 2 nur Fittings, die es so gibt
    const picks = extra.picks.filter(({ row }) => second === undefined || otherSize(row, size) === second)
    const pick = picks.find((candidate) => candidate.key === chosenExtra) ?? picks[0]
    return pick ? [{ ...extra, picks, key: `extra:${extra.label}`, pick }] : []
  })
  const extraGroups = [...new Set(extras.map((extra) => extra.group))]
  const inch = system.sizeUnit === 'inch' ? '″' : ''
  const contour = contourFor(system, size)
  const extraName = (row: PipeCutRow) => row.d.map((d) => (isThread(d) ? d : `${d}${inch}`)).join(' × ')

  const keys = [...elbows.map((elbow) => elbow.key), ...(tee ? [TEE_KEY] : []), ...extras.map((extra) => extra.key)]
  const [chosenFitting, setFitting] = useScopedState('lookup.fitting', initialFitting)
  const fitting = keys.find((key) => key === chosenFitting) ?? keys[0]
  const detailElbow = elbows.find((elbow) => elbow.key === fitting)
  const detailExtra = extras.find((extra) => extra.key === fitting)

  /** Eine Zeile je Anschluss: Z-Maß und Einschubtiefe */
  const legValues = (row: PipeCutRow): TileValue[] =>
    row.z.map((z, leg) => {
      const suffix = row.z.length > 1 ? String(leg + 1) : ''
      return {
        size: row.z.length > 1 ? sizeText(system, row.d[leg]!) : undefined,
        z: `Z${suffix} = ${numberText(z)}`,
        // Auf der Gewindeseite gibt es keine Einschubtiefe
        e: row.l && !isThread(row.d[leg]!) ? `e${suffix} = ${numberText(row.l[leg]! - z)}` : undefined,
        more: row.l ? `L${suffix} = ${numberText(row.l[leg]!)}` : undefined,
      }
    })
  const depthTexts = (fitting: PipeCutFitting, row: PipeCutRow) =>
    socketDepths(system, fitting, row).map(({ d, depth, approximate }) => {
      const name = row.d.every((other) => other === d || isThread(other)) ? 'e' : `e (${sizeText(system, d)})`
      return `${name} ${approximate ? '≈' : '='} ${mmText(depth)}`
    })
  /** Schlüsselweiten und Höhen, soweit der Hersteller sie angibt, z. B. „SW1 = 24 · SW2 = 30“ */
  const extraText = (row: PipeCutRow) =>
    Object.entries(row.extra ?? {})
      .map(([name, value]) => `${name} = ${numberText(value)}`)
      .join(' · ')
  const extraValues = (fitting: PipeCutFitting, row: PipeCutRow): TileValue[] => {
    if (isSpigotElbow(fitting)) {
      return [
        { size: 'Pressseite', z: `Z = ${numberText(row.z[0]!)}`, e: row.l ? `e = ${numberText(row.l[0]! - row.z[0]!)}` : undefined },
        { size: 'Einsteckende', more: `L = ${numberText(row.z[1]!)}` },
      ]
    }
    if (fitting.type === 'angle') return legValues(row)
    const z = `Z = ${numberText(row.z[0]!)}`
    const more = row.l ? `L = ${numberText(row.l[0]!)}` : undefined
    const depths = socketDepths(system, fitting, row).map(({ d, depth, approximate }) => ({
      size: row.d.every((other) => other === d || isThread(other)) ? undefined : sizeText(system, d),
      e: `e ${approximate ? '≈' : '='} ${numberText(depth)}`,
    }))
    // Eine Tiefe ohne Größenangabe steht direkt beim Z-Maß
    return depths.length === 1 && !depths[0]!.size ? [{ z, e: depths[0]!.e, more }] : [{ z, more }, ...depths]
  }
  const tiles: SketchTile[] = [
    ...elbows.map((elbow) => ({
      key: elbow.key,
      label: elbow.label,
      values: legValues(elbow.pick.row),
      sketch: <FittingSketch angle={elbow.angle} measure="ze" className="h-24 w-full max-w-44" />,
    })),
    ...(tee
      ? [
          {
            key: TEE_KEY,
            label: teeName,
            values: legValues(tee.row),
            note: extraText(tee.row),
            sketch: <TeeSketch measure="ze" className="h-24 w-full max-w-44" />,
          },
        ]
      : []),
  ]
  const usedRefs = [
    ...elbows.map((elbow) => elbow.pick.fitting.ref),
    ...(tee ? [tee.fitting.ref] : []),
    ...(detailExtra ? [detailExtra.pick.fitting.ref] : []),
  ]
  const refs = [...new Set(usedRefs.map((ref) => pipeCutRefText(tool, ref)))]
  const hasPrevious = elbows.some((elbow) => elbow.pick.row.zPrevious) || Boolean(tee?.row.zPrevious)
  const sizeOptions = (options: string[]) =>
    options.map((option) => (
      <option key={option} value={option}>
        {sizeText(system, option)}
      </option>
    ))
  const meta = (row: PipeCutRow, model?: string) =>
    [model, row.article && `Art.-Nr. ${row.article}`].filter(Boolean).join(', ')

  return (
    <section aria-label="Maße" className="mt-6">
      {/* Alle Einstellungen oben, danach nur noch Kacheln */}
      <div className="grid gap-3 rounded-2xl border-2 border-line bg-surface p-3 sm:grid-cols-3">
        {children}
        <SelectField
          id={`${id}-second`}
          label="Größe 2"
          hint="Abgang, Reduzierung, Gewinde"
          value={second ?? ''}
          onChange={(value) => {
            setSecond(value || undefined)
            setThird(undefined)
          }}
        >
          <option value="">beliebig</option>
          {(
            [
              ['Rohr', seconds.pipes],
              ['Innengewinde', seconds.inner],
              ['Außengewinde', seconds.outer],
            ] as const
          ).map(([group, options]) => options.length > 0 && <optgroup key={group} label={group}>{sizeOptions(options)}</optgroup>)}
        </SelectField>
        <SelectField id={`${id}-third`} label="Größe 3" hint="T-Stück, 2. Durchgang" value={third ?? ''} onChange={setThird}>
          {thirds.length > 0 ? sizeOptions(thirds) : <option value="">–</option>}
        </SelectField>
      </div>

      <h3 className="mt-6 text-xl leading-tight font-bold">
        {system.manufacturer} {system.label}
      </h3>
      <SystemMaterial system={system} className="mt-1" />
      {system.description && <p className="mt-2 text-base leading-snug text-muted">{system.description}</p>}
      <ul aria-label="Auswahl" className="mt-2 flex flex-wrap gap-2">
        <li className="rounded-lg bg-accent px-3 py-1 font-bold text-accent-ink">{sizeText(system, size)}</li>
        {contour && (
          <li className="rounded-lg border-2 border-line bg-surface px-3 py-0.5">
            Presskontur <strong className="text-accent">{contour}</strong>
          </li>
        )}
      </ul>
      <div className="mt-2 rounded-2xl border-2 border-line bg-surface p-3">
        <dl aria-label="Legende" className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
          {LOOKUP_LEGEND.map(({ letter, text, color }) => (
            <div key={letter} className="flex min-w-0 items-center gap-2">
              <dt className={`flex h-8 w-9 shrink-0 items-center justify-center rounded-lg bg-raised text-sm font-bold ${color}`}>{letter}</dt>
              <dd className="min-w-0 text-sm leading-tight">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 border-t border-line pt-2 text-sm text-muted">Werte in mm. Antippen: alle Maße unten.</p>
      </div>
      <h4 className="mt-3 font-semibold text-muted">Bögen und T-Stücke</h4>
      <TileGrid name="Bögen und T-Stücke" tiles={tiles} selected={fitting ?? ''} onSelect={setFitting} />

      {extraGroups.map((group) => (
        <div key={group} className="mt-6">
          <h4 className="font-semibold text-muted">{group}</h4>
          <TileGrid
            name={group}
            tiles={extras
              .filter((extra) => extra.group === group)
              .map(({ key, label, picks, pick }) => ({
                key,
                // Weiches Trennzeichen: Browser trennen das lange Wort sonst an falscher Stelle
                label: label.replace('Übergangsverschraubung', 'Übergangs­verschraubung'),
                values: extraValues(pick.fitting, pick.row),
                note: [extraText(pick.row), !isSpigotElbow(pick.fitting) && extraName(pick.row), picks.length > 1 && `${picks.length} Ausführungen`]
                  .filter(Boolean)
                  .join('\n'),
                sketch: <ExtraSketch fitting={pick.fitting} measure="ze" className="h-24 w-full max-w-44" />,
              }))}
            selected={fitting ?? ''}
            onSelect={setFitting}
          />
        </div>
      ))}

      <p className={info}>
        Die Einschubtiefe hat in den Herstellertabellen keine eigene Spalte, sie ergibt sich aus Baulänge L − Z-Maß. Bei „≈“ geht
        das nicht (Innengewinde, zwei Größen in einem Fitting oder gerundete Angaben), dort steht der Wert vom Bogen 90° gleicher Größe.
      </p>

      {detailExtra && (
        <section aria-label="Alle Maße" className={resultCard}>
          <p className="text-sm font-semibold text-muted">
            {system.manufacturer} {system.label}, {sizeText(system, size)}
          </p>
          <h3 className="text-xl font-bold">Alle Maße: {detailExtra.label}</h3>
          {detailExtra.picks.length > 1 && <SelectField id={`${id}-extra`} label="Ausführung" value={detailExtra.pick.key} onChange={setExtra}>
            {detailExtra.picks.map((pick) => (
              <option key={pick.key} value={pick.key}>
                {extraName(pick.row)}
              </option>
            ))}
          </SelectField>}
          <ExtraSketch fitting={detailExtra.pick.fitting} measure="all" className="mx-auto mt-3 h-48 w-full max-w-96" />
          <ul className="mt-2 grid grid-cols-2 gap-2 text-center">
            {detailExtra.pick.row.z.map((z, index, all) => {
              const { d, l, zPrevious } = detailExtra.pick.row
              const spigot = isSpigotElbow(detailExtra.pick.fitting)
              const suffix = all.length > 1 && !spigot ? String(index + 1) : ''
              // Einsteckende: kein Rohranschlag, nur Mitte bis Ende des Einsteckendes
              if (spigot && index === 1) {
                return (
                  <li key={index} className="rounded-lg bg-raised p-2">
                    <span className="block text-sm text-muted">Einsteckende</span>
                    <span className="block text-lg font-bold">L = {numberText(z)}</span>
                    {zPrevious && zPrevious[index] !== z && (
                      <span className="block text-sm">
                        {system.previousLabel}: L* = {numberText(zPrevious[index]!)}
                      </span>
                    )}
                  </li>
                )
              }
              return (
                <li key={index} className={`rounded-lg bg-raised p-2 ${all.length === 1 ? 'col-span-2' : ''}`}>
                  {all.length > 1 && <span className="block text-sm text-muted">{spigot ? 'Pressseite' : sizeText(system, d[index]!)}</span>}
                  <span className="block text-lg font-bold text-accent">
                    Z{suffix} = {numberText(z)}
                  </span>
                  {l && (
                    <span className="block">
                      L{suffix} = {numberText(l[index]!)}
                    </span>
                  )}
                  {zPrevious && zPrevious[index] !== z && (
                    <span className="block text-sm">
                      {system.previousLabel}: Z{suffix}* = {numberText(zPrevious[index]!)}
                    </span>
                  )}
                </li>
              )
            })}
            {depthTexts(detailExtra.pick.fitting, detailExtra.pick.row).map((text) => (
              <li key={text} className="rounded-lg bg-raised p-2 text-lg font-bold">
                {text}
              </li>
            ))}
            {Object.entries(detailExtra.pick.row.extra ?? {}).map(([name, value]) => (
              <li key={name} className="rounded-lg bg-raised p-2">
                {EXTRA_LABELS[name as keyof typeof EXTRA_LABELS]} = {numberText(value)}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">Werte in mm. {meta(detailExtra.pick.row, detailExtra.pick.fitting.model)}</p>
          <p className="mt-1 text-sm text-muted">
            {extraMeaning(detailExtra.pick.fitting)}
            {detailExtra.pick.fitting.crossover && '; H1/H2 = Höhen laut Maßzeichnung des Herstellers'}
          </p>
        </section>
      )}

      {(detailElbow || (fitting === TEE_KEY && tee)) && (
        <section aria-label="Alle Maße" className={resultCard}>
          <p className="text-sm font-semibold text-muted">
            {system.manufacturer} {system.label}, {sizeText(system, size)}
          </p>
          <h3 className="text-xl font-bold">Alle Maße: {detailElbow ? detailElbow.label : teeName}</h3>
          {detailElbow ? (
            <>
              <FittingSketch angle={detailElbow.angle} measure="all" className="mx-auto mt-2 h-48 w-full max-w-80" />
              <ul className="mt-2 grid grid-cols-1">
                <LegValues system={system} row={detailElbow.pick.row} leg={0} />
              </ul>
              <p className="mt-2 text-sm text-muted">Werte in mm. {meta(detailElbow.pick.row, detailElbow.pick.fitting.model)}</p>
            </>
          ) : (
            tee && (
              <>
                <TeeSketch measure="all" className="mx-auto mt-2 h-48 w-full max-w-96" />
                <ul className="mt-2 grid grid-cols-3 gap-2">
                  {tee.row.d.map((d, leg) => (
                    <LegValues key={leg} system={system} row={tee.row} leg={leg} title={TEE_LEG_NAMES[leg]} size={sizeText(system, d)} />
                  ))}
                </ul>
                <p className="mt-2 text-sm text-muted">Werte in mm. {meta(tee.row, tee.fitting.model)}</p>
              </>
            )
          )}
          <p className="mt-1 text-sm text-muted">Z = Fittingmitte bis Rohranschlag, e = Einschubtiefe (L − Z), L = Fittingmitte bis Vorderkante</p>
        </section>
      )}

      {system.previousNote && hasPrevious && <p className={info}>{system.previousNote}</p>}
      <ul className="mt-3 space-y-1 text-sm text-muted">
        {refs.map((ref) => (
          <li key={ref}>Quelle: {ref}</li>
        ))}
        {system.contourRef && <li>Quelle Presskontur: {pipeCutRefText(tool, system.contourRef)}</li>}
        {system.descriptionRef && <li>Quelle Systembeschreibung: {pipeCutRefText(tool, system.descriptionRef)}</li>}
        {system.materialRef && <li>Quelle Werkstoffe: {pipeCutRefText(tool, system.materialRef)}</li>}
      </ul>
    </section>
  )
}

// ---------- Rohrlänge berechnen ----------

/** Eingaben zu Anfangs- oder Endelement */
export interface ElementState {
  kind: ElementKind
  angle: number
  /** key aus teesWith */
  tee?: string
  /** Anschluss des T-Stücks, in dem das Rohr steckt (0 bis 2) */
  leg?: number
}

/** Einbausituation: gerade Strecke zwischen zwei Elementen oder Versprung mit zwei Bögen gleichen Winkels */
export type CalcLayout = 'straight' | 'offset'

export interface CalcState {
  layout: CalcLayout
  /** Winkel der beiden Bögen im Versprung */
  offsetAngle: number
  start: ElementState
  end: ElementState
  measure: string
  unit: string
  /** true: gemessen bis zur Wand, der Wandabstand wird abgezogen */
  atWall: boolean
  wall: string
  wallUnit: string
}

const defaultCalc: CalcState = {
  layout: 'straight',
  offsetAngle: 45,
  start: { kind: 'elbowCenter', angle: 90 },
  end: { kind: 'elbowCenter', angle: 90 },
  measure: '',
  unit: CALC_UNIT,
  atWall: false,
  wall: '',
  wallUnit: CALC_UNIT,
}

interface ResolvedElement {
  kind: ElementKind
  front: boolean
  angles: number[]
  angle: number
  tees: TeeOption[]
  tee?: TeeOption
  legs: { leg: number; label: string }[]
  leg?: number
  pick?: FittingPick
  sketch: SketchElement
}

/** Gibt es dieses Element in der Abmessung? */
const elementAvailable = (system: PipeCutSystem, size: string, kind: ElementKind) =>
  kind === 'stop' || (isElbowElement(kind) ? elbowAngles(system, size).length > 0 : teesWith(system, size).length > 0)

/** Eingaben gegen System und Abmessung auflösen; nicht (mehr) passende Parameter fallen auf den ersten Wert zurück */
function resolveElement(system: PipeCutSystem, size: string, state: ElementState): ResolvedElement {
  const { kind } = state
  const front = isFrontElement(kind)
  const base = { kind, front, angles: [], angle: state.angle, tees: [], legs: [], sketch: { shape: 'stop' as const } }
  if (isElbowElement(kind)) {
    const angles = elbowAngles(system, size)
    const angle = angles.includes(state.angle) ? state.angle : (angles[0] ?? 90)
    return { ...base, angles, angle, pick: elbowPick(system, size, angle), sketch: { shape: 'elbow', angle, front, size: sizeText(system, size) } }
  }
  if (!isTeeElement(kind)) return base
  const tees = teesWith(system, size)
  const tee = tees.find((candidate) => candidate.key === state.tee) ?? tees[0]
  if (!tee) return base
  const legs = teeLegOptions(system, tee, front, size)
  const leg = (legs.find((candidate) => candidate.leg === state.leg) ?? legs[0]!).leg
  const pick: FittingPick = { key: `${tee.key}:${leg}`, fitting: tee.fitting, row: tee.row, leg, label: tee.label }
  // Breite der übrigen Anschlüsse nach ihrem Platz in der Größenliste
  const sizes = systemSizes(system)
  const sketchLeg = (index: number): SketchLeg => {
    const d = tee.row.d[index]!
    const thread = isThread(d)
    const width = thread ? 14 : Math.min(30, Math.max(11, 20 + 3 * (sizes.indexOf(d) - sizes.indexOf(size))))
    return { text: sizeText(system, d), width, thread }
  }
  const sketch: SketchElement =
    leg === TEE_BRANCH
      ? { shape: 'teeBranch', front, size: sizeText(system, size), legs: [sketchLeg(TEE_RUN_A), sketchLeg(TEE_RUN_B)] }
      : { shape: 'teeRun', front, size: sizeText(system, size), legs: [sketchLeg(leg === TEE_RUN_A ? TEE_RUN_B : TEE_RUN_A), sketchLeg(TEE_BRANCH)] }
  return { ...base, tees, tee, legs, leg, pick, sketch }
}

/** Kurzer Name des Elements, z. B. „Bogen 90°“ oder „T-Stück 22 × 15 × 22, Durchgang“ */
function elementText(element: ResolvedElement): string {
  const { pick } = element
  if (!pick) return 'Anschlag'
  const leg = element.legs.find((candidate) => candidate.leg === element.leg)
  return element.tee ? `T-Stück ${pick.label}${leg ? `, ${leg.label}` : ''}` : pick.label
}

function SelectField({
  id,
  label,
  hint,
  value,
  onChange,
  children,
}: {
  id: string
  /** Kurz halten, damit sie einzeilig bleibt; Beispiele gehören in hint */
  label: string
  /** Kleine Zeile unter der Auswahl */
  hint?: string
  value: string | number | undefined
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-semibold text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldBase} mt-1 w-full`}
      >
        {children}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm leading-tight text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Kompakte Umschaltleiste für wenige Möglichkeiten */
function Segments<T extends string | number>({
  label,
  hideLabel = false,
  options,
  selected,
  onSelect,
  className = '',
}: {
  label: string
  hideLabel?: boolean
  options: { key: T; label: string; icon?: ReactNode }[]
  selected: T | undefined
  onSelect: (key: T) => void
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      {!hideLabel && <p className="text-sm font-semibold text-muted">{label}</p>}
      <div role="group" aria-label={label} className={`flex gap-1 rounded-xl border-2 border-line p-0.5 ${hideLabel ? '' : 'mt-1'}`}>
        {options.map((option) => {
          const active = option.key === selected
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.key)}
              className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-1 text-center text-base leading-tight font-bold ${
                active ? 'bg-accent text-accent-ink' : ''
              }`}
            >
              {option.icon}
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Abschnitt der Strecke: Nummer links, daneben die Eingaben; der gelbe Strang verbindet die Abschnitte wie das Rohr */
function Step({ number, name, note, last = false, children }: { number: number; name: string; note?: string; last?: boolean; children: ReactNode }) {
  return (
    <section role="group" aria-label={name} className="flex gap-3">
      <div aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-accent-ink">{number}</span>
        {!last && <span className="w-1.5 flex-1 bg-accent" />}
      </div>
      <div className={`min-w-0 flex-1 space-y-3 ${last ? '' : 'pb-6'}`}>
        <div className="flex min-h-8 items-center justify-between gap-2">
          <h3 className="text-lg font-bold">{name}</h3>
          {note && <span className="text-sm font-semibold text-muted">{note}</span>}
        </div>
        {children}
      </div>
    </section>
  )
}

type ElementShapeKey = 'elbow' | 'tee' | 'stop'

const SHAPE_PATHS: Record<ElementShapeKey, string> = {
  elbow: 'M 10 2 L 10 14 L 30 14',
  tee: 'M 4 14 L 30 14 M 17 14 L 17 2',
  // Rohr stößt mit Abstand sichtbar gegen eine schraffierte Kante (Schraffur unten), damit es nicht wie ein T-Stück aussieht
  stop: 'M 15 10 L 32 10',
}

const SHAPES: { key: ElementShapeKey; label: string; icon: ReactNode }[] = (
  [
    ['elbow', 'Bogen'],
    ['tee', 'T-Stück'],
    ['stop', 'Anschlag'],
  ] as const
).map(([key, label]) => ({
  key,
  label,
  icon: (
    <svg viewBox="0 0 34 20" className="h-5 w-9" aria-hidden="true" focusable="false">
      <path d={SHAPE_PATHS[key]} fill="none" stroke="currentColor" strokeWidth={key === 'stop' ? 6 : 4} strokeLinejoin="round" />
      {key === 'stop' && (
        <path d="M 12 1 V 19 M 12 2 L 6 7 M 12 7 L 6 12 M 12 12 L 6 17 M 12 17 L 9 19.5" fill="none" stroke="currentColor" strokeWidth={1.5} />
      )}
    </svg>
  ),
}))

const elementKind = (shape: ElementShapeKey, front: boolean): ElementKind =>
  shape === 'stop' ? 'stop' : shape === 'elbow' ? (front ? 'elbowFront' : 'elbowCenter') : front ? 'teeFront' : 'teeCenter'

/** Anfangs- oder Endelement mit den Parametern, die dazu nötig sind */
function ElementInputs({
  number,
  name,
  note,
  last,
  system,
  size,
  element,
  state,
  onChange,
  onSize,
  children,
}: {
  number: number
  name: string
  note?: string
  last?: boolean
  system: PipeCutSystem
  size: string
  element: ResolvedElement
  state: ElementState
  onChange: (state: ElementState) => void
  /** Nur am Anfang: T-Stück und Anschluss bestimmen die Rohrgröße. Am Ende passen nur T-Stücke zur Rohrgröße */
  onSize?: (size: string) => void
  /** Weitere Parameter direkt unter dem Element, z. B. die Größe */
  children?: ReactNode
}) {
  const id = useId()
  const available = elementAvailable(system, size, element.kind)
  const shape: ElementShapeKey = element.kind === 'stop' ? 'stop' : isElbowElement(element.kind) ? 'elbow' : 'tee'
  const { tee: currentTee } = element
  // Am Anfang alle T-Stücke nach Durchgang d1 geordnet, am Ende die zum Rohr passenden
  const tees = !currentTee ? [] : onSize ? teesWith(system) : element.tees
  const order = systemSizes(system)
  const groupOf = (tee: TeeOption) => (onSize ? `Durchgang ${sizeText(system, tee.row.d[TEE_RUN_A]!)}` : tee.group)
  const groups = [
    ...new Set((onSize ? [...tees].sort((a, b) => order.indexOf(a.row.d[TEE_RUN_A]!) - order.indexOf(b.row.d[TEE_RUN_A]!)) : tees).map(groupOf)),
  ]
  const legs = currentTee && onSize ? teeLegOptions(system, currentTee, element.front) : element.legs
  const selectLeg = (tee: TeeOption, leg: number) => {
    onSize?.(tee.row.d[leg]!)
    onChange({ ...state, tee: tee.key, leg })
  }
  const selectTee = (key: string) => {
    const tee = tees.find((candidate) => candidate.key === key)!
    if (!onSize) return onChange({ ...state, tee: key, leg: undefined })
    // Mitte bleibt Mitte, außer der Abgang hat ein Gewinde
    const options = teeLegOptions(system, tee, element.front)
    selectLeg(tee, (options.find((option) => option.leg === element.leg) ?? options[0]!).leg)
  }
  return (
    <Step number={number} name={name} note={note} last={last}>
      <Segments
        label="Element"
        hideLabel
        options={SHAPES}
        selected={shape}
        onSelect={(key) => onChange({ ...state, kind: elementKind(key, element.front) })}
      />
      {shape !== 'stop' && (
        <Segments
          label="Gemessen ab"
          hideLabel
          options={[
            { key: 'center', label: 'Mitte' },
            { key: 'front', label: 'Vorderkante' },
          ]}
          selected={element.front ? 'front' : 'center'}
          onSelect={(key) => onChange({ ...state, kind: elementKind(shape, key === 'front') })}
        />
      )}
      {!available && (
        <p role="alert" className={warning}>
          Dieses Fitting ist in {sizeText(system, size)} nicht hinterlegt. Bitte eine andere Größe oder ein anderes Element wählen.
        </p>
      )}
      <div className={`grid gap-3 ${currentTee ? 'sm:grid-cols-2' : 'grid-cols-2'}`}>
        {children}
        {element.angles.length > 0 && (
          <Segments
            label="Gradzahl"
            options={element.angles.map((angle) => ({ key: angle, label: `${angle}°` }))}
            selected={element.angle}
            onSelect={(angle) => onChange({ ...state, angle })}
            className={element.angles.length > 2 || !children ? 'col-span-2' : ''}
          />
        )}
        {currentTee && (
          <>
            <SelectField id={`${id}-tee`} label="T-Stück-Größe" hint="Durchgang × Mitte × Durchgang" value={currentTee.key} onChange={selectTee}>
              {groups.map((group) => (
                <optgroup key={group} label={group}>
                  {tees
                    .filter((tee) => groupOf(tee) === group)
                    .map((tee) => (
                      <option key={tee.key} value={tee.key}>
                        {tee.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </SelectField>
            <Segments
              label="Genutzter Abgang"
              options={legs.map(({ leg, label }) => ({ key: leg, label }))}
              selected={element.leg}
              onSelect={(leg) => selectLeg(currentTee, leg)}
              className={legs.length > 2 ? 'sm:col-span-2' : ''}
            />
          </>
        )}
      </div>
    </Step>
  )
}

function Calculator({
  tool,
  system,
  size,
  sizes,
  onSize,
  state,
  onChange,
}: {
  tool: PipeCutTool
  system: PipeCutSystem
  size: string
  sizes: string[]
  onSize: (size: string) => void
  state: CalcState
  onChange: (state: CalcState) => void
}) {
  const layoutBar = (
    <Segments
      label="Einbausituation"
      options={[
        { key: 'straight', label: 'Gerade Strecke' },
        { key: 'offset', label: 'Versprung' },
      ]}
      selected={state.layout}
      onSelect={(layout) => onChange({ ...state, layout })}
      className="mt-6"
    />
  )
  if (state.layout === 'offset') {
    return (
      <>
        {layoutBar}
        <OffsetCalculator tool={tool} system={system} size={size} sizes={sizes} onSize={onSize} state={state} onChange={onChange} />
      </>
    )
  }
  return (
    <>
      {layoutBar}
      <StraightCalculator tool={tool} system={system} size={size} sizes={sizes} onSize={onSize} state={state} onChange={onChange} />
    </>
  )
}

/** Versprung zwischen zwei parallelen Leitungen mit zwei Bögen gleichen Winkels, Versatz optional ab Wand gemessen */
function OffsetCalculator({
  tool,
  system,
  size,
  sizes,
  onSize,
  state,
  onChange,
}: {
  tool: PipeCutTool
  system: PipeCutSystem
  size: string
  sizes: string[]
  onSize: (size: string) => void
  state: CalcState
  onChange: (state: CalcState) => void
}) {
  const id = useId()
  const angles = elbowAngles(system, size)
  const ANGLE = angles.includes(state.offsetAngle) ? state.offsetAngle : (angles[0] ?? state.offsetAngle)
  /** Faktor Versatz → Schräge (1 / sin α), z. B. 1,414 bei 45° */
  const factor = 1 / Math.sin((ANGLE * Math.PI) / 180)
  const factorText = formatNumber(factor, 3)
  const set = <K extends keyof CalcState>(key: K, value: CalcState[K]) => onChange({ ...state, [key]: value })
  const pick = elbowPick(system, size, ANGLE)
  const measured = readLength(state.measure, state.unit)
  const wall = state.atWall ? readLength(state.wall, state.wallUnit) : { mm: 0, error: false }
  const ready = pick !== undefined && measured.mm !== undefined && wall.mm !== undefined
  const result = ready ? offsetCutLength(measured.mm!, wall.mm!, ANGLE, [pick!, pick!]) : undefined
  const noOffset = result !== undefined && result.offset <= 0
  const tooShort = result !== undefined && !noOffset && result.length <= 0
  const pipeText = result && !noOffset && !tooShort ? lengthText(result.length, state.unit) : undefined
  const z = pick ? pick.row.z[0]! : undefined
  const minPipe = minPipeLength(system, size, [pick, pick])
  // Vorschlag ohne Rohrstück: Bogen mit Einsteckende direkt im Bogen i/i, wenn der Versatz dazu passt (± 3 mm)
  // oder das Rohrstück zu kurz wäre
  const directs = directConnections(system, size, ANGLE)
  const DIRECT_TOLERANCE = 3
  const fitting = result && !noOffset ? directs.filter((direct) => Math.abs(direct.offset - result.offset) <= DIRECT_TOLERANCE) : []
  const pipeTooShort = result !== undefined && !noOffset && (tooShort || (minPipe !== undefined && result.length < minPipe.min - 0.05))
  const showDirect = fitting.length > 0 || (pipeTooShort && directs.length > 0)
  const legend: { letter: string; text: string; value: string }[] = [
    ...(state.atWall
      ? [
          { letter: 'L', text: 'Gemessen: Wand bis Mitte vorhandene Leitung', value: measured.mm === undefined ? '–' : lengthText(measured.mm, state.unit) },
          { letter: 'a', text: 'Wandabstand neue Leitung (Wand bis Mitte)', value: wall.mm === undefined ? '–' : lengthText(wall.mm, state.wallUnit) },
        ]
      : []),
    {
      letter: 'V',
      text: state.atWall ? 'Versatz der Achsen (L − a)' : 'Versatz der Achsen',
      value: result ? lengthText(result.offset, state.unit) : measured.mm !== undefined && !state.atWall ? lengthText(measured.mm, state.unit) : '–',
    },
    { letter: 'S', text: ANGLE === 90 ? 'Mitte bis Mitte (= V)' : `Schräge Mitte bis Mitte (V × ${factorText})`, value: result && !noOffset ? lengthText(result.diagonal, state.unit) : '–' },
    { letter: 'Z1', text: `Z-Maß Bogen ${ANGLE}°`, value: z === undefined ? '–' : mmText(z) },
    { letter: 'Z2', text: `Z-Maß Bogen ${ANGLE}°`, value: z === undefined ? '–' : mmText(z) },
    { letter: 'x', text: 'Rohrlänge (S − Z1 − Z2)', value: pipeText ?? '–' },
  ]
  return (
    <>
      <div className="mt-6 rounded-2xl border-2 border-line bg-surface p-3">
        <Step number={1} name="Bögen" note={`2 × Bogen ${ANGLE}°`}>
          <div className="grid grid-cols-2 gap-3">
            <SelectField id={`${id}-size`} label="Größe" value={size} onChange={onSize}>
              {sizes.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {sizeText(system, candidate)}
                </option>
              ))}
            </SelectField>
            {angles.length > 0 && (
              <Segments
                label="Gradzahl"
                options={angles.map((angle) => ({ key: angle, label: `${angle}°` }))}
                selected={ANGLE}
                onSelect={(offsetAngle) => set('offsetAngle', offsetAngle)}
                className={angles.length > 2 ? 'col-span-2' : ''}
              />
            )}
          </div>
          {!pick && (
            <p role="alert" className={warning}>
              Ein Bogen {ANGLE}° ist in {sizeText(system, size)} nicht hinterlegt. Bitte eine andere Größe oder Gradzahl wählen.
            </p>
          )}
        </Step>
        <Step number={2} name="Versatz" note="Leitungen parallel zur Wand" last>
          <Segments
            label="Ab Wand gemessen?"
            options={[
              { key: 'no', label: 'Nein' },
              { key: 'yes', label: 'Ja' },
            ]}
            selected={state.atWall ? 'yes' : 'no'}
            onSelect={(key) => set('atWall', key === 'yes')}
          />
          <LengthField
            id={`${id}-measure`}
            label={state.atWall ? 'Gemessene Länge (L)' : 'Versatz (V)'}
            hint={state.atWall ? 'Wand bis Mitte der vorhandenen Leitung' : 'Mitte Leitung bis Mitte Leitung, rechtwinklig gemessen'}
            value={state.measure}
            unit={state.unit}
            onChange={(measure) => set('measure', measure)}
            onUnitChange={(unit) => set('unit', unit)}
          />
          {state.atWall && (
            <LengthField
              id={`${id}-wall`}
              label="Wandabstand (a)"
              hint="Wand bis Mitte der neuen Leitung"
              value={state.wall}
              unit={state.wallUnit}
              onChange={(value) => set('wall', value)}
              onUnitChange={(unit) => set('wallUnit', unit)}
            />
          )}
        </Step>
      </div>

      <div className="mt-6 rounded-2xl border-2 border-line bg-surface p-2">
        <OffsetSketch
          wall={state.atWall}
          angle={ANGLE}
          label={`Skizze: Versprung mit zwei Bögen ${ANGLE}°, Rohr ${sizeText(system, size)}${state.atWall ? ', rechts die Wand' : ''}`}
          className="mx-auto w-full max-w-2xl"
        />
        <dl aria-label="Legende" className="mt-2 grid gap-x-6 gap-y-1 border-t-2 border-line p-2 text-base sm:grid-cols-2">
          {legend.map((item) => (
            <div key={item.letter} className={`flex items-baseline gap-2 ${item.letter === 'x' ? 'text-accent' : ''}`}>
              <dt className="w-7 shrink-0 font-bold">{item.letter}</dt>
              <dd className="min-w-0 flex-1">{item.text}</dd>
              <dd className="shrink-0 font-bold">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <article className={resultCard} aria-label="Ergebnis">
        <p className="text-sm font-semibold text-muted">
          {system.manufacturer} {system.label}, {sizeText(system, size)}
        </p>
        <h3 className="text-xl font-bold">Rohr ablängen auf</h3>
        {/* Zu kurzes Rohr: Ergebnis ausgegraut und durchgestrichen, die Warnung darunter nennt die Mindestlänge */}
        <p className={`text-4xl font-bold ${pipeTooShort ? 'text-muted line-through decoration-2' : 'text-accent'}`}>
          {pipeText ?? '–'}
          {pipeTooShort && pipeText && <span className="sr-only"> (zu kurz)</span>}
        </p>
        {pipeText && state.unit !== MM && <p className="text-base">= {mmText(result!.length)}</p>}
        {measured.mm === undefined && <p className="mt-1">Bitte {state.atWall ? 'die gemessene Länge' : 'den Versatz'} eintragen.</p>}
        {wall.mm === undefined && <p className="mt-1">Bitte den Wandabstand eintragen.</p>}
        {noOffset && (
          <p role="alert" className={warning}>
            Der Wandabstand ist größer als das gemessene Maß: Es bleibt kein Versatz übrig.
          </p>
        )}
        {tooShort && (
          <p role="alert" className={warning}>
            Der Versatz ist zu klein: Die beiden Bögen stoßen ohne Rohr zusammen oder überdecken sich.
          </p>
        )}
        {minPipe && result && !noOffset && !tooShort && <MinPipeNote tool={tool} minPipe={minPipe} length={result.length} />}
        {showDirect && result && (
          <section aria-label="Vorschlag ohne Rohrstück" className={`${info} mt-3`}>
            <p className="font-bold">
              {fitting.length > 0 ? 'Passt ohne Rohrstück:' : 'Ohne Rohrstück möglich bei anderem Versatz:'} Bogen {ANGLE}° mit Einsteckende direkt
              in einen Bogen {ANGLE}° stecken
            </p>
            <ul className="mt-1 space-y-1">
              {(fitting.length > 0 ? fitting : directs).map((direct) => {
                const diff = direct.offset - result.offset
                return (
                  <li key={direct.spigot.key}>
                    Versatz <strong>{lengthText(direct.offset, state.unit)}</strong>
                    {Math.abs(diff) >= 0.05 && ` (${diff > 0 ? '+' : '−'}${mmText(Math.abs(diff))} gegenüber dem Maß)`}: Mittenmaß{' '}
                    {mmText(direct.center)} = Einsteckende {mmText(direct.spigot.row.z[1]!)} + Z {mmText(direct.elbow.row.z[0]!)}
                    <span className="block text-sm text-muted">
                      {[direct.spigot.fitting.model, direct.spigot.row.article && `Art.-Nr. ${direct.spigot.row.article}`].filter(Boolean).join(', ')}
                      {' + Bogen i/i'}
                      {direct.elbow.row.article ? ` Art.-Nr. ${direct.elbow.row.article}` : ''}
                      {` · Quelle: ${pipeCutRefText(tool, direct.spigot.fitting.ref)}`}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        {result?.previousLength !== undefined && pipeText && (
          <p role="note" className={info}>
            Mit Fittings der {system.previousLabel ?? 'älteren Ausführung'}: <strong>{mmText(result.previousLength)}</strong>
            {system.previousNote && <span className="block text-sm text-muted">{system.previousNote}</span>}
          </p>
        )}
        <p className="mt-3 text-sm text-muted">
          {ANGLE === 90
            ? 'Bei 90°-Bögen ist das Mittenmaß zwischen den Bögen gleich dem Versatz; davon gehen die Z-Maße beider Bögen ab.'
            : `Die Schräge zwischen den Bogenmitten ist Versatz ÷ sin ${ANGLE}° = Versatz × ${factorText}; davon gehen die Z-Maße beider Bögen ab.`}
        </p>
        {pick && (
          <ul className="mt-2 space-y-1 text-sm text-muted">
            <li>
              Quelle: {pipeCutRefText(tool, pick.fitting.ref)}
              {pick.row.article ? `, Art.-Nr. ${pick.row.article}` : ''}
            </li>
          </ul>
        )}
      </article>
    </>
  )
}

/** Gerade Strecke zwischen Anfangs- und Endelement */
function StraightCalculator({
  tool,
  system,
  size,
  sizes,
  onSize,
  state,
  onChange,
}: {
  tool: PipeCutTool
  system: PipeCutSystem
  size: string
  sizes: string[]
  onSize: (size: string) => void
  state: CalcState
  onChange: (state: CalcState) => void
}) {
  const id = useId()
  const set = <K extends keyof CalcState>(key: K, value: CalcState[K]) => onChange({ ...state, [key]: value })
  const elements = [resolveElement(system, size, state.start), resolveElement(system, size, state.end)]
  const [start, end] = [elements[0]!, elements[1]!]
  const measured = readLength(state.measure, state.unit)
  const wall = state.atWall ? readLength(state.wall, state.wallUnit) : { mm: 0, error: false }
  const cutEnds: CutEnd[] = elements.map((element, index) => ({
    pick: element.pick,
    wall: index === 1 ? (wall.mm ?? 0) : 0,
    front: element.front,
  }))
  const complete = elements.every((element) => element.kind === 'stop' || element.pick)
  // Ohne L in der Quelle gibt es keine Einschubtiefe; dann nicht rechnen
  const missingDepth = elements.some((element) => element.front && element.pick && insertionDepth(element.pick) === undefined)
  const ready = measured.mm !== undefined && wall.mm !== undefined && complete && !missingDepth
  const result = ready ? pipeCutLength(measured.mm!, cutEnds) : undefined
  const tooShort = result !== undefined && result.length <= 0
  const pipeText = result && !tooShort ? lengthText(result.length, state.unit) : undefined
  // Mindestrohrlänge nur, wenn das Rohr an beiden Enden in einem Fitting steckt
  const minPipe = minPipeLength(system, size, [start.pick, end.pick])
  const belowMin = result !== undefined && minPipe !== undefined && result.length < minPipe.min - 0.05
  const measureText = measured.mm === undefined ? undefined : lengthText(measured.mm, state.unit)
  const wallText = state.atWall && wall.mm !== undefined ? lengthText(wall.mm, state.wallUnit) : undefined
  const refs = [
    ...new Set(
      elements.flatMap(({ pick }) =>
        pick ? [`${pipeCutRefText(tool, pick.fitting.ref)}${pick.row.article ? `, Art.-Nr. ${pick.row.article}` : ''}`] : [],
      ),
    ),
  ]

  const pointNames: Record<ElementKind, string> = {
    elbowCenter: 'Mitte Bogen',
    teeCenter: 'Mitte T-Stück',
    stop: 'Anschlag',
    elbowFront: 'Vorderkante Bogen',
    teeFront: 'Vorderkante T-Stück',
  }
  const target = state.atWall ? 'Wand' : pointNames[end.kind]
  const legend: { letter: string; text: string; value: string }[] = [
    { letter: 'L', text: 'Gemessene Länge', value: measureText ?? '–' },
    ...(state.atWall ? [{ letter: 'a', text: 'Wandabstand', value: wallText ?? '–' }] : []),
    ...elements.flatMap((element, index) => {
      if (!element.pick) return []
      const depth = insertionDepth(element.pick)
      return [
        {
          letter: `${element.front ? 'e' : 'Z'}${index + 1}`,
          text: `${element.front ? 'Einschubtiefe' : 'Z-Maß'} ${elementText(element)}`,
          value: element.front ? (depth === undefined ? 'keine Angabe' : mmText(depth)) : mmText(endZ(cutEnds[index]!)),
        },
      ]
    }),
    { letter: 'x', text: 'Rohrlänge', value: pipeText ?? '–' },
  ]

  return (
    <>
      <div className="mt-6 rounded-2xl border-2 border-line bg-surface p-3">
        <ElementInputs
          number={1}
          name="Anfangselement"
          system={system}
          size={size}
          element={start}
          state={state.start}
          onChange={(next) => set('start', next)}
          onSize={onSize}
        >
          {!start.tee && (
            <SelectField id={`${id}-size`} label="Größe" value={size} onChange={onSize}>
              {sizes.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {sizeText(system, candidate)}
                </option>
              ))}
            </SelectField>
          )}
        </ElementInputs>

        <Step number={2} name="Zwischenelement" note={`Rohr ${sizeText(system, size)}`}>
          <LengthField
            id={`${id}-measure`}
            label="Gemessene Länge (L)"
            hint={`${pointNames[start.kind]} bis ${target}`}
            value={state.measure}
            unit={state.unit}
            onChange={(measure) => set('measure', measure)}
            onUnitChange={(unit) => set('unit', unit)}
          />
          <Segments
            label="Zur Wand gemessen?"
            options={[
              { key: 'no', label: 'Nein' },
              { key: 'yes', label: 'Ja' },
            ]}
            selected={state.atWall ? 'yes' : 'no'}
            onSelect={(key) => set('atWall', key === 'yes')}
          />
          {state.atWall && (
            <LengthField
              id={`${id}-wall`}
              label="Wandabstand (a)"
              hint={`Wand bis ${pointNames[end.kind]}`}
              value={state.wall}
              unit={state.wallUnit}
              onChange={(value) => set('wall', value)}
              onUnitChange={(unit) => set('wallUnit', unit)}
            />
          )}
        </Step>

        <ElementInputs
          number={3}
          name="Endelement"
          last
          system={system}
          size={size}
          element={end}
          state={state.end}
          onChange={(next) => set('end', next)}
        />
      </div>

      <div className="mt-6 rounded-2xl border-2 border-line bg-surface p-2">
        <CutSketch
          start={start.sketch}
          end={end.sketch}
          wall={state.atWall}
          label={`Skizze: ${elementText(start)}, Rohr ${sizeText(system, size)}, ${elementText(end)}${state.atWall ? ', dahinter die Wand' : ''}`}
          className="mx-auto w-full max-w-2xl"
        />
        <dl aria-label="Legende" className="mt-2 grid gap-x-6 gap-y-1 border-t-2 border-line p-2 text-base sm:grid-cols-2">
          {legend.map((item) => (
            <div key={item.letter} className={`flex items-baseline gap-2 ${item.letter === 'x' ? 'text-accent' : ''}`}>
              <dt className="w-7 shrink-0 font-bold">{item.letter}</dt>
              <dd className="min-w-0 flex-1">{item.text}</dd>
              <dd className="shrink-0 font-bold">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <article className={resultCard} aria-label="Ergebnis">
        <p className="text-sm font-semibold text-muted">
          {system.manufacturer} {system.label}, {sizeText(system, size)}
        </p>
        <h3 className="text-xl font-bold">Rohr ablängen auf</h3>
        {/* Zu kurzes Rohr: Ergebnis ausgegraut und durchgestrichen, die Warnung darunter nennt die Mindestlänge */}
        <p className={`text-4xl font-bold ${belowMin ? 'text-muted line-through decoration-2' : 'text-accent'}`}>
          {pipeText ?? '–'}
          {belowMin && pipeText && <span className="sr-only"> (zu kurz)</span>}
        </p>
        {pipeText && state.unit !== MM && <p className="text-base">= {mmText(result!.length)}</p>}
        {measured.mm === undefined && <p className="mt-1">Bitte die gemessene Länge eintragen.</p>}
        {wall.mm === undefined && <p className="mt-1">Bitte den Wandabstand eintragen.</p>}
        {tooShort && (
          <p role="alert" className={warning}>
            Das Maß ist zu klein: Nach den Abzügen bleibt keine Rohrlänge übrig.
          </p>
        )}
        {minPipe && result && <MinPipeNote tool={tool} minPipe={minPipe} length={result.length} />}
        {missingDepth && (
          <p role="alert" className={warning}>
            Für dieses Fitting nennt die Quelle keine Baulänge L, daher ist die Einschubtiefe nicht bekannt.
          </p>
        )}

        {result?.previousLength !== undefined && (
          <p role="note" className={info}>
            Mit Fittings der {system.previousLabel ?? 'älteren Ausführung'} (
            {cutEnds
              .flatMap((cutEnd, index) => {
                const previous = endZPrevious(cutEnd)
                return previous === undefined || previous === endZ(cutEnd)
                  ? []
                  : [`Z${index + 1} ${mmText(previous)} statt ${mmText(endZ(cutEnd))}`]
              })
              .join(', ')}
            ): <strong>{mmText(result.previousLength)}</strong>
            {system.previousNote && <span className="block text-sm text-muted">{system.previousNote}</span>}
          </p>
        )}
        {refs.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {refs.map((ref) => (
              <li key={ref}>Quelle: {ref}</li>
            ))}
          </ul>
        )}
      </article>
    </>
  )
}

// ---------- Tool ----------

export type PipeCutMode = 'lookup' | 'calculate'
const DEFAULT_SIZE = '22'

/** Z-Maße der Fittings nachschlagen oder die Rohrlänge zwischen zwei Fittings berechnen */
export function PipeCut({
  tool: entry,
  initialMode = 'calculate',
  initialSystem,
  initialSize,
  initialCalc,
  initialTee,
  initialFitting,
}: {
  tool: PipeCutTool
  initialMode?: PipeCutMode
  initialSystem?: string
  initialSize?: string
  initialCalc?: Partial<CalcState>
  /** Maße nachschlagen: Vorauswahl Abzweig d2 und Durchgang d3 des T-Stücks */
  initialTee?: [string, string]
  /** Maße nachschlagen: Fitting im Feld „Alle Maße“, z. B. „elbow:90“ oder „tee“ */
  initialFitting?: string
}) {
  const id = useId()
  const tool = resolvePipeCutTool(entry)
  const [mode, setMode] = useScopedState<PipeCutMode>('mode', initialMode)
  const [systemKey, setSystemKey] = useScopedState('system', initialSystem ?? tool.systems[0]!.key)
  const system = tool.systems.find((candidate) => candidate.key === systemKey) ?? tool.systems[0]!
  const sizes = systemSizes(system)
  const [chosenSize, setSize] = useScopedState('size', initialSize)
  const size =
    sizes.find((candidate) => candidate === chosenSize) ?? sizes.find((candidate) => candidate === DEFAULT_SIZE) ?? sizes[0]!
  const [calc, setCalc] = useScopedState<CalcState>('calc', { ...defaultCalc, ...initialCalc })
  const manufacturers = [...new Set(tool.systems.map((candidate) => candidate.manufacturer))]

  return (
    <>
      <SelectionBar
        hideName
        bar={{
          key: 'mode',
          name: 'Ansicht',
          options: [
            { key: 'calculate', label: 'Rohrlänge berechnen', note: 'aus Maß und Z-Maßen' },
            { key: 'lookup', label: 'Maße nachschlagen', note: 'Z-Maß und Einschubtiefe' },
          ],
        }}
        selected={mode}
        onSelect={(key) => setMode(key as PipeCutMode)}
      />

      <div className="mt-6">
        <label htmlFor={`${id}-system`} className="block font-semibold">
          Rohrsystem
        </label>
        <select
          id={`${id}-system`}
          value={system.key}
          onChange={(event) => setSystemKey(event.target.value)}
          className={`${fieldBase} mt-1 w-full max-w-xs`}
        >
          {manufacturers.map((manufacturer) => (
            <optgroup key={manufacturer} label={manufacturer}>
              {tool.systems
                .filter((candidate) => candidate.manufacturer === manufacturer)
                .map((candidate) => (
                  // In der Liste steht der Hersteller als Gruppenüberschrift; im geschlossenen Feld (gewählter Eintrag) mit Hersteller
                  <option key={candidate.key} value={candidate.key}>
                    {candidate.key === system.key ? `${candidate.manufacturer} ${candidate.label}` : candidate.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <SystemMaterial system={system} className="mt-1" />
        {system.notice && (
          <p role="note" className={info}>
            {system.notice}
            {system.noticeRef && <span className="block text-sm text-muted">Quelle: {pipeCutRefText(tool, system.noticeRef)}</span>}
          </p>
        )}
      </div>

      {mode === 'lookup' ? (
        <ZLookup
          tool={tool}
          system={system}
          size={size}
          initialTee={initialTee}
          initialFitting={initialFitting}
        >
          <SelectField id={`${id}-size`} label="Größe 1" hint="Rohr" value={size} onChange={setSize}>
            {sizes.map((candidate) => (
              <option key={candidate} value={candidate}>
                {sizeText(system, candidate)}
              </option>
            ))}
          </SelectField>
        </ZLookup>
      ) : (
        <Calculator tool={tool} system={system} size={size} sizes={sizes} onSize={setSize} state={calc} onChange={setCalc} />
      )}

      {tool.todos.length > 0 && (
        <>
          <h3 className="mt-6 text-lg font-bold">Noch nicht hinterlegt</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-base">
            {tool.todos.map((todo) => (
              <li key={todo}>{todo}</li>
            ))}
          </ul>
        </>
      )}

      <p role="note" className={warning}>
        {tool.closingNote}
      </p>
    </>
  )
}
