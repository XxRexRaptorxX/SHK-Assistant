import { useId, type ReactNode } from 'react'
import { useScopedState } from '../../lib/sessionState'
import { RichText } from '../../components/RichText'
import { fieldBase } from '../../components/surfaces'
import { math } from '../../lib/math'
import { parseDecimal } from '../../lib/number'
import { formatAnyUnit } from '../units/labels'
import {
  forcesFor,
  hasTippingForces,
  isStable,
  LOAD_RULE_LEVELS,
  loadRefText,
  measuresByGroup,
  sortLoadRules,
  tippingLimit,
  type LoadDirection,
  type LoadMeasure,
  type LoadRule,
  type LoadSecuringTool,
  type LoadSpec,
} from './loadSecuringTool'

const LEVEL_STYLES: Record<LoadRule['level'], string> = {
  forbidden: 'bg-warn text-warn-ink border-2 border-warn-ink',
  required: 'bg-accent text-accent-ink',
  note: 'border-2 border-line bg-surface text-ink',
}

const DIRECTION_LABELS: Record<LoadDirection, string> = {
  forward: 'Nach vorne (Bremsen)',
  backward: 'Nach hinten (Anfahren)',
  side: 'Zur Seite (Kurve)',
}

const formatNumber = (value: number, digits = 2) =>
  value.toLocaleString('de-DE', { maximumFractionDigits: digits })

// Umschaltbare Einheiten (mathjs-Namen); die Rechnung läuft immer in kg, daN und m.
export const WEIGHT_UNITS = ['kg', 't'] as const
export const FORCE_UNITS = ['daN', 'kN', 'N'] as const
export const LENGTH_UNITS = ['m', 'cm'] as const
export type WeightUnit = (typeof WEIGHT_UNITS)[number]
export type ForceUnit = (typeof FORCE_UNITS)[number]
export type LengthUnit = (typeof LENGTH_UNITS)[number]

/** Nachkommastellen der Kraft je Einheit */
const FORCE_DIGITS: Record<ForceUnit, number> = { daN: 0, kN: 2, N: 0 }

const convert = (value: number, from: string, to: string): number => math.unit(value, from).toNumber(to)

/** Einheiten-Auswahl als Auswahlliste, wie im Formelrechner */
function UnitSelect<T extends string>({
  label,
  units,
  selected,
  onSelect,
}: {
  label: string
  units: readonly T[]
  selected: T
  onSelect: (unit: T) => void
}) {
  return (
    <select
      aria-label={label}
      value={selected}
      onChange={(event) => onSelect(event.target.value as T)}
      className={`${fieldBase} min-w-24 shrink-0`}
    >
      {units.map((unit) => (
        <option key={unit} value={unit}>
          {formatAnyUnit(unit)}
        </option>
      ))}
    </select>
  )
}

function RuleList({ tool, rules }: { tool: LoadSecuringTool; rules: readonly LoadRule[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {sortLoadRules(rules).map((rule) => (
        <li key={`${rule.level}-${rule.text}`} className="rounded-xl border-2 border-line bg-surface p-3">
          <span className={`rounded-md px-2 py-0.5 text-sm font-bold ${LEVEL_STYLES[rule.level]}`}>
            {LOAD_RULE_LEVELS[rule.level].label}
          </span>
          <div className="mt-1 text-base">
            <RichText text={rule.text} />
          </div>
          <p className="mt-1 text-sm text-muted">Quelle: {loadRefText(tool, rule.ref)}</p>
        </li>
      ))}
    </ul>
  )
}

function SpecList({ tool, specs }: { tool: LoadSecuringTool; specs: readonly LoadSpec[] }) {
  return (
    <dl className="mt-1 divide-y-2 divide-line">
      {specs.map((spec) => (
        <div key={spec.label} className="py-2">
          <dt className="text-base">{spec.label}</dt>
          <dd className="text-lg font-bold">{spec.value}</dd>
          {spec.note && <dd className="text-sm">{spec.note}</dd>}
          <dd className="text-sm text-muted">Quelle: {loadRefText(tool, spec.ref)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Die Kennung „TODO: Inhalt fehlt“ bleibt im Inhalt (Build-Prüfung), angezeigt wird nur der Text dahinter */
export const todoDisplayText = (todo: string): string => todo.replace(/^TODO: Inhalt fehlt\s*(?:[.–-]\s*)?/, '')

function TodoNote({ todo }: { todo: string }) {
  const text = todoDisplayText(todo)
  if (!text) return null
  return <p className="mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink">{text}</p>
}

/** Eine Maßnahme, aufklappbar: Kennwerte und Vorgaben */
function MeasureCard({ tool, measure }: { tool: LoadSecuringTool; measure: LoadMeasure }) {
  return (
    <details className="rounded-2xl border-2 border-line bg-surface px-4">
      <summary className="min-h-14 cursor-pointer py-3">
        <span className="text-lg font-bold">{measure.label}</span>
        {measure.todo && (
          <span className="ml-2 rounded-md border-2 border-warn-ink bg-warn px-2 text-sm font-bold text-warn-ink">unvollständig</span>
        )}
        <span className="block text-base text-muted">{measure.summary}</span>
      </summary>
      <div className="pb-4">
        {measure.todo && <TodoNote todo={measure.todo} />}
        {measure.specs.length > 0 && (
          <>
            <h4 className="mt-3 font-bold">Kennwerte</h4>
            <SpecList tool={tool} specs={measure.specs} />
          </>
        )}
        {measure.rules.length > 0 && (
          <>
            <h4 className="mt-3 font-bold">Vorgaben</h4>
            <RuleList tool={tool} rules={measure.rules} />
          </>
        )}
      </div>
    </details>
  )
}

/** Zahlenfeld mit Einheit; leere Eingabe ist erlaubt */
function NumberField({
  id,
  label,
  unit,
  value,
  error,
  onChange,
}: {
  id: string
  label: string
  /** Einheit als Text oder Umschalter */
  unit: ReactNode
  value: string
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-invalid={error !== undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldBase} w-36 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
        />
        {typeof unit === 'string' ? <span className="text-lg">{unit}</span> : unit}
      </div>
      {error && <p className="mt-1 text-base font-semibold">{error}</p>}
    </div>
  )
}

/** Positive Zahl oder undefined; error, wenn etwas eingegeben, aber nicht gültig ist */
function readPositive(raw: string): { value?: number; error?: string } {
  if (raw.trim() === '') return {}
  const parsed = parseDecimal(raw)
  if (parsed === undefined || parsed <= 0) return { error: 'Zahl größer 0 eingeben' }
  return { value: parsed }
}

function ForcesSection({
  tool,
  initialWeight,
  initialVehicle,
  initialTipping,
  initialWeightUnit,
  initialForceUnit,
}: {
  tool: LoadSecuringTool
  initialWeight: string
  initialVehicle: string
  initialTipping: boolean
  initialWeightUnit: WeightUnit
  initialForceUnit: ForceUnit
}) {
  const idPrefix = useId()
  const [weight, setWeight] = useScopedState('forces.weight', initialWeight)
  const [weightUnit, setWeightUnit] = useScopedState<WeightUnit>('forces.weightUnit', initialWeightUnit)
  const [forceUnit, setForceUnit] = useScopedState<ForceUnit>('forces.forceUnit', initialForceUnit)
  const [vehicleKey, setVehicleKey] = useScopedState('forces.vehicle', initialVehicle)
  const [tipping, setTipping] = useScopedState('forces.tipping', initialTipping)
  const vehicleClass = tool.vehicleClasses.find((candidate) => candidate.key === vehicleKey)
  const parsedWeight = readPositive(weight)
  const weightKg = parsedWeight.value !== undefined ? convert(parsedWeight.value, weightUnit, 'kg') : undefined
  const showTipping = vehicleClass ? hasTippingForces(vehicleClass) : false
  const forces = vehicleClass && weightKg !== undefined ? forcesFor(vehicleClass, weightKg, showTipping && tipping) : []
  // Kraft für die Anzeige: ungerundeter Wert (Beiwert × kg = daN) in die gewählte Einheit
  const shownForce = (factor: number) =>
    formatNumber(convert(factor * weightKg!, 'daN', forceUnit), FORCE_DIGITS[forceUnit])

  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">Welche Kräfte muss die Sicherung halten?</h2>
      <div className="mt-3">
        <NumberField
          id={`${idPrefix}-weight`}
          label="Gewicht der Ladung"
          unit={<UnitSelect label="Einheit des Gewichts" units={WEIGHT_UNITS} selected={weightUnit} onSelect={setWeightUnit} />}
          value={weight}
          error={parsedWeight.error}
          onChange={setWeight}
        />
      </div>
      <p className="mt-4 font-semibold">Zulässige Gesamtmasse des Fahrzeugs</p>
      <div role="group" aria-label="Zulässige Gesamtmasse des Fahrzeugs" className="mt-2 grid gap-2 sm:grid-cols-3">
        {tool.vehicleClasses.map((candidate) => {
          const active = candidate.key === vehicleKey
          return (
            <button
              key={candidate.key}
              type="button"
              aria-pressed={active}
              onClick={() => setVehicleKey(candidate.key)}
              className={`min-h-14 rounded-xl border-2 px-3 py-2 text-left ${
                active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink'
              }`}
            >
              <span className="block font-semibold">
                <span aria-hidden="true">{active ? '✓ ' : ''}</span>
                {candidate.label}
              </span>
              {candidate.note && <span className={`block text-sm ${active ? '' : 'text-muted'}`}>{candidate.note}</span>}
            </button>
          )
        })}
      </div>
      {showTipping && (
        <label className="mt-3 flex min-h-12 items-center gap-3 text-base">
          <input type="checkbox" checked={tipping} onChange={(event) => setTipping(event.target.checked)} className="size-6" />
          Ladung ist kippgefährdet
        </label>
      )}

      <div aria-live="polite">
        {forces.length > 0 && vehicleClass ? (
          <div className="mt-4 rounded-2xl border-2 border-accent bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Kraft in</span>
              <UnitSelect label="Einheit der Kraft" units={FORCE_UNITS} selected={forceUnit} onSelect={setForceUnit} />
            </div>
            <dl className="mt-2 divide-y-2 divide-line">
              {forces.map((entry) => (
                <div key={entry.direction} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-base">
                    {DIRECTION_LABELS[entry.direction]}
                    <span className="block text-sm text-muted">{formatNumber(entry.factor)} × Gewicht</span>
                  </dt>
                  <dd className="text-2xl font-bold whitespace-nowrap">
                    {shownForce(entry.factor)} {forceUnit}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-sm text-muted">Quelle: {loadRefText(tool, vehicleClass.ref)}</p>
          </div>
        ) : (
          <p className="mt-4 text-base text-muted">Gewicht eingeben und Fahrzeug wählen.</p>
        )}
      </div>
      <p className="mt-3 text-sm">{tool.forcesText}</p>
      <p className="text-sm text-muted">Quelle: {loadRefText(tool, tool.forcesRef)}</p>
    </section>
  )
}

function TippingSection({
  tool,
  initialHeight,
  initialDistance,
  initialHeightUnit,
  initialDistanceUnit,
}: {
  tool: LoadSecuringTool
  initialHeight: string
  initialDistance: string
  initialHeightUnit: LengthUnit
  initialDistanceUnit: LengthUnit
}) {
  const idPrefix = useId()
  const [height, setHeight] = useScopedState('tipping.height', initialHeight)
  const [distance, setDistance] = useScopedState('tipping.distance', initialDistance)
  const [heightUnit, setHeightUnit] = useScopedState<LengthUnit>('tipping.heightUnit', initialHeightUnit)
  const [distanceUnit, setDistanceUnit] = useScopedState<LengthUnit>('tipping.distanceUnit', initialDistanceUnit)
  const parsedHeight = readPositive(height)
  const parsedDistance = readPositive(distance)
  const ready = parsedHeight.value !== undefined && parsedDistance.value !== undefined
  // Gerechnet wird in m; der Grenzwert steht in der Einheit des Abstands, damit beide Seiten vergleichbar sind
  const heightM = ready ? convert(parsedHeight.value!, heightUnit, 'm') : 0
  const distanceM = ready ? convert(parsedDistance.value!, distanceUnit, 'm') : 0
  const stable = ready ? isStable(tool.tipping, heightM, distanceM) : undefined
  const limit = ready ? convert(tippingLimit(tool.tipping, heightM), 'm', distanceUnit) : 0

  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">Kann die Ladung kippen?</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <NumberField
          id={`${idPrefix}-height`}
          label="Schwerpunkthöhe über der Ladefläche"
          unit={
            <UnitSelect label="Einheit der Schwerpunkthöhe" units={LENGTH_UNITS} selected={heightUnit} onSelect={setHeightUnit} />
          }
          value={height}
          error={parsedHeight.error}
          onChange={setHeight}
        />
        <NumberField
          id={`${idPrefix}-distance`}
          label="Abstand Schwerpunkt – Kippkante"
          unit={
            <UnitSelect label="Einheit des Abstands" units={LENGTH_UNITS} selected={distanceUnit} onSelect={setDistanceUnit} />
          }
          value={distance}
          error={parsedDistance.error}
          onChange={setDistance}
        />
      </div>
      <p className="mt-2 text-sm">{tool.tipping.text}</p>
      <div aria-live="polite">
        {stable !== undefined && (
          <div className={`mt-4 rounded-2xl border-2 p-4 ${stable ? 'border-accent bg-surface' : 'border-warn-ink bg-warn text-warn-ink'}`}>
            <p className="text-2xl font-bold">
              <span aria-hidden="true">{stable ? '✓ ' : '⚠ '}</span>
              {stable ? 'Standsicher' : 'Kippgefährdet'}
            </p>
            <p className="mt-1 text-base">
              {formatNumber(parsedDistance.value!)} {distanceUnit} {stable ? 'ist größer als' : 'ist nicht größer als'}{' '}
              {formatNumber(tool.tipping.factor)} × {formatNumber(parsedHeight.value!)} {heightUnit} ={' '}
              {formatNumber(limit)} {distanceUnit}.{' '}
              {stable ? 'Sicherung gegen Rutschen genügt.' : 'Zusätzlich gegen Kippen sichern.'}
            </p>
          </div>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">Quelle: {loadRefText(tool, tool.tipping.ref)}</p>
    </section>
  )
}

/** Ladungssicherung: Ladegut wählen, Vorgaben und Umsetzung, Kräfte und Kippprüfung */
export function LoadSecuringLookup({
  tool,
  initialCargo = '',
  initialWeight = '',
  initialVehicle = '',
  initialTipping = false,
  initialHeight = '',
  initialDistance = '',
  initialWeightUnit = 'kg',
  initialForceUnit = 'daN',
  initialHeightUnit = 'm',
  initialDistanceUnit = 'm',
}: {
  tool: LoadSecuringTool
  /** Vorauswahlen (Tests) */
  initialCargo?: string
  initialWeight?: string
  initialVehicle?: string
  initialTipping?: boolean
  initialHeight?: string
  initialDistance?: string
  initialWeightUnit?: WeightUnit
  initialForceUnit?: ForceUnit
  initialHeightUnit?: LengthUnit
  initialDistanceUnit?: LengthUnit
}) {
  const [cargoKey, setCargoKey] = useScopedState('cargo', initialCargo)
  const cargo = tool.cargos.find((candidate) => candidate.key === cargoKey)
  const groups = cargo ? measuresByGroup(tool, cargo) : []

  return (
    <section>
      <h2 className="mt-6 text-xl font-bold">Was wird geladen?</h2>
      <div role="group" aria-label="Ladegut" className="mt-2 grid gap-2 sm:grid-cols-2">
        {tool.cargos.map((candidate) => {
          const active = candidate.key === cargoKey
          return (
            <button
              key={candidate.key}
              type="button"
              aria-pressed={active}
              onClick={() => setCargoKey(candidate.key)}
              className={`min-h-14 rounded-xl border-2 px-3 py-2 text-left ${
                active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink'
              }`}
            >
              <span className="block font-semibold">
                {/* Häkchen, damit der Zustand nicht nur an der Farbe hängt */}
                <span aria-hidden="true">{active ? '✓ ' : ''}</span>
                {candidate.label}
              </span>
              {candidate.note && <span className={`block text-sm ${active ? '' : 'text-muted'}`}>{candidate.note}</span>}
            </button>
          )
        })}
      </div>

      <div aria-live="polite">
        {!cargo ? (
          <p className="mt-6 text-base text-muted">Ladegut wählen.</p>
        ) : (
          <>
            <h2 className="mt-8 text-xl font-bold">{cargo.label}</h2>
            {cargo.todo && <TodoNote todo={cargo.todo} />}
            {cargo.steps.length > 0 && (
              <section className="mt-4">
                <h3 className="text-lg font-bold">So sicherst du es</h3>
                <ol className="mt-2 space-y-2">
                  {cargo.steps.map((step, index) => (
                    <li key={step.text} className="flex gap-3 rounded-xl border-2 border-line bg-surface p-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-accent-ink">
                        {index + 1}
                      </span>
                      <span>
                        <span className="block text-base">{step.text}</span>
                        <span className="block text-sm text-muted">Quelle: {loadRefText(tool, step.ref)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {cargo.rules.length > 0 && (
              <section className="mt-6">
                <h3 className="text-lg font-bold">Vorgaben für dieses Ladegut</h3>
                <RuleList tool={tool} rules={cargo.rules} />
              </section>
            )}
            {cargo.specs.length > 0 && (
              <section className="mt-6">
                <h3 className="text-lg font-bold">Kennwerte</h3>
                <SpecList tool={tool} specs={cargo.specs} />
              </section>
            )}
            {groups.map(({ group, measures }) => (
              <section key={group.key} className="mt-6">
                <h3 className="text-lg font-bold">{group.label}</h3>
                <div className="mt-2 space-y-3">
                  {measures.map((measure) => (
                    <MeasureCard key={measure.key} tool={tool} measure={measure} />
                  ))}
                </div>
              </section>
            ))}
            <details className="mt-6 rounded-2xl border-2 border-line bg-surface px-4">
              <summary className="min-h-14 cursor-pointer py-3 text-lg font-bold">Gilt für jede Ladung</summary>
              <div className="pb-4">
                <RuleList tool={tool} rules={tool.generalRules} />
              </div>
            </details>
          </>
        )}
      </div>

      <ForcesSection
        tool={tool}
        initialWeight={initialWeight}
        initialVehicle={initialVehicle}
        initialTipping={initialTipping}
        initialWeightUnit={initialWeightUnit}
        initialForceUnit={initialForceUnit}
      />
      <TippingSection
        tool={tool}
        initialHeight={initialHeight}
        initialDistance={initialDistance}
        initialHeightUnit={initialHeightUnit}
        initialDistanceUnit={initialDistanceUnit}
      />

      {tool.checklist.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">Checkliste vor der Fahrt</h2>
          {tool.checklist.map((group) => (
            <div key={group.label} className="mt-3">
              <h3 className="text-lg font-bold">{group.label}</h3>
              <ul className="mt-1 list-disc pl-6 text-base">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="text-sm text-muted">Quelle: {loadRefText(tool, group.ref)}</p>
            </div>
          ))}
        </section>
      )}

      <div className="mt-8 text-base">
        <RichText text={tool.closingNote} />
      </div>
    </section>
  )
}
