import { useId, type ReactNode } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { secondaryButton } from '../../components/buttons'
import { IsoGridIcon, LabelIcon, OffsetTriangleIcon } from '../../components/icons'
import { HeadingWithClear } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { isPlanar, lowerSides, lowerSideText, offsetLeg, sequenceAngles, sequenceResult, tangentLength, TURN_DEGREES, type BendTurn, type SequenceBend, type SequenceStep } from './pipeBendSequenceCalc'
import { ArrowMarker, CENTER_LINE_DASH, MeasureHint, SketchFrame, wavePath, type MeasureHintKind } from './PipeBendSketch'
import type { BendAngle, PipeBendMethod, PipeBendRow } from './pipeBendTool'

const LENGTH_UNIT = 'mm'
const LENGTH_UNITS = alternativeUnits(LENGTH_UNIT)
/** Voreingestellte Einheit der Längenfelder, gerechnet wird intern in mm */
export const DEFAULT_LENGTH_UNIT = 'cm'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'
const card = 'mt-3 rounded-2xl border-2 border-line bg-surface p-3'

/** Vorlage: frei, Etagenbogen (zwei gleiche Bögen gegeneinander, Mittelschenkel aus dem Versatz), U-Bogen */
export type SequencePreset = 'offset' | 'u' | 'free'

interface BendInput {
  angle: BendAngle
  turn: BendTurn
  /** Schenkel nach dem Bogen als Text */
  leg: string
  unit: string
}

export interface SequenceState {
  preset: SequencePreset
  first: string
  firstUnit: string
  /** Versatz beim Etagenbogen */
  offset: string
  offsetUnit: string
  bends: BendInput[]
}

const bend = (angle: BendAngle, turn: BendTurn): BendInput => ({ angle, turn, leg: '', unit: DEFAULT_LENGTH_UNIT })

/** Ausgangszustand je Vorlage; Winkel, die das Gerät nicht kann, ersetzt der erste mögliche */
export function presetState(preset: SequencePreset, angles: BendAngle[]): SequenceState {
  const pick = (wanted: BendAngle) => (angles.includes(wanted) ? wanted : (angles[0] ?? wanted))
  const bends =
    preset === 'offset'
      ? [bend(pick('45'), 'same'), bend(pick('45'), 'opposite')]
      : preset === 'u'
        ? [bend(pick('90'), 'same'), bend(pick('90'), 'same')]
        : [bend(pick('90'), 'same')]
  return { preset, first: '', firstUnit: DEFAULT_LENGTH_UNIT, offset: '', offsetUnit: DEFAULT_LENGTH_UNIT, bends }
}

/** Länge in mm: leer = undefined, keine Zahl = NaN */
function toMm(text: string, unit: string): number | undefined {
  if (text.trim() === '') return undefined
  const value = parseDecimal(text)
  if (value === undefined) return Number.NaN
  return unit === LENGTH_UNIT ? value : math.unit(value, unit).toNumber(LENGTH_UNIT)
}

const cm = (value: number) => `${formatNumber(value / 10, 1)} cm`

type Point = { x: number; y: number }

/** Lage der Gradzahl an einem Schnittpunkt: außen, gegenüber der Winkelhalbierenden der beiden Schenkel */
export function angleLabelAt(before: Point, point: Point, after: Point, distance: number): Point {
  const unit = (to: Point) => {
    const len = Math.hypot(to.x - point.x, to.y - point.y) || 1
    return { x: (to.x - point.x) / len, y: (to.y - point.y) / len }
  }
  const a = unit(before)
  const b = unit(after)
  let out = { x: -(a.x + b.x), y: -(a.y + b.y) }
  const len = Math.hypot(out.x, out.y)
  // Gestreckt (kaum Knick): seitlich daneben
  out = len < 1e-6 ? { x: -a.y, y: a.x } : { x: out.x / len, y: out.y / len }
  return { x: point.x + out.x * distance, y: point.y + out.y * distance }
}

/** Beschriftung, die frei platziert wird: Ankerpunkt, bevorzugte Richtung und Größe der Schrift */
export interface LabelRequest {
  anchor: Point
  /** Bevorzugte Richtung vom Anker aus (Einheitsvektor) */
  prefer: Point
  width: number
  height: number
}

const segmentDistance = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/**
 * Setzt Beschriftungen nacheinander so, dass sie nicht auf dem Rohr, den Nummern oder schon gesetzten Beschriftungen
 * liegen: um den Anker werden Lagen in 16 Richtungen und mehreren Abständen geprüft. Gewählt wird die mit genug
 * Freiraum, die am nächsten am Anker und an der bevorzugten Richtung liegt. Liefert die Mittelpunkte
 */
export function placeLabels(
  requests: readonly LabelRequest[],
  pipe: readonly Point[],
  badges: readonly Point[],
  bounds: { width: number; height: number },
): Point[] {
  const PIPE_HALF = 6
  const BADGE = 9
  const placed: { center: Point; width: number; height: number }[] = []
  return requests.map((request) => {
    let best = request.anchor
    let bestScore = -Infinity
    for (const distance of [12, 16, 22, 30, 40]) {
      for (let step = 0; step < 16; step++) {
        const angle = (step * Math.PI) / 8
        const dir = { x: Math.cos(angle), y: Math.sin(angle) }
        const center = { x: request.anchor.x + dir.x * distance, y: request.anchor.y + dir.y * distance }
        const hw = request.width / 2
        const hh = request.height / 2
        const samples = [-1, 0, 1].flatMap((sx) => [-1, 0, 1].map((sy) => ({ x: center.x + sx * hw, y: center.y + sy * hh })))
        let clear = Infinity
        for (const sample of samples) {
          for (let i = 1; i < pipe.length; i++) clear = Math.min(clear, segmentDistance(sample, pipe[i - 1]!, pipe[i]!) - PIPE_HALF)
          for (const badge of badges) clear = Math.min(clear, Math.hypot(sample.x - badge.x, sample.y - badge.y) - BADGE)
        }
        for (const other of placed) {
          const gapX = Math.abs(center.x - other.center.x) - (hw + other.width / 2)
          const gapY = Math.abs(center.y - other.center.y) - (hh + other.height / 2)
          clear = Math.min(clear, Math.max(gapX, gapY))
        }
        const inside = center.x - hw >= 2 && center.x + hw <= bounds.width - 2 && center.y - hh >= 2 && center.y + hh <= bounds.height - 2
        const deviation = 1 - (dir.x * request.prefer.x + dir.y * request.prefer.y)
        const score = Math.min(clear, 4) * 10 - distance * 0.3 - deviation * 2 - (inside ? 0 : 100)
        if (score > bestScore) {
          bestScore = score
          best = center
        }
      }
    }
    placed.push({ center: best, width: request.width, height: request.height })
    return best
  })
}

/** Richtung als Einheitsvektor */
const toward = (from: Point, to: Point): Point => {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return { x: (to.x - from.x) / len, y: (to.y - from.y) / len }
}

/** Beschriftungen einer Ergebnis-Skizze: Gradzahl je Bogen, Schenkelname je Schenkel, beide frei vom Rohr */
export function sketchLabels(
  corners: readonly Point[],
  angles: readonly string[],
  open: boolean,
  pipe: readonly Point[],
  bounds: { width: number; height: number },
): { angles: Point[]; legs: (Point | undefined)[] } {
  const inner = corners.slice(1, -1)
  const angleRequests = inner.map((point, index) => ({
    anchor: point,
    prefer: toward(point, angleLabelAt(corners[index]!, point, corners[index + 2]!, 1)),
    width: angles[index]!.length * 6 + 8,
    height: 11,
  }))
  const legIndexes = corners.slice(0, -1).map((_, index) => index).filter((index) => !(open && index === corners.length - 2))
  const legRequests = legIndexes.map((index) => {
    const a = corners[index]!
    const b = corners[index + 1]!
    const d = toward(a, b)
    return { anchor: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, prefer: { x: d.y, y: -d.x }, width: 16, height: 12 }
  })
  const centers = placeLabels([...angleRequests, ...legRequests], pipe, inner, bounds)
  const legs: (Point | undefined)[] = corners.slice(0, -1).map(() => undefined)
  legIndexes.forEach((index, i) => (legs[index] = centers[angleRequests.length + i]))
  return { angles: centers.slice(0, angleRequests.length), legs }
}

/** Gradzahl eines Bogens in den Skizzen */
function AngleLabel({ at, angle }: { at: Point; angle: string }) {
  return (
    <text data-testid="bend-angle" x={at.x} y={at.y + 3.5} fontSize={10} fontWeight="bold" textAnchor="middle" fill="currentColor">
      {angle}°
    </text>
  )
}

function Field({
  id,
  label,
  name,
  sketch,
  solid = false,
  optional = false,
  value,
  unit,
  onChange,
  onUnit,
}: {
  id: string
  label: string
  /** Name des Maßes als zweite, kleinere graue Zeile, z. B. „Schenkel L1“ */
  name?: string
  /** Hilfsskizze: welches Maß gemeint ist */
  sketch: MeasureHintKind
  /** Feld außerhalb eines Blocks: Hilfsskizze deckend */
  solid?: boolean
  /** Freiwillige Eingabe: „optional“ rechts in der Beschriftungszeile */
  optional?: boolean
  value: string
  unit: string
  onChange: (value: string) => void
  onUnit: (unit: string) => void
}) {
  const invalid = value.trim() !== '' && parseDecimal(value) === undefined
  return (
    <div className="mt-3 flex flex-col">
      <label htmlFor={id} className="flex flex-1 items-end gap-2 pr-24 font-semibold">
        <span>
          <span className="block">{label}</span>
          {name && <span className="block text-sm font-normal text-muted">{name}</span>}
          <span className="sr-only"> in {formatAnyUnit(unit)}</span>
        </span>
        {optional && <OptionalTag />}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-invalid={invalid}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldBase} w-28 ${invalid ? 'border-warn-ink outline-2 outline-warn' : ''}`}
        />
        <UnitSelect id={`${id}-unit`} label={`Einheit für ${label}`} units={LENGTH_UNITS} value={unit} onChange={onUnit} />
        <span className="-mt-7 ml-auto self-end">
          <MeasureHint kind={sketch} solid={solid} />
        </span>
      </div>
    </div>
  )
}

type Vec = { x: number; y: number; z: number }
const add = (a: Vec, b: Vec, f = 1): Vec => ({ x: a.x + b.x * f, y: a.y + b.y * f, z: a.z + b.z * f })
const scaleVec = (a: Vec, f: number): Vec => ({ x: a.x * f, y: a.y * f, z: a.z * f })
const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })

/**
 * Räumliche Achse in mm: Start am Rohrende, erster Schenkel nach oben (y), erster Bogen nach rechts (x). Je Bogen wird die
 * Biegerichtung n um die Rohrrichtung d gedreht (rechte Hand, TURN_DEGREES), dann gebogen: d' = d·cos θ + n·sin θ,
 * n' = n·cos θ − d·sin θ. Liefert die Schnittpunkte und die Achse als Punktfolge mit abgetasteten Bögen
 */
export function sequencePoints3d(firstLeg: number, bends: readonly SequenceBend[], tailLength: number, radius: number) {
  let d: Vec = { x: 0, y: 1, z: 0 }
  let n: Vec = { x: 1, y: 0, z: 0 }
  const corners: Vec[] = [{ x: 0, y: 0, z: 0 }]
  let leg = firstLeg
  bends.forEach((item, index) => {
    corners.push(add(corners.at(-1)!, d, leg))
    if (index > 0) {
      const psi = (TURN_DEGREES[item.turn] * Math.PI) / 180
      n = add(scaleVec(n, Math.cos(psi)), cross(d, n), Math.sin(psi))
    }
    const theta = (Number(item.angle) * Math.PI) / 180
    ;[d, n] = [add(scaleVec(d, Math.cos(theta)), n, Math.sin(theta)), add(scaleVec(n, Math.cos(theta)), d, -Math.sin(theta))]
    leg = item.leg ?? tailLength
  })
  corners.push(add(corners.at(-1)!, d, leg))

  // Achse mit Bögen: je Ecke von Tangentenpunkt zu Tangentenpunkt um den Mittelpunkt in der Biegeebene
  const path: Vec[] = [corners[0]!]
  bends.forEach((item, index) => {
    const corner = corners[index + 1]!
    const before = corners[index]!
    const after = corners[index + 2]!
    const unit = (a: Vec, b: Vec) => {
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1
      return { dir: scaleVec({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, 1 / len), len }
    }
    const inn = unit(before, corner)
    const out = unit(corner, after)
    const theta = (Number(item.angle) * Math.PI) / 180
    const t = Math.min(tangentLength(radius, item.angle), inn.len / 2, out.len / 2)
    const r = t / Math.tan(theta / 2)
    const start = add(corner, inn.dir, -t)
    // Biegerichtung in der Ebene: Anteil von out senkrecht zu in
    const dot = out.dir.x * inn.dir.x + out.dir.y * inn.dir.y + out.dir.z * inn.dir.z
    const side = add(out.dir, inn.dir, -dot)
    const sideLen = Math.hypot(side.x, side.y, side.z) || 1
    const normal = scaleVec(side, 1 / sideLen)
    const center = add(start, normal, r)
    for (let step = 0; step <= 12; step++) {
      const phi = (theta * step) / 12
      path.push(add(add(center, normal, -r * Math.cos(phi)), inn.dir, r * Math.sin(phi)))
    }
  })
  path.push(corners.at(-1)!)
  return { corners, path }
}

/** Schrägbild (isometrisch): x nach rechts unten, z nach links unten, y nach oben */
const iso = (p: Vec) => ({ x: (p.x - p.z) * Math.cos(Math.PI / 6), y: -p.y + (p.x + p.z) * Math.sin(Math.PI / 6) })

/** Drehung um die Senkrechte in Vierteldrehungen: das isometrische Raster bleibt dabei gleich */
const turnView = (p: Vec, quarter: number): Vec => {
  const phi = (quarter * Math.PI) / 2
  const c = Math.round(Math.cos(phi))
  const s = Math.round(Math.sin(phi))
  return { x: p.x * c - p.z * s, y: p.y, z: p.x * s + p.z * c }
}

/**
 * Güte einer Ansicht: Das Schrägbild verschluckt Strecken entlang der Raumdiagonale, ein Schenkel kann dann verkürzt
 * erscheinen oder genau auf einem anderen liegen. Bewertet wird der schlechteste Wert aus sichtbarer Länge je Schenkel
 * (Anteil der echten Länge) und Winkel zwischen benachbarten Schenkeln im Bild (Sinus)
 */
export function viewScore(corners: readonly Vec[], quarter: number): number {
  const flat = corners.map((p) => iso(turnView(p, quarter)))
  let worst = Infinity
  const legs = corners.slice(1).map((p, i) => {
    const real = Math.hypot(p.x - corners[i]!.x, p.y - corners[i]!.y, p.z - corners[i]!.z) || 1
    const dx = flat[i + 1]!.x - flat[i]!.x
    const dy = flat[i + 1]!.y - flat[i]!.y
    const shown = Math.hypot(dx, dy)
    worst = Math.min(worst, shown / real)
    return { dx: dx / (shown || 1), dy: dy / (shown || 1) }
  })
  for (let i = 1; i < legs.length; i++) {
    worst = Math.min(worst, Math.abs(legs[i - 1]!.dx * legs[i]!.dy - legs[i - 1]!.dy * legs[i]!.dx))
  }
  return worst
}

/** Beste der vier Ansichten (bei Gleichstand die erste, also die Grundansicht) */
export function bestView(corners: readonly Vec[]): number {
  let best = 0
  for (let quarter = 1; quarter < 4; quarter++) {
    if (viewScore(corners, quarter) > viewScore(corners, best) + 1e-9) best = quarter
  }
  return best
}

/** Achsfarben des Dimensionskreuzes: gedämpft, auf hellem und dunklem Grund gut lesbar */
export const AXIS_COLORS = { x: '#e5636b', y: '#3fb47c', z: '#5b8def' } as const

/**
 * Dimensionskreuz: die drei Raumachsen mit ihren Orientierungen. R = +x (der erste Bogen geht nach rechts), L = −x,
 * V = +z (vorne), H = −z (hinten), O = oben (+y), U = unten (−y). Liefert die Bildrichtungen für die gewählte Ansicht
 */
export function crossDirections(quarter: number) {
  const dir = (v: Vec) => {
    const p = iso(turnView(v, quarter))
    const len = Math.hypot(p.x, p.y) || 1
    return { x: p.x / len, y: p.y / len }
  }
  // Farben je Achse wie in 3D-Programmen üblich, gedämpft: links/rechts rot, oben/unten grün, vorne/hinten blau
  return [
    { label: 'R', color: AXIS_COLORS.x, ...dir({ x: 1, y: 0, z: 0 }) },
    { label: 'L', color: AXIS_COLORS.x, ...dir({ x: -1, y: 0, z: 0 }) },
    { label: 'V', color: AXIS_COLORS.z, ...dir({ x: 0, y: 0, z: 1 }) },
    { label: 'H', color: AXIS_COLORS.z, ...dir({ x: 0, y: 0, z: -1 }) },
    { label: 'O', color: AXIS_COLORS.y, ...dir({ x: 0, y: 1, z: 0 }) },
    { label: 'U', color: AXIS_COLORS.y, ...dir({ x: 0, y: -1, z: 0 }) },
  ]
}

/** Runde Kästchengrößen in mm für das Raster */
const GRID_STEPS = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000]

/**
 * Isometrisches Raster durch den Ursprung (Rohrende): Linien in den drei Achsrichtungen des Schrägbilds (x nach rechts
 * unten, z nach links unten, y senkrecht), über die ganze Fläche. Kästchengröße: vorgegeben oder die kleinste runde
 * Länge, die im Bild mindestens 14 Einheiten lang ist
 */
export function isoGrid(origin: { x: number; y: number }, scale: number, width: number, height: number, cellMm?: number) {
  const cellSize = cellMm ?? GRID_STEPS.find((step) => step * scale >= 14) ?? GRID_STEPS.at(-1)!
  const cell = cellSize * scale
  const c = Math.cos(Math.PI / 6)
  const directions = [
    { x: c, y: 0.5 },
    { x: -c, y: 0.5 },
    { x: 0, y: 1 },
  ]
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = []
  const reach = Math.hypot(width, height) * 2
  // Abstand paralleler Linien im Dreiecksraster: Kästchenlänge · sin 60°
  const spacing = cell * Math.sin(Math.PI / 3)
  for (const u of directions) {
    const n = { x: -u.y, y: u.x }
    const offsets = [0, width].flatMap((x) => [0, height].map((y) => (x - origin.x) * n.x + (y - origin.y) * n.y))
    const from = Math.floor(Math.min(...offsets) / spacing) - 1
    const to = Math.ceil(Math.max(...offsets) / spacing) + 1
    for (let k = from; k <= to; k++) {
      const p = { x: origin.x + n.x * k * spacing, y: origin.y + n.y * k * spacing }
      lines.push({ x1: p.x - u.x * reach, y1: p.y - u.y * reach, x2: p.x + u.x * reach, y2: p.y + u.y * reach })
    }
  }
  return { cellMm: cellSize, lines }
}

/**
 * Eckpunkte auf Rasterknoten einrasten (Vielfache der Kästchengröße je Achse). Die Skizze ist nicht maßstäblich; so
 * liegen Schenkel entlang der Achsen und 45°-Schenkel mit gleichen Anteilen genau auf den Rasterlinien. Fallen zwei
 * Ecken zusammen, rückt die spätere um ein Kästchen in Richtung ihres Schenkels
 */
export function snapCorners(corners: readonly Vec[], cellMm: number): Vec[] {
  const snap = (v: number) => Math.round(v / cellMm) * cellMm
  const result: Vec[] = []
  corners.forEach((point, index) => {
    let next = { x: snap(point.x), y: snap(point.y), z: snap(point.z) }
    const previous = result[index - 1]
    if (previous && next.x === previous.x && next.y === previous.y && next.z === previous.z) {
      const leg = { x: point.x - corners[index - 1]!.x, y: point.y - corners[index - 1]!.y, z: point.z - corners[index - 1]!.z }
      const axis = (['x', 'y', 'z'] as const).reduce((a, b) => (Math.abs(leg[b]) > Math.abs(leg[a]) ? b : a))
      next = { ...next, [axis]: next[axis] + Math.sign(leg[axis] || 1) * cellMm }
    }
    result.push(next)
  })
  return result
}

/** Rohrachse durch die Eckpunkte mit Bögen; Winkel aus der Lage der Schenkel, Radius höchstens bis zur Schenkelmitte */
export function roundedPath(corners: readonly Vec[], radius: number): Vec[] {
  const path: Vec[] = [corners[0]!]
  for (let index = 1; index < corners.length - 1; index++) {
    const corner = corners[index]!
    const unit = (a: Vec, b: Vec) => {
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1
      return { dir: scaleVec({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, 1 / len), len }
    }
    const inn = unit(corners[index - 1]!, corner)
    const out = unit(corner, corners[index + 1]!)
    const dot = Math.max(-1, Math.min(1, out.dir.x * inn.dir.x + out.dir.y * inn.dir.y + out.dir.z * inn.dir.z))
    const theta = Math.acos(dot)
    if (theta < 1e-6 || theta > Math.PI - 1e-6) {
      path.push(corner)
      continue
    }
    const t = Math.min(radius * Math.tan(theta / 2), inn.len / 2, out.len / 2)
    const r = t / Math.tan(theta / 2)
    const start = add(corner, inn.dir, -t)
    const side = add(out.dir, inn.dir, -dot)
    const normal = scaleVec(side, 1 / (Math.hypot(side.x, side.y, side.z) || 1))
    const center = add(start, normal, r)
    for (let step = 0; step <= 12; step++) {
      const phi = (theta * step) / 12
      path.push(add(add(center, normal, -r * Math.cos(phi)), inn.dir, r * Math.sin(phi)))
    }
  }
  path.push(corners.at(-1)!)
  return path
}

/**
 * Rasterknoten nahe einem Bildpunkt: Knoten = Ursprung + i · Kästchen in x-Richtung + j · Kästchen in z-Richtung.
 * Mit bounds nur Knoten innerhalb dieses Rechtecks (der nächste davon); ohne passenden Knoten der Bildpunkt selbst
 */
export function nearestNode(
  origin: { x: number; y: number },
  cell: number,
  spot: { x: number; y: number },
  bounds?: { minX: number; minY: number; maxX: number; maxY: number },
) {
  const c = Math.cos(Math.PI / 6)
  const dx = spot.x - origin.x
  const dy = spot.y - origin.y
  const i0 = Math.round((dx / (cell * c) + (2 * dy) / cell) / 2)
  const j0 = Math.round(((2 * dy) / cell - dx / (cell * c)) / 2)
  const node = (i: number, j: number) => ({ x: origin.x + (i - j) * cell * c, y: origin.y + ((i + j) * cell) / 2 })
  if (!bounds) return node(i0, j0)
  let best: { x: number; y: number } | undefined
  for (let i = i0 - 6; i <= i0 + 6; i++) {
    for (let j = j0 - 6; j <= j0 + 6; j++) {
      const p = node(i, j)
      if (p.x < bounds.minX || p.x > bounds.maxX || p.y < bounds.minY || p.y > bounds.maxY) continue
      if (!best || Math.hypot(p.x - spot.x, p.y - spot.y) < Math.hypot(best.x - spot.x, best.y - spot.y)) best = p
    }
  }
  return best ?? spot
}

/** Schraffur der Versatzdreiecke: sehr helles Grau, halbtransparent gezeichnet */
const HATCH_COLOR = '#e2e5e9'

/**
 * Versatzdreiecke wie in der Rohrleitungsisometrie: läuft ein Schenkel schräg zu den Achsen, zeigt ein schraffiertes
 * Dreieck, in welcher Ebene er schräg liegt. Schräg in einer Ebene: ein Dreieck aus den beiden Achsanteilen. Schräg im
 * Raum: ein waagrechtes Dreieck aus den Anteilen L/R und V/H und ein senkrechtes bis zum Schenkelende
 */
export function offsetTriangles(corners: readonly Vec[]): Vec[][] {
  const eps = 1e-6
  const triangles: Vec[][] = []
  corners.slice(1).forEach((end, index) => {
    const start = corners[index]!
    const leg = { x: end.x - start.x, y: end.y - start.y, z: end.z - start.z }
    const axes = (['x', 'z', 'y'] as const).filter((axis) => Math.abs(leg[axis]) > eps)
    if (axes.length < 2) return
    if (axes.length === 2) {
      const first = axes[0]!
      triangles.push([start, { ...start, [first]: end[first] }, end])
      return
    }
    const horizontal = { x: end.x, y: start.y, z: end.z }
    triangles.push([start, { ...start, x: end.x }, horizontal], [start, horizontal, end])
  })
  return triangles
}

/**
 * Schrägbild des fertigen Teils bei räumlich gedrehten Bögen: randlos im Rahmen, isometrisches Raster (abschaltbar),
 * Dimensionskreuz auf einem Rasterknoten, Rohr auf Rasterknoten eingerastet. Nicht maßstäblich
 */
function SequenceSpaceSketch({
  firstLeg,
  bends,
  radius,
  open,
  showGrid,
  showOffsets,
  showLabels,
}: {
  firstLeg: number
  bends: SequenceBend[]
  radius: number
  open: boolean
  showGrid: boolean
  showOffsets: boolean
  showLabels: boolean
}) {
  const known = [firstLeg, ...bends.map((item) => item.leg).filter((leg): leg is number => leg !== undefined)]
  const { corners } = sequencePoints3d(firstLeg, bends, Math.max(...known) * 0.4, radius)
  // Ansicht so drehen, dass kein Schenkel verkürzt oder auf einem anderen liegt
  const quarter = bestView(corners)
  const width = 400
  const height = 250
  const pad = 34
  const fit = (points: { x: number; y: number }[]) => {
    const minX = Math.min(...points.map((p) => p.x))
    const minY = Math.min(...points.map((p) => p.y))
    const spanX = Math.max(Math.max(...points.map((p) => p.x)) - minX, 1)
    const spanY = Math.max(Math.max(...points.map((p) => p.y)) - minY, 1)
    const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY)
    return {
      scale,
      map: (p: { x: number; y: number }) => ({
        x: pad + (p.x - minX) * scale + (width - 2 * pad - spanX * scale) / 2,
        y: pad + (p.y - minY) * scale + (height - 2 * pad - spanY * scale) / 2,
      }),
    }
  }
  // Kästchengröße aus der echten Größe, dann Ecken einrasten und neu einpassen
  const first = fit(corners.map((p) => iso(turnView(p, quarter))))
  const cellMm = GRID_STEPS.find((step) => step * first.scale >= 22) ?? GRID_STEPS.at(-1)!
  const snapped = snapCorners(corners, cellMm)
  const path = roundedPath(snapped, radius)
  const flatCorners = snapped.map((p) => iso(turnView(p, quarter)))
  const { scale, map } = fit([...path.map((p) => iso(turnView(p, quarter))), ...flatCorners])
  const screen = path.map((p) => map(iso(turnView(p, quarter))))
  const screenCorners = flatCorners.map(map)
  const labels = sketchLabels(screenCorners, bends.map((item) => item.angle), open, screen, { width, height })
  const triangles = offsetTriangles(snapped).map((triangle) => triangle.map((p) => map(iso(turnView(p, quarter)))))
  const d = screen.map((p, index) => `${index === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const end = screen.at(-1)!
  const before = screen.at(-2)!
  const len = Math.hypot(end.x - before.x, end.y - before.y) || 1
  const origin = screenCorners[0]!
  const cell = cellMm * scale
  const grid = isoGrid(origin, scale, width, height, cellMm)

  // Dimensionskreuz auf den Rasterknoten in der Ecke, die am weitesten vom Rohr entfernt ist
  const arm = Math.min(Math.max(cell, 16), 24)
  // Platz für Arm und Buchstabe: das Kreuz wird nie vom Rahmen abgeschnitten; oben rechts liegt der Raster-Knopf
  const margin = arm + 16
  const bounds = { minX: margin, minY: margin, maxX: width - margin, maxY: height - margin }
  const spots = [
    { x: margin, y: height - margin },
    { x: width - margin, y: height - margin },
    { x: margin, y: margin },
    { x: width - margin, y: margin },
  ].map((spot) => nearestNode(origin, cell, spot, bounds))
  const clearance = (spot: { x: number; y: number }) => Math.min(...screen.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y)))
  const crossAt = spots.reduce((best, spot) => (clearance(spot) > clearance(best) ? spot : best))

  return (
    <SketchFrame bleed>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Skizze: fertiges Teil im Schrägbild" className="block w-full">
        {showGrid && (
          <g data-testid="iso-grid" stroke="currentColor" strokeOpacity={0.15} strokeWidth={0.75}>
            {grid.lines.map((line, index) => (
              <line key={index} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
            ))}
          </g>
        )}
        {/* Dimensionskreuz: drei Achsen mit Orientierung, Mittelpunkt auf einem Rasterknoten */}
        <g data-testid="dimension-cross" fontSize={10} fontWeight="bold" textAnchor="middle">
          {crossDirections(quarter).map((direction) => (
            <g key={direction.label}>
              <line
                x1={crossAt.x}
                y1={crossAt.y}
                x2={crossAt.x + direction.x * arm}
                y2={crossAt.y + direction.y * arm}
                stroke={direction.color}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <text x={crossAt.x + direction.x * (arm + 8)} y={crossAt.y + direction.y * (arm + 8) + 3.5} fill={direction.color}>
                {direction.label}
              </text>
            </g>
          ))}
          <circle cx={crossAt.x} cy={crossAt.y} r={2.5} fill="currentColor" />
        </g>
        {showOffsets && triangles.length > 0 && (
          <g data-testid="offset-triangles">
            <defs>
              <pattern id="pb-offset-hatch" width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1={0} y1={0} x2={0} y2={5} stroke={HATCH_COLOR} strokeOpacity={0.5} strokeWidth={1} />
              </pattern>
            </defs>
            {triangles.map((triangle, index) => (
              <polygon
                key={index}
                points={triangle.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="url(#pb-offset-hatch)"
                stroke={HATCH_COLOR}
                strokeOpacity={0.5}
                strokeWidth={0.75}
              />
            ))}
          </g>
        )}
        <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={10} strokeLinejoin="round" />
        <path d={d} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray={CENTER_LINE_DASH} />
        {open && <path d={wavePath(end.x, end.y, (end.x - before.x) / len, (end.y - before.y) / len)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
        {screenCorners.slice(1, -1).map((point, index) => (
          <g key={index}>
            <circle cx={point.x} cy={point.y} r={8} fill="var(--color-accent, currentColor)" />
            <text x={point.x} y={point.y + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill="var(--color-accent-ink, white)">
              {index + 1}
            </text>
            {showLabels && <AngleLabel at={labels.angles[index]!} angle={bends[index]!.angle} />}
          </g>
        ))}
        {labels.legs.map((at, index) => {
          if (!at || !showLabels) return null
          return (
            <text key={`l${index}`} x={at.x} y={at.y + 4} fontSize={11} textAnchor="middle" fill="currentColor">
              L{index + 1}
            </text>
          )
        })}
      </svg>
    </SketchFrame>
  )
}

/** Umschalter in der Titelzeile des Ergebnisses: Symbol, gedrückt in Akzentfarbe */
function ToggleButton({ pressed, onToggle, show, hide, children }: { pressed: boolean; onToggle: () => void; show: string; hide: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={pressed ? hide : show}
      title={pressed ? hide : show}
      onClick={onToggle}
      className={`inline-flex size-12 items-center justify-center rounded-xl border-2 ${pressed ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'}`}
    >
      {children}
    </button>
  )
}

/** Legende der Querschnitte: kleine Querschnitte als Muster mit der Bedeutung der Farben */
function CrossSectionLegend() {
  const swatch = (children: ReactNode) => (
    <svg viewBox="0 0 28 28" aria-hidden="true" className="size-6 shrink-0">
      <circle cx={14} cy={12} r={6.5} fill="none" stroke="currentColor" strokeOpacity={0.4} strokeWidth={4} />
      {children}
    </svg>
  )
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="flex flex-wrap justify-center gap-x-5 gap-y-1">
        <span className="inline-flex items-center gap-1.5">
          {swatch(<circle cx={14} cy={5.5} r={2.6} fill={AXIS_COLORS.z} />)}
          Längsstrich
        </span>
        <span className="inline-flex items-center gap-1.5">
          {swatch(<path d="M 22.2 19.4 A 11 11 0 0 1 5.8 19.4" fill="none" stroke="var(--color-accent, currentColor)" strokeWidth={3.5} strokeLinecap="round" />)}
          Biegeform, diese Seite liegt unten
        </span>
      </span>
    </span>
  )
}

/** Kacheln der Richtungswahl in der Anordnung 2 × 2: oben in der Ebene, unten räumlich */
const TURN_OPTIONS: { key: BendTurn; label: string; note: string }[] = [
  { key: 'same', label: 'Gleiche Richtung', note: 'wie U-Bogen' },
  { key: 'opposite', label: 'Gegenrichtung', note: 'wie Etagenbogen' },
  { key: 'left', label: 'Links herum', note: 'räumlich, 90°' },
  { key: 'right', label: 'Rechts herum', note: 'räumlich, 90°' },
]

/**
 * Hilfsgrafik einer Richtungskachel im Schrägbild: erster Schenkel nach oben, Bogen nach rechts (grau), der nächste
 * Bogen gelb in die gewählte Richtung (wie in sequencePoints3d: gleich = nach unten, gegen = nach oben, rechts herum =
 * nach hinten, links herum = nach vorne)
 */
export function TurnHint({ turn, active = false }: { turn: BendTurn; active?: boolean }) {
  const c = Math.cos(Math.PI / 6)
  const start = { x: 14, y: 40 }
  const corner1 = { x: 14, y: 20 }
  const corner2 = { x: 14 + 18 * c, y: 20 + 9 }
  const next = { same: { x: 0, y: 1 }, opposite: { x: 0, y: -1 }, right: { x: c, y: -0.5 }, left: { x: -c, y: 0.5 } }[turn]
  const end = { x: corner2.x + next.x * 16, y: corner2.y + next.y * 16 }
  return (
    <svg viewBox="0 0 48 46" aria-hidden="true" className="h-12 w-12 shrink-0">
      <polyline
        points={`${start.x},${start.y} ${corner1.x},${corner1.y} ${corner2.x},${corner2.y}`}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={4}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <line x1={corner2.x} y1={corner2.y} x2={end.x} y2={end.y} stroke={active ? 'currentColor' : 'var(--color-accent, currentColor)'} strokeWidth={4} strokeLinecap="round" />
    </svg>
  )
}

/** Richtung gegenüber dem vorigen Bogen: vier Kacheln 2 × 2, je mit Hilfsgrafik */
function TurnPicker({ name, selected, onSelect }: { name: string; selected: BendTurn; onSelect: (turn: BendTurn) => void }) {
  return (
    <div className="mt-4">
      <p className="font-semibold">{name}</p>
      <div role="group" aria-label={name} className="mt-1 grid grid-cols-2 gap-2">
        {TURN_OPTIONS.map((option) => {
          const active = option.key === selected
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.key)}
              className={`flex min-h-16 items-center gap-2 rounded-xl border-2 px-2 py-1 text-left leading-tight ${
                active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'
              }`}
            >
              <TurnHint turn={option.key} active={active} />
              <span>
                <span className="block text-base font-bold">{option.label}</span>
                <span className={`block text-xs ${active ? '' : 'text-muted'}`}>{option.note}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Anleitung zum Drehen vor einem Bogen; vom noch geraden Rohrende aus gesehen, weil das Rohr im festen Bieger gedreht wird */
export function turnInstruction(turn: BendTurn): string {
  switch (turn) {
    case 'same':
      return 'Rohr nicht drehen, Bogen in dieselbe Richtung.'
    case 'opposite':
      return 'Rohr vorher um 180° drehen, Bogen geht zurück.'
    case 'right':
      return 'Rohr vorher um 90° im Uhrzeigersinn drehen, Blick vom noch geraden Rohrende. Mit der Skizze vergleichen.'
    case 'left':
      return 'Rohr vorher um 90° gegen den Uhrzeigersinn drehen, Blick vom noch geraden Rohrende. Mit der Skizze vergleichen.'
  }
}

/** Bogen- und Schenkelzüge in mm: Schnittpunkte der Achsen, Start am Rohrende nach oben, erster Bogen nach rechts */
export function sequencePoints(firstLeg: number, bends: readonly SequenceBend[], tailLength: number) {
  const points = [{ x: 0, y: 0 }]
  const turns: { sign: number; angle: BendAngle }[] = []
  let dx = 0
  let dy = -1
  let sign = 1
  let leg = firstLeg
  bends.forEach((item, index) => {
    const last = points.at(-1)!
    points.push({ x: last.x + dx * leg, y: last.y + dy * leg })
    if (index > 0 && item.turn === 'opposite') sign = -sign
    const phi = (sign * Number(item.angle) * Math.PI) / 180
    ;[dx, dy] = [dx * Math.cos(phi) - dy * Math.sin(phi), dx * Math.sin(phi) + dy * Math.cos(phi)]
    turns.push({ sign, angle: item.angle })
    leg = item.leg ?? tailLength
  })
  const last = points.at(-1)!
  points.push({ x: last.x + dx * leg, y: last.y + dy * leg })
  return { points, turns }
}

/** Skizze des fertigen Teils in einer Ebene: Schenkel L1 … Ln, Bögen nummeriert. Nicht maßstäblich genau, aber in den Proportionen */
function SequenceShapeSketch({
  firstLeg,
  bends,
  radius,
  open,
  showLabels,
}: {
  firstLeg: number
  bends: SequenceBend[]
  radius: number
  /** Letzter Schenkel unbekannt: Rohr läuft weiter (Bruchwelle) */
  open: boolean
  /** Gradzahlen und Schenkelnamen zeigen */
  showLabels: boolean
}) {
  const known = [firstLeg, ...bends.map((item) => item.leg).filter((leg): leg is number => leg !== undefined)]
  const tail = Math.max(...known) * 0.4
  const { points, turns } = sequencePoints(firstLeg, bends, tail)
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const width = 280
  const height = 200
  const pad = 26
  const scale = Math.min((width - 2 * pad) / Math.max(Math.max(...xs) - Math.min(...xs), 1), (height - 2 * pad) / Math.max(Math.max(...ys) - Math.min(...ys), 1))
  const map = (point: { x: number; y: number }) => ({
    x: pad + (point.x - Math.min(...xs)) * scale + (width - 2 * pad - (Math.max(...xs) - Math.min(...xs)) * scale) / 2,
    y: pad + (point.y - Math.min(...ys)) * scale,
  })
  const screen = points.map(map)
  const r = Math.max(radius * scale, 5)

  // Achse mit gerundeten Ecken; Tangentenlänge höchstens bis zur Schenkelmitte, damit die Skizze lesbar bleibt
  let path = `M ${screen[0]!.x} ${screen[0]!.y}`
  turns.forEach((turn, index) => {
    const p = screen[index + 1]!
    const before = screen[index]!
    const after = screen[index + 2]!
    const lenIn = Math.hypot(p.x - before.x, p.y - before.y)
    const lenOut = Math.hypot(after.x - p.x, after.y - p.y)
    const t = Math.min(tangentLength(r, turn.angle), lenIn / 2, lenOut / 2)
    const rr = t / Math.tan((Number(turn.angle) * Math.PI) / 360)
    const a = { x: p.x - ((p.x - before.x) / lenIn) * t, y: p.y - ((p.y - before.y) / lenIn) * t }
    const b = { x: p.x + ((after.x - p.x) / lenOut) * t, y: p.y + ((after.y - p.y) / lenOut) * t }
    path += ` L ${a.x} ${a.y} A ${rr} ${rr} 0 0 ${turn.sign > 0 ? 1 : 0} ${b.x} ${b.y}`
  })
  const end = screen.at(-1)!
  const beforeEnd = screen.at(-2)!
  path += ` L ${end.x} ${end.y}`
  const endLen = Math.hypot(end.x - beforeEnd.x, end.y - beforeEnd.y)
  const endDir = { x: (end.x - beforeEnd.x) / endLen, y: (end.y - beforeEnd.y) / endLen }
  const labels = sketchLabels(screen, turns.map((turn) => turn.angle), open, screen, { width, height })

  return (
    <SketchFrame>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Skizze: fertiges Teil" className="mx-auto w-full max-w-sm">
      <path d={path} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={10} strokeLinejoin="round" />
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray={CENTER_LINE_DASH} />
      {open && <path d={wavePath(end.x, end.y, endDir.x, endDir.y)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
      {/* Schnittpunkte und Schenkel */}
      {screen.slice(1, -1).map((point, index) => (
        <g key={`p${index}`}>
          <polyline
            points={`${screen[index]!.x},${screen[index]!.y} ${point.x},${point.y} ${screen[index + 2]!.x},${screen[index + 2]!.y}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={0.75}
            strokeDasharray={CENTER_LINE_DASH}
          />
          <circle cx={point.x} cy={point.y} r={8} fill="var(--color-accent, currentColor)" />
          <text x={point.x} y={point.y + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill="var(--color-accent-ink, white)">
            {index + 1}
          </text>
          {showLabels && <AngleLabel at={labels.angles[index]!} angle={bends[index]!.angle} />}
        </g>
      ))}
      {labels.legs.map((at, index) => {
        if (!at || !showLabels) return null
        return (
          <text key={`l${index}`} x={at.x} y={at.y + 4} fontSize={11} textAnchor="middle" fill="currentColor">
            L{index + 1}
          </text>
        )
      })}
    </svg>
    </SketchFrame>
  )
}

/**
 * Gerades Rohr mit allen Anzeichnungen, nummeriert wie die Bögen, darunter die Abstände als Kettenmaß ab dem gemessenen
 * Rohrende. Unter jeder Anzeichnung ein Rohrquerschnitt mit Blick vom gemessenen Rohrende, so gedreht, dass die Seite
 * an der Biegeform unten liegt: gelbe Schale = Biegeform, blauer Punkt = Längsstrich
 */
function SequenceMarkSketch({ steps, total }: { steps: SequenceStep[]; total?: number }) {
  const length = total ?? steps.at(-1)!.mark * 1.25
  const x0 = 16
  const x1 = 300
  const pos = (value: number) => x0 + (Math.max(0, value) / length) * (x1 - x0)
  const sides = lowerSides(steps.map((step) => step.turn))
  const r = 9
  const shell = r + 5
  const dimY = 72
  const crossY = 116
  const marker = 'pb-arrow-chain'
  // Querschnitte nicht überlappen lassen: Mindestabstand, sonst nach rechts rücken
  const crossX: number[] = []
  steps.forEach((step, index) => {
    const wanted = pos(step.mark)
    crossX.push(index === 0 ? wanted : Math.max(wanted, crossX[index - 1]! + 2 * shell + 8))
  })
  // Kettenmaß: Rohrende, alle Anzeichnungen, bei bekannter Zuschnittlänge auch das andere Rohrende
  const chain = [0, ...steps.map((step) => step.mark), ...(total === undefined ? [] : [total])]
  const segments = chain.slice(1).map((value, index) => ({ from: chain[index]!, to: value }))
  return (
    <SketchFrame caption={<CrossSectionLegend />}>
      <svg viewBox="0 0 320 152" role="img" aria-label="Skizze: Markierungen auf dem geraden Rohr" className="mx-auto w-full max-w-md">
        <ArrowMarker id={marker} />
        <text x={160} y={10} fontSize={9} textAnchor="middle" fill="currentColor" fillOpacity={0.7}>
          Gerades Rohr, Blick von der Seite
        </text>
        <g transform="translate(0 16)">
        <text x={160} y={95} fontSize={9} textAnchor="middle" fill="currentColor" fillOpacity={0.7}>
          Querschnitt, Blick vom gemessenen Rohrende
        </text>
        <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeOpacity={0.25} strokeWidth={12} />
        <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeWidth={1} strokeDasharray={CENTER_LINE_DASH} />
        {total === undefined && <path d={wavePath(x1, 50, 1, 0)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
        {/* Längsstrich oben auf dem Rohr */}
        <line x1={x0} y1={44.5} x2={x1} y2={44.5} stroke={AXIS_COLORS.z} strokeWidth={2} />
        {/* Schenkel L1 … Ln mittig zwischen den Schnittpunkten auf dem geraden Rohr */}
        {[0, ...steps.map((step) => step.intersection)].map((from, index, starts) => {
          const to = starts[index + 1] ?? total ?? length
          return (
            <text key={`leg${index}`} data-testid="mark-leg" x={(pos(from) + pos(to)) / 2} y={39} fontSize={9} textAnchor="middle" fill="currentColor">
              L{index + 1}
            </text>
          )
        })}
        {/* Kettenmaß mit Maßhilfslinien an den Rohrenden und Anzeichnungen */}
        <g data-testid="mark-chain" stroke="currentColor" strokeWidth={0.75}>
          {chain.map((value, index) => (
            <line key={index} x1={pos(value)} y1={index === 0 || index > steps.length ? 57 : 63} x2={pos(value)} y2={dimY + 4} />
          ))}
        </g>
        {segments.map((segment, index) => {
          const a = pos(segment.from)
          const b = pos(segment.to)
          const text = formatNumber(segment.to - segment.from, 1)
          // Passt die Zahl nicht zwischen die Pfeile, steht sie unter der Maßlinie
          const narrow = b - a < text.length * 4.6 + 12
          return (
            <g key={index} data-testid="chain-segment">
              <line x1={a} y1={dimY} x2={b} y2={dimY} stroke="currentColor" strokeWidth={0.75} markerStart={`url(#${marker})`} markerEnd={`url(#${marker})`} />
              <text x={(a + b) / 2} y={narrow ? dimY + 9 : dimY - 2.5} fontSize={8} textAnchor="middle" fill="currentColor">
                {text}
              </text>
            </g>
          )
        })}
        {steps.map((step, index) => {
          const x = pos(step.mark)
          const cx = crossX[index]!
          // Querschnitt gedreht: die Seite an der Biegeform zeigt nach unten, der Längsstrich dreht mit
          const longitudinal = ((180 - sides[index]!) * Math.PI) / 180
          const at = (angle: number, radius: number) => ({ x: cx + radius * Math.sin(angle), y: crossY - radius * Math.cos(angle) })
          const dot = at(longitudinal, r)
          const shellFrom = at((130 * Math.PI) / 180, shell)
          const shellTo = at((230 * Math.PI) / 180, shell)
          return (
            <g key={step.number} data-testid="lower-side">
              <line x1={x} y1={38} x2={x} y2={62} stroke="var(--color-accent, currentColor)" strokeWidth={3} />
              <circle cx={x} cy={24} r={8} fill="var(--color-accent, currentColor)" />
              <text x={x} y={28} fontSize={10} fontWeight="bold" textAnchor="middle" fill="var(--color-accent-ink, white)">
                {step.number}
              </text>
              <AngleLabel at={{ x, y: 7.5 }} angle={step.angle} />
              {/* Rohrquerschnitt von vorne: graue Rohrwand, darunter anliegend die Biegeform */}
              <circle cx={cx} cy={crossY} r={r} fill="none" stroke="currentColor" strokeOpacity={0.4} strokeWidth={5} />
              <path
                d={`M ${shellFrom.x} ${shellFrom.y} A ${shell} ${shell} 0 0 1 ${shellTo.x} ${shellTo.y}`}
                fill="none"
                stroke="var(--color-accent, currentColor)"
                strokeWidth={4}
                strokeLinecap="round"
              />
              <circle cx={dot.x} cy={dot.y} r={2.6} fill={AXIS_COLORS.z} />
            </g>
          )
        })}
        </g>
      </svg>
    </SketchFrame>
  )
}

/** Mehrere Bögen in einer Ebene: Vorlagen, Bogenliste, Anleitung mit Anzeichnungen und Skizzen */
export function PipeBendSequence({
  method,
  row,
  markLabel,
  initialState,
}: {
  method: PipeBendMethod
  row: PipeBendRow
  /** Marke an der Biegeform, z. B. „0°-Marke der Biegeform“ */
  markLabel: string
  initialState?: SequenceState
}) {
  const id = useId()
  const angles = sequenceAngles(method, row)
  const [state, setState] = useScopedState<SequenceState>('sequence', initialState ?? presetState('offset', angles))
  const update = (change: Partial<SequenceState>) => setState({ ...state, ...change })
  const updateBend = (index: number, change: Partial<BendInput>) =>
    update({ bends: state.bends.map((item, i) => (i === index ? { ...item, ...change } : item)) })

  if (angles.length === 0) {
    return (
      <p role="note" className={warning}>
        Für dieses Gerät nennt die Quelle kein Mindermaß. Eine Biegefolge lässt sich damit nicht rechnen.
      </p>
    )
  }

  // Etagenbogen: beide Bögen gleich, Mittelschenkel aus dem Versatz
  const offsetValue = state.preset === 'offset' ? toMm(state.offset, state.offsetUnit) : undefined
  const bends: SequenceBend[] = state.bends.map((item, index) => {
    const angle = angles.includes(item.angle) ? item.angle : angles[0]!
    const isMiddle = state.preset === 'offset' && index === 0
    const leg = isMiddle
      ? offsetValue !== undefined && Number.isFinite(offsetValue)
        ? offsetLeg(offsetValue, angle)
        : undefined
      : toMm(item.leg, item.unit)
    return { angle, turn: item.turn, leg: leg !== undefined && Number.isFinite(leg) ? leg : undefined }
  })
  const firstLeg = toMm(state.first, state.firstUnit)
  const result = firstLeg !== undefined && Number.isFinite(firstLeg) ? sequenceResult(method, row, firstLeg, bends) : undefined
  const [showGrid, setShowGrid] = useScopedState('isoGrid', true)
  const [showOffsets, setShowOffsets] = useScopedState('offsetTriangles', true)
  const [showLabels, setShowLabels] = useScopedState('sketchLabels', true)
  // Seite an der Biegeform je Bogen, für die Anleitung
  const sides = result ? lowerSides(result.steps.map((step) => step.turn)) : []
  const lastLeg = bends.at(-1)!.leg
  const pristine = state.first === '' && state.offset === '' && state.bends.every((item) => item.leg === '')

  const choosePreset = (preset: SequencePreset) => setState(presetState(preset, angles))
  const legLabel = (index: number) => {
    const last = index === state.bends.length - 1
    if (state.preset === 'u' && index === 0) return { label: 'Mitte bis Mitte', name: `Breite L${index + 2}` }
    return {
      label: last ? `Schnittpunkt ${index + 1} bis Rohrende` : `Schnittpunkt ${index + 1} bis ${index + 2}`,
      name: `Schenkel L${index + 2}`,
    }
  }

  return (
    <>
      <SelectionBar
        bar={{
          key: 'preset',
          name: 'Vorlage',
          options: [
            { key: 'offset', label: 'Etagenbogen', note: 'Versatz' },
            { key: 'u', label: 'U-Bogen', note: '2 × 90°' },
            { key: 'free', label: 'Frei', note: 'beliebig' },
          ],
        }}
        selected={state.preset}
        onSelect={(key) => choosePreset(key as SequencePreset)}
      />

      <section className="mt-6" aria-labelledby={`${id}-heading`}>
        <HeadingWithClear id={`${id}-heading`} onClear={() => choosePreset(state.preset)} disabled={pristine}>
          Bögen und Schenkel
        </HeadingWithClear>
        <p className="text-sm text-muted">
          Gemessen wird bis zu den Schnittpunkten der Rohrachsen, wie beim einzelnen Bogen bis Rohrmitte.
        </p>
        <Field
          id={`${id}-first`}
          label="Rohrende bis Schnittpunkt 1"
          name="Schenkel L1"
          sketch="seqFirst"
          solid
          value={state.first}
          unit={state.firstUnit}
          onChange={(first) => update({ first })}
          onUnit={(firstUnit) => update({ firstUnit })}
        />
        {state.preset === 'offset' && (
          <Field
            id={`${id}-offset`}
            label="Mitte bis Mitte quer zur Rohrrichtung"
            name="Versatz"
            sketch="offset"
            solid
            value={state.offset}
            unit={state.offsetUnit}
            onChange={(offset) => update({ offset })}
            onUnit={(offsetUnit) => update({ offsetUnit })}
          />
        )}

        {state.bends.map((item, index) => (
          <div key={index} className={card}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold">Bogen {index + 1}</p>
              {state.preset === 'free' && state.bends.length > 1 && (
                <button
                  type="button"
                  className={secondaryButton}
                  aria-label={`Bogen ${index + 1} entfernen`}
                  onClick={() => update({ bends: state.bends.filter((_, i) => i !== index) })}
                >
                  Entfernen
                </button>
              )}
            </div>
            <SelectionBar
              bar={{
                key: `angle${index}`,
                name: 'Winkel',
                options: angles.map((angle) => ({ key: angle, label: `${angle}°`, note: '' })),
              }}
              selected={bends[index]!.angle}
              onSelect={(angle) =>
                state.preset === 'offset' || state.preset === 'u'
                  ? update({ bends: state.bends.map((other) => ({ ...other, angle: angle as BendAngle })) })
                  : updateBend(index, { angle: angle as BendAngle })
              }
            />
            {index > 0 && state.preset === 'free' && (
              <TurnPicker name={`Richtung gegenüber Bogen ${index}`} selected={item.turn} onSelect={(turn) => updateBend(index, { turn })} />
            )}
            {state.preset === 'offset' && index === 0 ? (
              <p className="mt-3 text-base">
                Mittelschenkel L2 aus dem Versatz:{' '}
                <span className="font-bold">{bends[0]!.leg !== undefined ? cm(bends[0]!.leg) : 'Versatz eingeben'}</span>
                <span className="block text-sm text-muted">Versatz geteilt durch sin {bends[0]!.angle}° (eigene Rechnung)</span>
              </p>
            ) : (
              <Field
                id={`${id}-leg${index}`}
                {...legLabel(index)}
                sketch={state.preset === 'u' && index === 0 ? 'width' : index === state.bends.length - 1 ? 'seqLast' : 'seqLeg'}
                optional={index === state.bends.length - 1}
                value={item.leg}
                unit={item.unit}
                onChange={(leg) => updateBend(index, { leg })}
                onUnit={(unit) => updateBend(index, { unit })}
              />
            )}
          </div>
        ))}
        {state.preset === 'free' && (
          <button
            type="button"
            className={`${secondaryButton} mt-3 w-full`}
            onClick={() => update({ bends: [...state.bends, bend(state.bends.at(-1)!.angle, 'same')] })}
          >
            + Bogen hinzufügen
          </button>
        )}
      </section>

      {result && (
        <article className="mt-10 rounded-2xl border-2 border-accent bg-surface p-4" aria-label="Ergebnis Biegefolge">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">Ergebnis</h3>
            <div className="flex gap-2">
              <ToggleButton pressed={showLabels} onToggle={() => setShowLabels(!showLabels)} show="Bezeichnungen einblenden" hide="Bezeichnungen ausblenden">
                <LabelIcon className="size-6" />
              </ToggleButton>
              {!isPlanar(bends) && (
                <>
                  <ToggleButton pressed={showOffsets} onToggle={() => setShowOffsets(!showOffsets)} show="Versatzdreiecke einblenden" hide="Versatzdreiecke ausblenden">
                    <OffsetTriangleIcon className="size-6" />
                  </ToggleButton>
                  <ToggleButton pressed={showGrid} onToggle={() => setShowGrid(!showGrid)} show="Raster einblenden" hide="Raster ausblenden">
                    <IsoGridIcon className="size-6" />
                  </ToggleButton>
                </>
              )}
            </div>
          </div>
          {isPlanar(bends) ? (
            <SequenceShapeSketch firstLeg={firstLeg!} bends={bends} radius={row.radius ?? row.innerRadius ?? 30} open={lastLeg === undefined} showLabels={showLabels} />
          ) : (
            <SequenceSpaceSketch
              firstLeg={firstLeg!}
              bends={bends}
              radius={row.radius ?? row.innerRadius ?? 30}
              open={lastLeg === undefined}
              showGrid={showGrid}
              showOffsets={showOffsets}
              showLabels={showLabels}
            />
          )}
          {result.total !== undefined && (
            <>
              <p className="mt-4 text-lg font-bold">Zuschnitt (gerades Rohr)</p>
              <p className="text-3xl font-bold">{cm(result.total)}</p>
            </>
          )}
          {result.problems.map((problem) => (
            <p key={problem} role="note" className={warning}>
              {problem}
            </p>
          ))}
          {result.steps.length > 0 && (
            <>
              <h4 className="mt-4 font-bold">So wird angezeichnet:</h4>
              <SequenceMarkSketch steps={result.steps} total={result.total} />
              <div className="mt-3 space-y-2 text-base">
                <p>
                  <span className="font-bold">Vorbereitung:</span> Längsstrich auf die Seite ziehen, die bei Bogen 1 unten an
                  der Biegeform liegt. Alle Maße ab demselben Rohrende.
                </p>
                {result.steps.map((step, index) => (
                  <p key={step.number}>
                    <span className="font-bold">
                      Bogen {step.number}: Markierung bei {cm(step.mark)}
                    </span>
                    , an {markLabel} legen, {step.angle}° biegen.
                    {step.number > 1 && ` ${turnInstruction(step.turn)}`} {lowerSideText(sides[index]!)}
                    <span className="block text-sm text-muted">
                      Schnittpunkt bei {cm(step.intersection)} minus Rückmaß {cm(step.setback)}
                      {step.straightBefore !== undefined && `, davor etwa ${cm(Math.max(0, step.straightBefore))} gerades Rohr`}
                    </span>
                  </p>
                ))}
              </div>
            </>
          )}
        </article>
      )}
    </>
  )
}
