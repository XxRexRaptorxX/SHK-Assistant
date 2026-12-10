import { useId } from 'react'
import { secondaryButton } from '../../components/buttons'
import { HeadingWithClear } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { offsetLeg, sequenceAngles, sequenceResult, tangentLength, type BendTurn, type SequenceBend, type SequenceStep } from './pipeBendSequenceCalc'
import { wavePath } from './PipeBendSketch'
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
  value,
  unit,
  onChange,
  onUnit,
}: {
  id: string
  label: string
  value: string
  unit: string
  onChange: (value: string) => void
  onUnit: (unit: string) => void
}) {
  const invalid = value.trim() !== '' && parseDecimal(value) === undefined
  return (
    <div className="mt-3 flex flex-col">
      <label htmlFor={id} className="block flex-1 font-semibold">
        {label}
        <span className="sr-only"> in {formatAnyUnit(unit)}</span>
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
      </div>
    </div>
  )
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
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Skizze: fertiges Teil" className="mx-auto mt-3 w-full max-w-sm">
      <path d={path} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={10} strokeLinejoin="round" />
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="6 3" />
      {open && <path d={wavePath(end.x, end.y, endDir.x, endDir.y)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
      {/* Schnittpunkte und Schenkel */}
      {screen.slice(1, -1).map((point, index) => (
        <g key={`p${index}`}>
          <polyline
            points={`${screen[index]!.x},${screen[index]!.y} ${point.x},${point.y} ${screen[index + 2]!.x},${screen[index + 2]!.y}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={0.75}
            strokeDasharray="2 2"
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
  )
}

/** Gerades Rohr mit allen Anzeichnungen, nummeriert wie die Bögen */
function SequenceMarkSketch({ steps, total }: { steps: SequenceStep[]; total?: number }) {
  const length = total ?? steps.at(-1)!.mark * 1.25
  const x0 = 16
  const x1 = 300
  const pos = (value: number) => x0 + (Math.max(0, value) / length) * (x1 - x0)
  return (
    <svg viewBox="0 0 320 90" role="img" aria-label="Skizze: Anzeichnungen auf dem geraden Rohr" className="mx-auto mt-3 w-full max-w-md">
      <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeOpacity={0.25} strokeWidth={12} />
      <line x1={x0} y1={50} x2={x1} y2={50} stroke="currentColor" strokeWidth={1} strokeDasharray="6 3" />
      {total === undefined && <path d={wavePath(x1, 50, 1, 0)} fill="none" stroke="currentColor" strokeWidth={1.5} />}
      {/* Längsstrich */}
      <line x1={x0} y1={45} x2={x1} y2={45} stroke="currentColor" strokeWidth={1} />
      <text x={x0} y={78} fontSize={10} fill="currentColor">
        Längsstrich oben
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
    return last ? `Schenkel L${index + 2}, Schnittpunkt ${index + 1} bis Rohrende (optional)` : `Schenkel L${index + 2}, Schnittpunkt ${index + 1} bis ${index + 2}`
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
          value={state.first}
          unit={state.firstUnit}
          onChange={(first) => update({ first })}
          onUnit={(firstUnit) => update({ firstUnit })}
        />
        {state.preset === 'offset' && (
          <Field
            id={`${id}-offset`}
            label="Versatz, Mitte bis Mitte quer zur Rohrrichtung"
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
                  ],
                }}
                selected={item.turn}
                onSelect={(turn) => updateBend(index, { turn: turn as BendTurn })}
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
          <SequenceShapeSketch firstLeg={firstLeg} bends={bends} radius={row.radius ?? row.innerRadius ?? 30} open={lastLeg === undefined} />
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
                    {step.number > 1 &&
                      (step.turn === 'same'
                        ? ' Rohr vorher nicht drehen, der Längsstrich bleibt oben, der Bogen geht in dieselbe Richtung.'
                        : ' Rohr vorher um 180° um die eigene Achse drehen, der Längsstrich liegt dann unten, der Bogen geht zurück.')}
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
