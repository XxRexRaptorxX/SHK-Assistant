import { useId } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { secondaryButton } from '../../components/buttons'
import { IsoGridIcon } from '../../components/icons'
import { HeadingWithClear } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { isPlanar, offsetLeg, sequenceAngles, sequenceResult, tangentLength, TURN_DEGREES, type BendTurn, type SequenceBend, type SequenceStep } from './pipeBendSequenceCalc'
import { CENTER_LINE_DASH, MeasureHint, SketchFrame, wavePath, type MeasureHintKind } from './PipeBendSketch'
import type { BendAngle, PipeBendMethod, PipeBendRow } from './pipeBendTool'

const LENGTH_UNIT = 'mm'
const LENGTH_UNITS = alternativeUnits(LENGTH_UNIT)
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

const bend = (angle: BendAngle, turn: BendTurn): BendInput => ({ angle, turn, leg: '', unit: LENGTH_UNIT })

/** Ausgangszustand je Vorlage; Winkel, die das Gerät nicht kann, ersetzt der erste mögliche */
export function presetState(preset: SequencePreset, angles: BendAngle[]): SequenceState {
  const pick = (wanted: BendAngle) => (angles.includes(wanted) ? wanted : (angles[0] ?? wanted))
  const bends =
    preset === 'offset'
      ? [bend(pick('45'), 'same'), bend(pick('45'), 'opposite')]
      : preset === 'u'
        ? [bend(pick('90'), 'same'), bend(pick('90'), 'same')]
        : [bend(pick('90'), 'same')]
  return { preset, first: '', firstUnit: LENGTH_UNIT, offset: '', offsetUnit: LENGTH_UNIT, bends }
}

/** Länge in mm: leer = undefined, keine Zahl = NaN */
function toMm(text: string, unit: string): number | undefined {
  if (text.trim() === '') return undefined
  const value = parseDecimal(text)
  if (value === undefined) return Number.NaN
  return unit === LENGTH_UNIT ? value : math.unit(value, unit).toNumber(LENGTH_UNIT)
}

const mm = (value: number) => `${formatNumber(value, 1)} mm`

function Field({
  id,
  label,
  sketch,
  optional = false,
  value,
  unit,
  onChange,
  onUnit,
}: {
  id: string
  label: string
  /** Hilfsskizze: welches Maß gemeint ist */
  sketch: MeasureHintKind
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
          {label}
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
          <MeasureHint kind={sketch} />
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

/**
 * Schrägbild des fertigen Teils bei räumlich gedrehten Bögen: randlos im Rahmen, isometrisches Raster (abschaltbar),
 * Dimensionskreuz auf einem Rasterknoten, Rohr auf Rasterknoten eingerastet. Nicht maßstäblich
 */
function SequenceSpaceSketch({ firstLeg, bends, radius, open }: { firstLeg: number; bends: SequenceBend[]; radius: number; open: boolean }) {
  const [showGrid, setShowGrid] = useScopedState('isoGrid', true)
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
    { x: width - margin - 30, y: margin + 20 },
  ].map((spot) => nearestNode(origin, cell, spot, bounds))
  const clearance = (spot: { x: number; y: number }) => Math.min(...screen.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y)))
  const crossAt = spots.reduce((best, spot) => (clearance(spot) > clearance(best) ? spot : best))

  return (
    <SketchFrame bleed>
      <button
        type="button"
        aria-pressed={showGrid}
        aria-label={showGrid ? 'Raster ausblenden' : 'Raster einblenden'}
        title={showGrid ? 'Raster ausblenden' : 'Raster einblenden'}
        onClick={() => setShowGrid(!showGrid)}
        className={`absolute top-2 right-2 inline-flex size-12 items-center justify-center rounded-xl border-2 ${
          showGrid ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'
        }`}
      >
        <IsoGridIcon className="size-6" />
      </button>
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
        <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={10} strokeLinejoin="round" />
        <path d={d} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray={CENTER_LINE_DASH} />
        {open && <path d={wavePath(end.x, end.y, (end.x - before.x) / len, (end.y - before.y) / len)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
        {screenCorners.slice(1, -1).map((point, index) => (
          <g key={index}>
            <circle cx={point.x} cy={point.y} r={8} fill="var(--color-accent, currentColor)" />
            <text x={point.x} y={point.y + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill="var(--color-accent-ink, white)">
              {index + 1}
            </text>
          </g>
        ))}
        {screenCorners.slice(0, -1).map((point, index) => {
          if (open && index === screenCorners.length - 2) return null
          const next = screenCorners[index + 1]!
          return (
            <text key={`l${index}`} x={(point.x + next.x) / 2 + 10} y={(point.y + next.y) / 2 - 6} fontSize={11} fill="currentColor">
              L{index + 1}
            </text>
          )
        })}
      </svg>
    </SketchFrame>
  )
}

/** Anleitung zum Drehen vor einem Bogen; vom noch geraden Rohrende aus gesehen, weil das Rohr im festen Bieger gedreht wird */
export function turnInstruction(turn: BendTurn): string {
  switch (turn) {
    case 'same':
      return 'Rohr vorher nicht drehen, der Bogen geht in dieselbe Richtung.'
    case 'opposite':
      return 'Rohr vorher um 180° um die eigene Achse drehen, der Bogen geht zurück.'
    case 'right':
      return 'Rohr vorher um 90° um die eigene Achse drehen, vom noch geraden Rohrende aus gesehen im Uhrzeigersinn. Mit der Skizze vergleichen.'
    case 'left':
      return 'Rohr vorher um 90° um die eigene Achse drehen, vom noch geraden Rohrende aus gesehen gegen den Uhrzeigersinn. Mit der Skizze vergleichen.'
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
}: {
  firstLeg: number
  bends: SequenceBend[]
  radius: number
  /** Letzter Schenkel unbekannt: Rohr läuft weiter (Bruchwelle) */
  open: boolean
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
        </g>
      ))}
      {screen.slice(0, -1).map((point, index) => {
        if (open && index === screen.length - 2) return null
        const next = screen[index + 1]!
        const len = Math.hypot(next.x - point.x, next.y - point.y) || 1
        // Beschriftung links neben dem Schenkel (in Laufrichtung)
        const nx = (next.y - point.y) / len
        const ny = -(next.x - point.x) / len
        return (
          <text key={`l${index}`} x={(point.x + next.x) / 2 + nx * 14} y={(point.y + next.y) / 2 + ny * 14 + 4} fontSize={11} textAnchor="middle" fill="currentColor">
            L{index + 1}
          </text>
        )
      })}
    </svg>
    </SketchFrame>
  )
}

/** Gerades Rohr mit allen Anzeichnungen, nummeriert wie die Bögen */
function SequenceMarkSketch({ steps, total }: { steps: SequenceStep[]; total?: number }) {
  const length = total ?? steps.at(-1)!.mark * 1.25
  const x0 = 16
  const x1 = 300
  const pos = (value: number) => x0 + (Math.max(0, value) / length) * (x1 - x0)
  return (
    <SketchFrame>
    <svg viewBox="0 0 320 90" role="img" aria-label="Skizze: Anzeichnungen auf dem geraden Rohr" className="mx-auto w-full max-w-md">
      <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeOpacity={0.25} strokeWidth={12} />
      <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeWidth={1} strokeDasharray={CENTER_LINE_DASH} />
      {total === undefined && <path d={wavePath(x1, 50, 1, 0)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
      {/* Längsstrich */}
      <line x1={x0} y1={45} x2={x1} y2={45} stroke="currentColor" strokeWidth={1} />
      <text x={x0} y={78} fontSize={10} fill="currentColor">
        Längsstrich (Hilfe beim Drehen)
      </text>
      {steps.map((step) => (
        <g key={step.number}>
          <line x1={pos(step.mark)} y1={38} x2={pos(step.mark)} y2={62} stroke="var(--color-accent, currentColor)" strokeWidth={3} />
          <circle cx={pos(step.mark)} cy={24} r={8} fill="var(--color-accent, currentColor)" />
          <text x={pos(step.mark)} y={28} fontSize={10} fontWeight="bold" textAnchor="middle" fill="var(--color-accent-ink, white)">
            {step.number}
          </text>
        </g>
      ))}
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
  const lastLeg = bends.at(-1)!.leg
  const pristine = state.first === '' && state.offset === '' && state.bends.every((item) => item.leg === '')

  const choosePreset = (preset: SequencePreset) => setState(presetState(preset, angles))
  const legLabel = (index: number) => {
    const last = index === state.bends.length - 1
    if (state.preset === 'u' && index === 0) return `Breite L${index + 2}, Mitte bis Mitte`
    return last ? `Schenkel L${index + 2}, Schnittpunkt ${index + 1} bis Rohrende` : `Schenkel L${index + 2}, Schnittpunkt ${index + 1} bis ${index + 2}`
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
          label="Schenkel L1, Rohrende bis Schnittpunkt 1"
          sketch="seqFirst"
          value={state.first}
          unit={state.firstUnit}
          onChange={(first) => update({ first })}
          onUnit={(firstUnit) => update({ firstUnit })}
        />
        {state.preset === 'offset' && (
          <Field
            id={`${id}-offset`}
            label="Versatz, Mitte bis Mitte quer zur Rohrrichtung"
            sketch="offset"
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
              <SelectionBar
                bar={{
                  key: `turn${index}`,
                  name: 'Richtung gegenüber Bogen ' + index,
                  options: [
                    { key: 'same', label: 'Gleiche Richtung', note: 'wie U-Bogen' },
                    { key: 'opposite', label: 'Gegenrichtung', note: 'wie Etagenbogen' },
                    { key: 'right', label: '90° rechts herum', note: 'räumlich' },
                    { key: 'left', label: '90° links herum', note: 'räumlich' },
                  ],
                }}
                selected={item.turn}
                onSelect={(turn) => updateBend(index, { turn: turn as BendTurn })}
                wrap
              />
            )}
            {state.preset === 'offset' && index === 0 ? (
              <p className="mt-3 text-base">
                Mittelschenkel L2 aus dem Versatz:{' '}
                <span className="font-bold">{bends[0]!.leg !== undefined ? mm(bends[0]!.leg) : 'Versatz eingeben'}</span>
                <span className="block text-sm text-muted">Versatz geteilt durch sin {bends[0]!.angle}° (eigene Rechnung)</span>
              </p>
            ) : (
              <Field
                id={`${id}-leg${index}`}
                label={legLabel(index)}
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
            Bogen hinzufügen
          </button>
        )}
      </section>

      {firstLeg !== undefined && Number.isFinite(firstLeg) && (
        <>
          <h3 className="mt-6 text-lg font-bold">Fertiges Teil</h3>
          {isPlanar(bends) ? (
            <SequenceShapeSketch firstLeg={firstLeg} bends={bends} radius={row.radius ?? row.innerRadius ?? 30} open={lastLeg === undefined} />
          ) : (
            <SequenceSpaceSketch firstLeg={firstLeg} bends={bends} radius={row.radius ?? row.innerRadius ?? 30} open={lastLeg === undefined} />
          )}
        </>
      )}

      {result && (
        <article className="mt-6 rounded-2xl border-2 border-accent bg-surface p-4" aria-label="Ergebnis Biegefolge">
          {result.total !== undefined && (
            <>
              <p className="text-sm font-semibold text-muted">Zuschnitt (gerades Rohr)</p>
              <p className="text-3xl font-bold">{mm(result.total)}</p>
            </>
          )}
          {result.problems.map((problem) => (
            <p key={problem} role="note" className={warning}>
              {problem}
            </p>
          ))}
          {result.steps.length > 0 && (
            <>
              <h4 className="mt-4 font-bold">So wird angezeichnet</h4>
              <SequenceMarkSketch steps={result.steps} total={result.total} />
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-base">
                <li>Vor dem ersten Bogen einen geraden Längsstrich auf das Rohr ziehen. Alle Maße ab demselben Rohrende messen.</li>
                {result.steps.map((step) => (
                  <li key={step.number}>
                    <span className="font-bold">
                      Bogen {step.number}: Anzeichnung bei {mm(step.mark)}
                    </span>
                    , an {markLabel} legen, {step.angle}° biegen.
                    {step.number > 1 && ` ${turnInstruction(step.turn)}`}
                    <span className="block text-sm text-muted">
                      Schnittpunkt {step.number} bei {mm(step.intersection)} minus Rückmaß {mm(step.setback)}
                      {step.straightBefore !== undefined && `, gerades Rohr davor etwa ${mm(Math.max(0, step.straightBefore))}`}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-muted">
                Rechnung wie die Gesamtlänge der Quelle (L = L1 + L2 − LM), Bogen für Bogen fortgesetzt. Das gerade Rohr
                zwischen den Bögen ist aus dem Biegeradius gerechnet (eigene Rechnung). Ob die Biegeform dort Platz hat, vor
                dem Biegen am Gerät prüfen.
              </p>
            </>
          )}
        </article>
      )}
    </>
  )
}
