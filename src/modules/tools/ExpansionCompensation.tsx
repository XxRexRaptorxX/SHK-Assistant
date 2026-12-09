import { useId, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { DraftBadge } from '../../components/DraftBadge'
import { fieldBase, prefillText } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { content } from '../../content'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { FigureView } from '../figures/FigureView'
import { UnitSelect } from '../formulas/Calculator'
import { formulaPath } from '../formulas/formulas'
import { renderSymbol } from '../formulas/SymbolText'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { MaterialPicker } from '../materials/MaterialPicker'
import { presetInput, presetsFor, type MaterialPreset } from '../materials/materials'
import { SelectionBar } from './ChoiceLookup'
import {
  ALPHA_UNIT,
  DIAMETER_UNIT,
  LENGTH_UNIT,
  clampSpacingFor,
  compensatorCount,
  compensatorFor,
  expansionResult,
  fixpointForce,
  pressureForce,
  legCapacity,
  maxSectionLength,
  resolveExpansionFormulas,
  sectionPlan,
  slidingClampCount,
  type ExpansionFormulas,
} from './expansion'
import {
  expansionRefText,
  type ExpansionClampTable,
  type ExpansionConstant,
  type ExpansionRef,
  type ExpansionSystem,
  type ExpansionTool,
} from './expansionTool'

const TEMPERATURE_UNIT = 'degC'
const resultCard = 'rounded-2xl border-2 border-accent bg-surface p-5'
const infoCard = 'rounded-2xl border-2 border-line bg-surface p-5'
const statGrid = 'mt-3 grid grid-cols-2 gap-3'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

export type ExpansionTask = 'size' | 'split' | 'clamps' | 'fixpoints'
const TASKS: { key: ExpansionTask; label: string; note: string }[] = [
  { key: 'size', label: 'Ausgleich bemessen', note: 'Schenkel, Kompensator' },
  { key: 'split', label: 'Leitung aufteilen', note: 'Anzahl und Abstände' },
  { key: 'clamps', label: 'Gleitschellen', note: 'Abstand und Anzahl' },
  { key: 'fixpoints', label: 'Festpunkte', note: 'Kräfte am Kompensator' },
]

export type SplitMethod = 'compensator' | 'uBend' | 'bendingLeg'
const SPLIT_METHODS: { key: SplitMethod; label: string; note: string; figure: keyof ExpansionTool['figures'] }[] = [
  { key: 'compensator', label: 'Kompensator', note: 'axial, gerade Strecke', figure: 'methodCompensator' },
  { key: 'uBend', label: 'U-Bogen', note: 'zwei Schenkel', figure: 'methodUBend' },
  { key: 'bendingLeg', label: 'Biegeschenkel', note: 'an Richtungsänderung', figure: 'methodBendingLeg' },
]

/** Feldtext mit Komma */
const fieldText = (value: number) => String(value).replace('.', ',')

/** Zahl aus einem Feld in der Rechen-Einheit: leer = undefined, error = keine gültige Zahl (bzw. nicht > 0) */
export function readField(
  input: string,
  unit: string,
  target: string,
  { positive = true }: { positive?: boolean } = {},
): { value: number | undefined; error: boolean } {
  if (input.trim() === '') return { value: undefined, error: false }
  const parsed = parseDecimal(input)
  if (parsed === undefined || (positive && parsed <= 0)) return { value: undefined, error: true }
  const value = unit === target || target === '' ? parsed : math.unit(parsed, unit).toNumber(target)
  return { value, error: false }
}

/** Zahlenfeld mit Einheiten-Auswahl wie im Formelrechner */
function NumberField({
  id,
  label,
  hint,
  units,
  unit,
  onUnitChange,
  value,
  onChange,
  error,
  prefilled = false,
  presets,
  onPick,
  children,
}: {
  id: string
  label: string
  hint?: string
  units: string[]
  unit: string
  onUnitChange?: (unit: string) => void
  value: string
  onChange: (value: string) => void
  error: boolean
  /** Wert aus der Quelle vorbelegt und unverändert: in anderer Farbe, damit eigene Eingaben auffallen */
  prefilled?: boolean
  /** Bekannte Werte wie im Formelrechner (Pfeil rechts im Feld) */
  presets?: readonly MaterialPreset[]
  onPick?: (preset: MaterialPreset) => void
  children?: ReactNode
}) {
  const withPresets = presets !== undefined && presets.length > 0 && onPick !== undefined
  const input = (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={value}
      aria-invalid={error}
      onChange={(event) => onChange(event.target.value)}
      className={`${fieldBase} w-full min-w-0 ${withPresets ? 'pr-12' : ''} ${prefillText(prefilled)} ${
        error ? 'border-warn-ink outline-2 outline-warn' : ''
      }`}
    />
  )
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
        {unit !== '' && <span className="sr-only"> in {formatAnyUnit(unit)}</span>}
      </label>
      {hint && <p className="text-base text-muted">{hint}</p>}
      <div className="mt-1 flex items-center gap-2">
        {withPresets ? (
          <MaterialPicker label={label} presets={presets} onPick={onPick}>
            {input}
          </MaterialPicker>
        ) : (
          input
        )}
        {/* Ohne Einheit kein leerer Platzhalter, damit zwei Felder nebeneinander Platz haben */}
        {!(units.length === 1 && units[0] === '') && (
          <UnitSelect
            id={`${id}-unit`}
            label={`Einheit für ${label}`}
            units={units}
            value={unit}
            onChange={onUnitChange ?? (() => {})}
          />
        )}
      </div>
      {error && <p className="mt-1 text-base font-semibold">Keine gültige Zahl (Beispiel: 12,5)</p>}
      {children}
    </div>
  )
}

/** Feld mit eigener Einheiten-Wahl; mainUnit ist die Rechen-Einheit */
function useUnitField(name: string, mainUnit: string, initial = '') {
  const [text, setText] = useScopedState(`${name}.text`, initial)
  const [unit, setUnit] = useScopedState(`${name}.unit`, mainUnit)
  return {
    text,
    setText,
    unit,
    setUnit,
    read: readField(text, unit, mainUnit),
  }
}

/** Herkunft eines Werkstoffwerts unter dem Feld; abgeleitete Werte als ungeprüft markiert */
function ConstantSource({
  tool,
  constant,
  edited,
  picked,
}: {
  tool: ExpansionTool
  constant: ExpansionConstant | undefined
  edited: boolean
  /** Aus der Werteliste gewählt und unverändert */
  picked?: MaterialPreset
}) {
  if (picked) {
    return (
      <div className="mt-1 text-sm text-muted">
        <p className="flex flex-wrap items-center gap-2">
          {picked.draft && <DraftBadge variant="inline" />}
          Aus der Werteliste: {picked.note ? `${picked.name} (${picked.note})` : picked.name}
        </p>
        <p>Quelle: {picked.source}</p>
      </div>
    )
  }
  if (edited) return <p className="mt-1 text-sm text-muted">Eigener Wert</p>
  if (!constant)
    return <p className="mt-1 text-sm text-muted">Für dieses System nennt die Quelle keinen Wert. Eigenen Wert eintragen.</p>
  return (
    <div className="mt-1 text-sm text-muted">
      {constant.derived && (
        <p className="flex flex-wrap items-center gap-2">
          <DraftBadge variant="inline" /> {constant.derived}
        </p>
      )}
      <p>Quelle: {expansionRefText(tool, constant.ref)}</p>
    </div>
  )
}

const SourceLine = ({ tool, refValue }: { tool: ExpansionTool; refValue: ExpansionRef }) => (
  <p className="text-sm text-muted">Quelle: {expansionRefText(tool, refValue)}</p>
)

const constantText = (constant: ExpansionConstant | undefined) => (constant ? fieldText(constant.value) : '')

/** Ergebnis in mm, ab 1000 mm zusätzlich in m */
function lengthText(millimetres: number): string {
  const mm = `${formatNumber(millimetres, 0)} mm`
  return millimetres >= 1000 ? `${mm} (${formatNumber(millimetres / 1000, 2)} m)` : mm
}

const metres = (value: number) => `${formatNumber(value, 2)} m`

interface Fields {
  alpha: string
  c: string
  u: string
}

const fieldsFor = (system: ExpansionSystem): Fields => ({
  alpha: constantText(system.alpha),
  c: constantText(system.c),
  u: constantText(system.u),
})

const FormulaLink = ({ formula }: { formula: { id: string; title: string } }) => (
  <p className="mt-1 text-sm">
    <Link to={formulaPath(formula.id)} className="text-accent underline">
      Formel {formula.title}
    </Link>
  </p>
)

/** Kennzahl im Ergebnis: Bezeichnung klein, Wert groß, darunter optional ein Zusatz */
function Stat({ label, value, detail, wide = false }: { label: ReactNode; value: ReactNode; detail?: ReactNode; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-raised p-3 ${wide ? 'col-span-2' : ''}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl leading-tight font-bold">{value}</p>
      {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
    </div>
  )
}

const CardTitle = ({ children }: { children: ReactNode }) => <h3 className="text-lg font-bold">{children}</h3>

/** Abgesetzter Fuß einer Ergebniskarte: Hinweise, Quelle, Formel-Links */
const CardFooter = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 space-y-1 border-t border-edge pt-3">{children}</div>
)

/** Kacheln „Ausgleich je Abschnitt“ mit Sinnbild der Ausführung */
function MethodTiles({
  tool,
  selected,
  onSelect,
}: {
  tool: ExpansionTool
  selected: SplitMethod
  onSelect: (method: SplitMethod) => void
}) {
  const figureFor = (method: (typeof SPLIT_METHODS)[number]) =>
    content.figures.find((figure) => figure.id === tool.figures[method.figure])
  const anyDraft = SPLIT_METHODS.some((method) => figureFor(method)?.status === 'draft')
  return (
    <div className="mt-6">
      <p className="font-semibold">Ausgleich je Abschnitt</p>
      <div role="group" aria-label="Ausgleich je Abschnitt" className="mt-2 grid grid-cols-3 gap-2">
        {SPLIT_METHODS.map((method) => {
          const active = method.key === selected
          const figure = figureFor(method)
          return (
            <button
              key={method.key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(method.key)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border-2 bg-surface p-2 text-center leading-tight ${
                active ? 'border-accent outline-2 outline-accent' : 'border-line'
              }`}
            >
              {figure && (
                <span
                  className="figure-art block w-full"
                  aria-hidden="true"
                  // Eigene, beim Build geprüfte SVG aus content/figures (keine Skripte, keine externen Verweise)
                  dangerouslySetInnerHTML={{ __html: figure.svg }}
                />
              )}
              <span className="text-base font-bold">{method.label}</span>
              <span className="text-xs text-muted">{method.note}</span>
            </button>
          )
        })}
      </div>
      {anyDraft && (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted">
          <DraftBadge variant="inline" /> Skizzen noch nicht fachlich geprüft
        </p>
      )}
    </div>
  )
}

/** Schellenabstand und Gleitschellen als Kennzahlen mit Quelle; ohne Tabelle oder passende Größe ein Hinweis */
function ClampInfo({
  tool,
  table,
  outerDiameter,
  sectionLength,
  firstClampDistance,
  sections = 1,
}: {
  tool: ExpansionTool
  table: ExpansionClampTable | undefined
  outerDiameter: number | undefined
  /** Länge zwischen zwei Festpunkten in m */
  sectionLength: number | undefined
  /** Mindestabstand der ersten Gleitschelle vom Bogen in mm (Biegeschenkellänge) */
  firstClampDistance?: number
  /** Zahl gleicher Abschnitte; ab zwei zusätzlich die Summe */
  sections?: number
}) {
  if (!table) {
    return (
      <p className="mt-2 text-base text-muted">Für dieses System liegt kein Schellenabstand vor. Angaben des Rohrherstellers verwenden.</p>
    )
  }
  if (outerDiameter === undefined) return <p className="mt-2 text-base text-muted">Außendurchmesser eingeben.</p>
  const size = clampSpacingFor(table, outerDiameter)
  if (!size) {
    return (
      <p className="mt-2 text-base">
        Für {formatNumber(outerDiameter, 1)} mm Außendurchmesser nennt die Tabelle „{table.label}“ keinen Abstand (Größen:{' '}
        {table.sizes.map((candidate) => formatNumber(candidate.outerDiameter, 1)).join(', ')} mm).
      </p>
    )
  }
  const count = sectionLength !== undefined ? slidingClampCount(sectionLength, size.spacing) : undefined
  return (
    <>
      <div className={statGrid}>
        <Stat label={<>Größter Schellenabstand {renderSymbol('l_S')}</>} value={metres(size.spacing)} detail={size.note ?? 'waagerecht'} />
        <Stat
          label="Gleitschellen zwischen den Festpunkten"
          value={count ?? '–'}
          detail={count === undefined ? 'Länge eingeben' : 'ohne die Festpunkte'}
        />
        {count !== undefined && sections > 1 && (
          <Stat label="Gleitschellen insgesamt" value={sections * count} detail={`auf ${sections} Abschnitten`} wide />
        )}
        {firstClampDistance !== undefined && (
          <Stat
            label="Erste Gleitschelle am Biegeschenkel"
            value={`ab ${lengthText(firstClampDistance)}`}
            detail="Abstand vom Bogen, nicht näher setzen"
            wide
          />
        )}
      </div>
      <CardFooter>
        {table.note && <p className="text-sm text-muted">{table.note}</p>}
        <SourceLine tool={tool} refValue={size.ref ?? table.ref} />
      </CardFooter>
    </>
  )
}

/** Dehnungsausgleich auslegen: Ausgleich bemessen, Leitung aufteilen, Gleitschellen */
export function ExpansionCompensation({
  tool,
  formulas = content.formulas,
  initialSystem,
  initialTask = 'size',
  initialMethod = 'compensator',
  initial = {},
}: {
  tool: ExpansionTool
  formulas?: typeof content.formulas
  /** key eines Systems; sonst defaultSystem */
  initialSystem?: string
  initialTask?: ExpansionTask
  initialMethod?: SplitMethod
  /** Vorbelegung für Tests */
  initial?: {
    length?: string
    minTemperature?: string
    maxTemperature?: string
    outerDiameter?: string
    space?: string
    absorption?: string
    pressure?: string
    area?: string
    spring?: string
    friction?: string
  }
}) {
  const idPrefix = useId()
  const resolved = useMemo(() => resolveExpansionFormulas(tool, formulas), [tool, formulas])
  const startSystem = tool.systems.find((system) => system.key === (initialSystem ?? tool.defaultSystem)) ?? tool.systems[0]!
  const [systemKey, setSystemKey] = useScopedState('system', startSystem.key)
  const system = tool.systems.find((candidate) => candidate.key === systemKey) ?? startSystem
  const [task, setTask] = useScopedState<ExpansionTask>('task', initialTask)
  const [method, setMethod] = useScopedState<SplitMethod>('method', initialMethod)
  const [fields, setFields] = useScopedState<Fields>('fields', () => fieldsFor(startSystem))
  const [alphaUnit, setAlphaUnit] = useScopedState('alphaUnit', ALPHA_UNIT)
  const length = useUnitField('length', LENGTH_UNIT, initial.length)
  const diameter = useUnitField('diameter', DIAMETER_UNIT, initial.outerDiameter)
  const space = useUnitField('space', 'mm', initial.space)
  const pressure = useUnitField('pressure', 'bar', initial.pressure)
  const spring = useUnitField('spring', 'N', initial.spring)
  const friction = useUnitField('friction', 'N', initial.friction)
  // undefined: Feld folgt dem Balgquerschnitt aus der Tabelle; sonst der eingetippte Text
  const [areaText, setAreaText] = useScopedState<string | undefined>('area', initial.area)
  // undefined: Feld folgt dem Tabellenwert des Kompensators; sonst der eingetippte Text
  const [absorptionText, setAbsorptionText] = useScopedState<string | undefined>('absorption', initial.absorption)
  const [minTemperature, setMinTemperature] = useScopedState('minTemperature', initial.minTemperature ?? '')
  const [maxTemperature, setMaxTemperature] = useScopedState('maxTemperature', initial.maxTemperature ?? '')
  const [temperatureUnit, setTemperatureUnit] = useScopedState('temperatureUnit', TEMPERATURE_UNIT)

  // Aus der Werteliste gewählt: Eintrag mit dem eingetragenen Text und der Einheit, solange unverändert
  const [picked, setPicked] = useScopedState<Partial<Record<keyof Fields, { preset: MaterialPreset; text: string; unit: string }>>>('picked', {})

  const chooseSystem = (key: string) => {
    const next = tool.systems.find((candidate) => candidate.key === key)
    if (!next) return
    setSystemKey(key)
    setFields(fieldsFor(next))
    setAlphaUnit(ALPHA_UNIT)
    setAbsorptionText(undefined)
    setAreaText(undefined)
    setPicked({})
  }

  // Wertelisten wie in den Formeln: über Name bzw. Lexikon-Begriff der Formel-Variablen
  const variableOf = (formula: ExpansionFormulas[keyof ExpansionFormulas], symbol: string) =>
    formula.variables.find((variable) => variable.symbol === symbol)
  const presets = useMemo(
    () => ({
      alpha: presetsFor(variableOf(resolved.lengthChange, 'alpha') ?? { name: '' }),
      c: presetsFor(variableOf(resolved.bendingLeg, 'C') ?? { name: '' }),
      u: presetsFor(variableOf(resolved.uBend, 'U') ?? { name: '' }),
    }),
    [resolved],
  )
  const pick = (field: keyof Fields, preset: MaterialPreset) => {
    const currentUnit = field === 'alpha' ? alphaUnit : ''
    const units = field === 'alpha' ? alternativeUnits(ALPHA_UNIT, ['1/K']) : ['']
    const input = presetInput(preset, currentUnit, units)
    setFields((current) => ({ ...current, [field]: input.text }))
    if (field === 'alpha') setAlphaUnit(input.unit)
    setPicked((current) => ({ ...current, [field]: { preset, text: input.text, unit: input.unit } }))
  }
  const pickedFor = (field: keyof Fields) => {
    const entry = picked[field]
    if (!entry || entry.text !== fields[field]) return undefined
    if (field === 'alpha' && entry.unit !== alphaUnit) return undefined
    return entry.preset
  }

  const alpha = readField(fields.alpha, alphaUnit, ALPHA_UNIT)
  const c = readField(fields.c, '', '')
  const u = readField(fields.u, '', '')
  const low = readField(minTemperature, temperatureUnit, TEMPERATURE_UNIT, {
    positive: false,
  })
  const high = readField(maxTemperature, temperatureUnit, TEMPERATURE_UNIT, {
    positive: false,
  })
  const rawDifference = low.value !== undefined && high.value !== undefined ? Math.abs(high.value - low.value) : undefined
  const temperatureDifference = rawDifference === 0 ? undefined : rawDifference
  const outerDiameter = diameter.read.value

  const edited = (field: keyof Fields) => fields[field] !== constantText(system[field])
  const groups = [...new Set(tool.systems.map((candidate) => candidate.group))]
  const compensatorSet = system.compensators ? tool.compensators.find((set) => set.key === system.compensators) : undefined
  const compensator = compensatorSet && outerDiameter !== undefined ? compensatorFor(compensatorSet, outerDiameter) : undefined
  const clampTable = system.clamps ? tool.clampTables.find((table) => table.key === system.clamps) : undefined
  const outsideRange = system.maxDiameter !== undefined && outerDiameter !== undefined && outerDiameter > system.maxDiameter
  const temperatureUnits = alternativeUnits(TEMPERATURE_UNIT, ['degF', 'K'])

  const lengthLabel =
    task === 'size'
      ? 'Rohrlänge bis zum Ausgleich'
      : task === 'split'
        ? 'Gesamtlänge der geraden Strecke'
        : 'Länge zwischen zwei Festpunkten'
  const lengthHint =
    task === 'size'
      ? 'Länge vom Festpunkt bis zum Biegeschenkel, U-Bogen oder Kompensator'
      : task === 'split'
        ? 'Gerade Leitung, die in Abschnitte mit je einem Ausgleich geteilt werden soll'
        : undefined

  return (
    <div className="mt-6 space-y-6">
      <SelectionBar
        bar={{ key: 'task', name: 'Aufgabe', options: TASKS }}
        selected={task}
        onSelect={(key) => setTask(key as ExpansionTask)}
      />

      <section aria-labelledby={`${idPrefix}-system`}>
        <h2 id={`${idPrefix}-system`} className="text-xl font-bold">
          Rohrsystem
        </h2>
        <label htmlFor={`${idPrefix}-system-select`} className="mt-2 block font-semibold">
          System oder Werkstoff
        </label>
        <select
          id={`${idPrefix}-system-select`}
          value={systemKey}
          onChange={(event) => chooseSystem(event.target.value)}
          className={`${fieldBase} mt-1 w-full`}
        >
          {groups.map((group) => (
            <optgroup key={group} label={group}>
              {tool.systems
                .filter((candidate) => candidate.group === group)
                .map((candidate) => (
                  <option key={candidate.key} value={candidate.key}>
                    {candidate.note ? `${candidate.label} (${candidate.note})` : candidate.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {system.notes.length > 0 && (
          <ul className="mt-2 space-y-1">
            {system.notes.map((note) => (
              <li key={note.text} className="text-base">
                {note.text} <span className="text-sm text-muted">({expansionRefText(tool, note.ref)})</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${idPrefix}-inputs`}>
        <h2 id={`${idPrefix}-inputs`} className="text-xl font-bold">
          Eingaben
        </h2>
        <div className="mt-2 space-y-4">
          {(task === 'size' || task === 'split') && (
            <>
              <NumberField
                id={`${idPrefix}-alpha`}
                label="Längenausdehnungskoeffizient α"
                units={alternativeUnits(ALPHA_UNIT, ['1/K'])}
                unit={alphaUnit}
                onUnitChange={(next) => {
                  // Wert mit umrechnen, damit er zur gewählten Einheit passt
                  const current = readField(fields.alpha, alphaUnit, next)
                  setAlphaUnit(next)
                  if (current.value !== undefined)
                    setFields({
                      ...fields,
                      alpha: fieldText(Number(current.value.toPrecision(6))),
                    })
                }}
                value={fields.alpha}
                onChange={(value) => setFields({ ...fields, alpha: value })}
                error={alpha.error}
                prefilled={(!edited('alpha') && alphaUnit === ALPHA_UNIT && fields.alpha !== '') || pickedFor('alpha') !== undefined}
                presets={presets.alpha}
                onPick={(preset) => pick('alpha', preset)}
              >
                <ConstantSource
                  tool={tool}
                  constant={system.alpha}
                  edited={edited('alpha') && alphaUnit === ALPHA_UNIT}
                  picked={pickedFor('alpha')}
                />
              </NumberField>
              {/* C und U auf einer Höhe nebeneinander; ist nur eine gefragt, nimmt sie die ganze Breite */}
              <div className="grid grid-cols-2 gap-3">
                {(task === 'size' || method === 'bendingLeg') && (
                  <div className={task === 'size' ? '' : 'col-span-2'}>
                    <NumberField
                      id={`${idPrefix}-c`}
                      label="Werkstoffkonstante C"
                      hint="L-, Z- und T-Form"
                      units={['']}
                      unit=""
                      value={fields.c}
                      onChange={(value) => setFields({ ...fields, c: value })}
                      error={c.error}
                      prefilled={(!edited('c') && fields.c !== '') || pickedFor('c') !== undefined}
                      presets={presets.c}
                      onPick={(preset) => pick('c', preset)}
                    >
                      <ConstantSource
                        tool={tool}
                        constant={system.c}
                        edited={edited('c') && fields.c !== ''}
                        picked={pickedFor('c')}
                      />
                    </NumberField>
                  </div>
                )}
                {(task === 'size' || method === 'uBend') && (
                  <div className={task === 'size' ? '' : 'col-span-2'}>
                    <NumberField
                      id={`${idPrefix}-u`}
                      label="Werkstoffkonstante U"
                      hint="U-Bogen"
                      units={['']}
                      unit=""
                      value={fields.u}
                      onChange={(value) => setFields({ ...fields, u: value })}
                      error={u.error}
                      prefilled={(!edited('u') && fields.u !== '') || pickedFor('u') !== undefined}
                      presets={presets.u}
                      onPick={(preset) => pick('u', preset)}
                    >
                      <ConstantSource
                        tool={tool}
                        constant={system.u}
                        edited={edited('u') && fields.u !== ''}
                        picked={pickedFor('u')}
                      />
                    </NumberField>
                  </div>
                )}
              </div>
            </>
          )}
          {task !== 'fixpoints' && (
            <NumberField
              id={`${idPrefix}-length`}
              label={lengthLabel}
              hint={lengthHint}
              units={alternativeUnits(LENGTH_UNIT)}
              unit={length.unit}
              onUnitChange={length.setUnit}
              value={length.text}
              onChange={length.setText}
              error={length.read.error}
            />
          )}
          {task === 'fixpoints' && (
            <NumberField
              id={`${idPrefix}-pressure`}
              label="Betriebsdruck (Überdruck)"
              hint="Höchster Druck an der Leitung im Betrieb. Für die Druckprobe mit dem Prüfdruck rechnen."
              units={alternativeUnits('bar')}
              unit={pressure.unit}
              onUnitChange={pressure.setUnit}
              value={pressure.text}
              onChange={pressure.setText}
              error={pressure.read.error}
            />
          )}
          {(task === 'size' || task === 'split') && (
            <>
              <NumberField
                id={`${idPrefix}-tmin`}
                label="Tiefste Temperatur"
                hint="z. B. Verlegetemperatur oder Stillstand"
                units={temperatureUnits}
                unit={temperatureUnit}
                onUnitChange={setTemperatureUnit}
                value={minTemperature}
                onChange={setMinTemperature}
                error={low.error}
              />
              <NumberField
                id={`${idPrefix}-tmax`}
                label="Höchste Temperatur"
                hint="höchste Rohrwandtemperatur im Betrieb, z. B. thermische Desinfektion"
                units={temperatureUnits}
                unit={temperatureUnit}
                onUnitChange={setTemperatureUnit}
                value={maxTemperature}
                onChange={setMaxTemperature}
                error={high.error}
              />
            </>
          )}
          <NumberField
            id={`${idPrefix}-da`}
            label="Rohraußendurchmesser"
            units={alternativeUnits(DIAMETER_UNIT)}
            unit={diameter.unit}
            onUnitChange={diameter.setUnit}
            value={diameter.text}
            onChange={diameter.setText}
            error={diameter.read.error}
          />
        </div>
      </section>

      {outsideRange && (task === 'size' || task === 'split') && (
        <p role="note" className={warning}>
          Die Werkstoffkonstanten dieses Systems gelten laut Quelle nur bis {formatNumber(system.maxDiameter!, 1)} mm
          Außendurchmesser.
        </p>
      )}

      {task === 'size' && (
        <SizeResult
          tool={tool}
          formulas={resolved}
          idPrefix={idPrefix}
          alpha={alpha.value}
          c={c.value}
          u={u.value}
          length={length.read.value}
          temperatureDifference={temperatureDifference}
          outerDiameter={outerDiameter}
          hasC={fields.c.trim() !== ''}
          hasU={fields.u.trim() !== ''}
          compensatorSet={compensatorSet}
          compensator={compensator}
          clampTable={clampTable}
        />
      )}

      {task === 'split' && (
        <section aria-labelledby={`${idPrefix}-split`} aria-live="polite" className="space-y-4">
          <MethodTiles tool={tool} selected={method} onSelect={setMethod} />
          {method === 'compensator' ? (
            <CompensatorAbsorption
              tool={tool}
              idPrefix={idPrefix}
              compensatorSet={compensatorSet}
              compensator={compensator}
              text={absorptionText}
              onChange={setAbsorptionText}
            />
          ) : (
            <NumberField
              id={`${idPrefix}-space`}
              label={method === 'uBend' ? 'Größte Schenkellänge des U-Bogens' : 'Größte Biegeschenkellänge'}
              hint="So viel Platz ist am Einbauort vorhanden"
              units={alternativeUnits('mm')}
              unit={space.unit}
              onUnitChange={space.setUnit}
              value={space.text}
              onChange={space.setText}
              error={space.read.error}
            />
          )}
          <SplitResult
            tool={tool}
            formulas={resolved}
            idPrefix={idPrefix}
            method={method}
            alpha={alpha.value}
            c={c.value}
            u={u.value}
            totalLength={length.read.value}
            temperatureDifference={temperatureDifference}
            outerDiameter={outerDiameter}
            space={space.read.value}
            absorption={
              method !== 'compensator'
                ? undefined
                : absorptionText === undefined
                  ? compensator?.absorption
                  : readField(absorptionText, 'mm', 'mm').value
            }
            clampTable={clampTable}
          />
        </section>
      )}

      {task === 'fixpoints' && (
        <FixpointResult
          tool={tool}
          formulas={resolved}
          idPrefix={idPrefix}
          compensatorSet={compensatorSet}
          compensator={compensator}
          outerDiameter={outerDiameter}
          pressure={pressure.read.value}
          areaText={areaText}
          onAreaChange={setAreaText}
          spring={spring}
          friction={friction}
        />
      )}

      {task === 'clamps' && (
        <section aria-labelledby={`${idPrefix}-clamps`} aria-live="polite" className="space-y-4">
          <h2 id={`${idPrefix}-clamps`} className="text-xl font-bold">
            Gleitschellen
          </h2>
          <FigureView id={tool.figures.sections} />
          <div className={resultCard}>
            <ClampInfo tool={tool} table={clampTable} outerDiameter={outerDiameter} sectionLength={length.read.value} />
          </div>
        </section>
      )}

      {tool.rules.length > 0 && (
        <section aria-labelledby={`${idPrefix}-rules`}>
          <h2 id={`${idPrefix}-rules`} className="text-xl font-bold">
            Hinweise zur Montage
          </h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {tool.rules.map((rule) => (
              <li key={rule.text}>
                {rule.text} <span className="text-sm text-muted">({expansionRefText(tool, rule.ref)})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Ausgleich bemessen: Längenänderung, Biegeschenkel, U-Bogen, Kompensatoren, Gleitschellen */
function SizeResult({
  tool,
  formulas,
  idPrefix,
  alpha,
  c,
  u,
  length,
  temperatureDifference,
  outerDiameter,
  hasC,
  hasU,
  compensatorSet,
  compensator,
  clampTable,
}: {
  tool: ExpansionTool
  formulas: ExpansionFormulas
  idPrefix: string
  alpha: number | undefined
  c: number | undefined
  u: number | undefined
  length: number | undefined
  temperatureDifference: number | undefined
  outerDiameter: number | undefined
  hasC: boolean
  hasU: boolean
  compensatorSet: ExpansionTool['compensators'][number] | undefined
  compensator: ExpansionTool['compensators'][number]['sizes'][number] | undefined
  clampTable: ExpansionClampTable | undefined
}) {
  const result = expansionResult(formulas, { alpha, c, u, length, temperatureDifference, outerDiameter })
  return (
    <section aria-labelledby={`${idPrefix}-result`} aria-live="polite" className="space-y-4">
      <h2 id={`${idPrefix}-result`} className="text-xl font-bold">
        Ergebnis
      </h2>
      <div className={resultCard}>
        <CardTitle>Längenänderung</CardTitle>
        {result.lengthChange !== undefined ? (
          <div className={statGrid}>
            <Stat label="Längenänderung Δl" value={`${formatNumber(result.lengthChange, 1)} mm`} />
            <Stat label="Temperaturunterschied Δϑ" value={`${formatNumber(temperatureDifference!, 1)} K`} />
          </div>
        ) : (
          <p className="mt-2 text-base text-muted">α, Rohrlänge und beide Temperaturen eingeben.</p>
        )}
        <CardFooter>
          <FormulaLink formula={formulas.lengthChange} />
        </CardFooter>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={resultCard}>
          <CardTitle>Biegeschenkel L-, Z- und T-Form</CardTitle>
          <FigureView id={tool.figures.bendingLeg} />
          {result.bendingLeg !== undefined ? (
            <div className={statGrid}>
              <Stat label={<>Biegeschenkellänge {renderSymbol('L_BS')}</>} value={lengthText(result.bendingLeg)} wide />
            </div>
          ) : (
            <p className="mt-3 text-base text-muted">{hasC ? 'Außendurchmesser eingeben.' : 'Keine Werkstoffkonstante C.'}</p>
          )}
          <CardFooter>
            <FormulaLink formula={formulas.bendingLeg} />
          </CardFooter>
        </div>
        <div className={resultCard}>
          <CardTitle>U-Bogen</CardTitle>
          <FigureView id={tool.figures.uBend} />
          {result.uBend !== undefined ? (
            <div className={statGrid}>
              <Stat label={<>Schenkellänge {renderSymbol('L_U')}</>} value={lengthText(result.uBend)} />
              <Stat label="Bogenbreite etwa" value={lengthText(result.uBend / 2)} />
            </div>
          ) : (
            <p className="mt-3 text-base text-muted">{hasU ? 'Außendurchmesser eingeben.' : 'Keine Werkstoffkonstante U.'}</p>
          )}
          <CardFooter>
            <FormulaLink formula={formulas.uBend} />
          </CardFooter>
        </div>
      </div>
      {compensatorSet && (
        <div className={infoCard}>
          <CardTitle>{compensatorSet.label}</CardTitle>
          {outerDiameter === undefined ? (
            <p className="mt-2 text-base text-muted">Außendurchmesser eingeben.</p>
          ) : !compensator ? (
            <p className="mt-2 text-base">
              Für {formatNumber(outerDiameter, 1)} mm Außendurchmesser gibt es in der Tabelle keinen Kompensator (Größen:{' '}
              {compensatorSet.sizes.map((size) => formatNumber(size.outerDiameter, 1)).join(', ')} mm).
            </p>
          ) : (
            <div className={statGrid}>
              <Stat label="Größe" value={compensator.label} />
              <Stat label="Dehnungsaufnahme" value={`${formatNumber(compensator.absorption, 1)} mm`} />
              {result.lengthChange !== undefined && (
                <CompensatorCount count={compensatorCount(result.lengthChange, compensator.absorption)} />
              )}
            </div>
          )}
          <CardFooter>
            <p className="text-sm text-muted">{compensatorSet.note}</p>
            <SourceLine tool={tool} refValue={compensatorSet.ref} />
          </CardFooter>
        </div>
      )}
      <div className={infoCard}>
        <CardTitle>Gleitschellen auf dieser Länge</CardTitle>
        <ClampInfo
          tool={tool}
          table={clampTable}
          outerDiameter={outerDiameter}
          sectionLength={length}
          firstClampDistance={result.bendingLeg}
        />
      </div>
    </section>
  )
}

const CompensatorCount = ({ count }: { count: number }) => (
  <Stat
    label="Benötigt"
    value={count === 1 ? '1 Kompensator' : `${count} Kompensatoren`}
    detail={count === 1 ? 'genügt für diese Länge' : `Leitung in ${count} Abschnitte mit je einem Kompensator teilen`}
    wide
  />
)

/** Dehnungsaufnahme des Kompensators: mit dem Tabellenwert vorbelegt, frei änderbar */
function CompensatorAbsorption({
  tool,
  idPrefix,
  compensatorSet,
  compensator,
  text,
  onChange,
}: {
  tool: ExpansionTool
  idPrefix: string
  compensatorSet: ExpansionTool['compensators'][number] | undefined
  compensator: ExpansionTool['compensators'][number]['sizes'][number] | undefined
  /** undefined: Tabellenwert anzeigen */
  text: string | undefined
  onChange: (value: string) => void
}) {
  const tableText = compensator ? fieldText(compensator.absorption) : ''
  const value = text ?? tableText
  const read = readField(value, 'mm', 'mm')
  const fromTable = compensator !== undefined && value === tableText
  return (
    <NumberField
      id={`${idPrefix}-absorption`}
      label="Dehnungsaufnahme je Kompensator"
      hint={
        !compensator
          ? 'Aus dem Datenblatt des Kompensators. Für dieses System und diesen Durchmesser liegt keine Tabelle vor.'
          : fromTable
            ? `${compensatorSet!.label} ${compensator.label}`
            : `Eigener Wert (Tabelle ${compensatorSet!.label} ${compensator.label}: ${formatNumber(compensator.absorption, 1)} mm)`
      }
      units={['mm']}
      unit="mm"
      value={value}
      onChange={onChange}
      error={read.error}
      prefilled={fromTable}
    >
      {fromTable && <SourceLine tool={tool} refValue={compensatorSet!.ref} />}
    </NumberField>
  )
}

/** Leitung aufteilen: wie viele Ausgleichsstellen, in welchem Abstand */
function SplitResult({
  tool,
  formulas,
  idPrefix,
  method,
  alpha,
  c,
  u,
  totalLength,
  temperatureDifference,
  outerDiameter,
  space,
  absorption,
  clampTable,
}: {
  tool: ExpansionTool
  formulas: ExpansionFormulas
  idPrefix: string
  method: SplitMethod
  alpha: number | undefined
  c: number | undefined
  u: number | undefined
  totalLength: number | undefined
  temperatureDifference: number | undefined
  outerDiameter: number | undefined
  space: number | undefined
  absorption: number | undefined
  clampTable: ExpansionClampTable | undefined
}) {
  // Aufnehmbare Längenänderung je Abschnitt
  const constant = method === 'uBend' ? u : method === 'bendingLeg' ? c : undefined
  const allowedChange =
    method === 'compensator'
      ? absorption
      : constant !== undefined && space !== undefined && outerDiameter !== undefined
        ? legCapacity(formulas, method, { constant, leg: space, outerDiameter })
        : undefined
  const missing =
    alpha === undefined || temperatureDifference === undefined
      ? 'α und beide Temperaturen eingeben.'
      : totalLength === undefined
        ? 'Gesamtlänge eingeben.'
        : allowedChange !== undefined
          ? undefined
          : method === 'compensator'
            ? 'Dehnungsaufnahme des Kompensators eingeben.'
            : constant === undefined
              ? `Keine Werkstoffkonstante ${method === 'uBend' ? 'U' : 'C'}.`
              : 'Außendurchmesser und vorhandenen Platz eingeben.'
  const maxLength =
    missing === undefined
      ? maxSectionLength(formulas, { alpha: alpha!, temperatureDifference: temperatureDifference!, allowedChange: allowedChange! })
      : undefined
  const plan = maxLength !== undefined ? sectionPlan(totalLength!, maxLength) : undefined
  const sectionResult = plan
    ? expansionResult(formulas, { alpha, c, u, length: plan.length, temperatureDifference, outerDiameter })
    : undefined
  const element = method === 'compensator' ? 'Kompensator' : method === 'uBend' ? 'U-Bogen' : 'Biegeschenkel'
  const elements = method === 'compensator' ? 'Kompensatoren' : method === 'uBend' ? 'U-Bögen' : 'Biegeschenkel'
  const capacityFormula = method === 'uBend' ? formulas.uBendCapacity : method === 'bendingLeg' ? formulas.bendingLegCapacity : undefined

  return (
    <div className="space-y-4">
      <h2 id={`${idPrefix}-split`} className="text-xl font-bold">
        Ergebnis
      </h2>
      {/* Skizze passend zur gewählten Ausführung */}
      <FigureView
        id={
          method === 'uBend' ? tool.figures.sectionsUBend : method === 'bendingLeg' ? tool.figures.sectionsBendingLeg : tool.figures.sections
        }
      />
      <div className={resultCard}>
        <CardTitle>Aufteilung der Leitung</CardTitle>
        {missing || !plan ? (
          <p className="mt-2 text-base text-muted">{missing}</p>
        ) : (
          <div className={statGrid}>
            <Stat
              label="Ausgleichsstellen"
              value={plan.count === 1 ? `1 ${element}` : `${plan.count} ${elements}`}
              detail={plan.count === 1 ? 'genügt für die ganze Strecke' : 'je einer zwischen zwei Festpunkten'}
            />
            <Stat
              label={<>Abstand {renderSymbol('l_A')}</>}
              value={`alle ${metres(plan.length)}`}
              detail={`höchstens ${metres(maxLength!)}`}
            />
            <Stat label="Festpunkte" value={plan.count + 1} detail="an den Enden und zwischen den Abschnitten" />
            <Stat
              label={`Aufnahme je ${element}`}
              value={`${formatNumber(allowedChange!, 1)} mm`}
              detail={
                sectionResult?.lengthChange !== undefined
                  ? `genutzt: ${formatNumber(sectionResult.lengthChange, 1)} mm je Abschnitt`
                  : undefined
              }
            />
            {method === 'uBend' && sectionResult?.uBend !== undefined && (
              <Stat
                label={<>Nötige Schenkellänge {renderSymbol('L_U')}</>}
                value={lengthText(sectionResult.uBend)}
                detail={`Bogenbreite etwa ${lengthText(sectionResult.uBend / 2)}`}
                wide
              />
            )}
            {method === 'bendingLeg' && sectionResult?.bendingLeg !== undefined && (
              <Stat label={<>Nötige Biegeschenkellänge {renderSymbol('L_BS')}</>} value={lengthText(sectionResult.bendingLeg)} wide />
            )}
          </div>
        )}
        <CardFooter>
          {capacityFormula && <FormulaLink formula={capacityFormula} />}
          <FormulaLink formula={formulas.sectionLength} />
        </CardFooter>
      </div>
      <div className={infoCard}>
        <CardTitle>Gleitschellen je Abschnitt</CardTitle>
        <ClampInfo
          tool={tool}
          table={clampTable}
          outerDiameter={outerDiameter}
          sectionLength={plan?.length}
          sections={plan?.count}
        />
      </div>
    </div>
  )
}

/** Festpunkte: Druckkraft aus Betriebsdruck und Balgquerschnitt, Summe mit Feder- und Reibungskraft (Sikla 18.7) */
function FixpointResult({
  tool,
  formulas,
  idPrefix,
  compensatorSet,
  compensator,
  outerDiameter,
  pressure,
  areaText,
  onAreaChange,
  spring,
  friction,
}: {
  tool: ExpansionTool
  formulas: ExpansionFormulas
  idPrefix: string
  compensatorSet: ExpansionTool['compensators'][number] | undefined
  compensator: ExpansionTool['compensators'][number]['sizes'][number] | undefined
  outerDiameter: number | undefined
  /** Überdruck in bar */
  pressure: number | undefined
  /** undefined: Balgquerschnitt aus der Tabelle */
  areaText: string | undefined
  onAreaChange: (value: string) => void
  spring: ReturnType<typeof useUnitField>
  friction: ReturnType<typeof useUnitField>
}) {
  const tableArea = compensator?.area
  const tableText = tableArea !== undefined ? fieldText(tableArea) : ''
  const areaValue = areaText ?? tableText
  const area = readField(areaValue, 'cm^2', 'cm^2')
  const fromTable = tableArea !== undefined && areaValue === tableText
  const thrust = pressure !== undefined && area.value !== undefined ? pressureForce(formulas, { pressure, area: area.value }) : undefined
  const springValue = readField(spring.text, spring.unit, 'N', { positive: false })
  const frictionValue = readField(friction.text, friction.unit, 'N', { positive: false })
  const total =
    thrust !== undefined
      ? fixpointForce(formulas, { pressure: thrust, spring: springValue.value ?? 0, friction: frictionValue.value ?? 0 })
      : undefined
  const complete = springValue.value !== undefined && frictionValue.value !== undefined
  const forceText = (newton: number) =>
    newton >= 1000 ? `${formatNumber(newton, 0)} N (${formatNumber(newton / 1000, 2)} kN)` : `${formatNumber(newton, 0)} N`

  return (
    <section aria-labelledby={`${idPrefix}-fixpoints`} aria-live="polite" className="space-y-4">
      <div className="space-y-4">
        <NumberField
          id={`${idPrefix}-area`}
          label="Wirksamer Balgquerschnitt"
          hint={
            fromTable
              ? `${compensatorSet!.label} ${compensator!.label}`
              : tableArea !== undefined
                ? `Eigener Wert (Tabelle ${compensatorSet!.label} ${compensator!.label}: ${formatNumber(tableArea, 2)} cm²)`
                : 'Aus dem Datenblatt des Kompensators. Für dieses System und diesen Durchmesser liegt kein Wert vor.'
          }
          units={['cm^2']}
          unit="cm^2"
          value={areaValue}
          onChange={onAreaChange}
          error={area.error}
          prefilled={fromTable}
        >
          {fromTable && <SourceLine tool={tool} refValue={compensatorSet!.ref} />}
        </NumberField>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            id={`${idPrefix}-spring`}
            label="Federkraft"
            hint="aus dem Datenblatt"
            units={alternativeUnits('N')}
            unit={spring.unit}
            onUnitChange={spring.setUnit}
            value={spring.text}
            onChange={spring.setText}
            error={springValue.error}
          />
          <NumberField
            id={`${idPrefix}-friction`}
            label="Reibungskraft"
            hint="Gleitschellen bis zum Kompensator"
            units={alternativeUnits('N')}
            unit={friction.unit}
            onUnitChange={friction.setUnit}
            value={friction.text}
            onChange={friction.setText}
            error={frictionValue.error}
          />
        </div>
      </div>
      <h2 id={`${idPrefix}-fixpoints`} className="text-xl font-bold">
        Ergebnis
      </h2>
      <div className={resultCard}>
        <CardTitle>Kraft auf den Festpunkt</CardTitle>
        {outerDiameter === undefined && tableArea === undefined && areaText === undefined ? (
          <p className="mt-2 text-base text-muted">Außendurchmesser eingeben.</p>
        ) : thrust === undefined ? (
          <p className="mt-2 text-base text-muted">Betriebsdruck und Balgquerschnitt eingeben.</p>
        ) : (
          <div className={statGrid}>
            <Stat label={<>Druckkraft {renderSymbol('F_H')}</>} value={forceText(thrust)} detail="Druck mal Balgquerschnitt" />
            <Stat
              label={<>Festpunktkraft {renderSymbol('F_P')}</>}
              value={forceText(total!)}
              detail={complete ? 'Druck-, Feder- und Reibungskraft' : 'ohne fehlende Feder- bzw. Reibungskraft'}
            />
            {compensator?.maxFixpointLoad !== undefined && compensatorSet?.pressure !== undefined && (
              <Stat
                label="Maximale Festpunktbelastung laut Hersteller"
                value={forceText(compensator.maxFixpointLoad)}
                detail={`${compensatorSet.label} ${compensator.label}, bezogen auf ${formatNumber(compensatorSet.pressure * 10, 0)} bar`}
                wide
              />
            )}
          </div>
        )}
        <CardFooter>
          {!complete && thrust !== undefined && (
            <p className="text-sm text-muted">
              Feder- und Reibungskraft ergänzen, sobald sie bekannt sind. Die Druckkraft ist meist der größte Anteil.
            </p>
          )}
          <FormulaLink formula={formulas.pressureForce} />
          <FormulaLink formula={formulas.fixpointForce} />
        </CardFooter>
      </div>
    </section>
  )
}
