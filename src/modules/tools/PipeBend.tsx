import { useId, useState } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { dangerButton, secondaryButton } from '../../components/buttons'
import { HeadingWithClear } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { OptionList } from './FlueTypeLookup'
import { PipeBendSequence } from './PipeBendSequence'
import {
  customDeviceKey,
  customMethod,
  customToBendDevice,
  deleteCustomBendDevice,
  emptyCustomDevice,
  saveCustomBendDevice,
  useCustomBendDevices,
  type CustomBendDevice,
} from './pipeBendDevices'
import { effectiveMethod, withDerived } from './pipeBendDerive'
import { PipeBendEditor } from './PipeBendEditor'
import { MeasureHint, PipeBendMarkSketch, PipeBendSketch, type MeasureHintKind } from './PipeBendSketch'
import {
  anglesFor,
  methodOf,
  pipeBendRefText,
  pipeBendResult,
  referencesFor,
  rowKey,
  rowLabel,
  type BendAngle,
  type BendDevice,
  type PipeBendMethod,
  type PipeBendReference,
  type PipeBendResult,
  type PipeBendRow,
  type PipeBendTool,
  type TotalRule,
} from './pipeBendTool'

/** Rechen-Einheit aller Längen, wie in der Herstellertabelle */
const LENGTH_UNIT = 'mm'
const LENGTH_UNITS = alternativeUnits(LENGTH_UNIT)
/** Voreingestellte Einheit der Längenfelder, gerechnet wird intern in mm */
export const DEFAULT_LENGTH_UNIT = 'cm'

/** Ein Bogen (Anlegemaß) oder mehrere Bögen in einer Ebene (Biegefolge) */
export type PipeBendMode = 'single' | 'sequence'

/** Diese Winkel stehen immer als Knopf da, die übrigen hinter „Weitere“ */
export const MAIN_ANGLES: readonly BendAngle[] = ['45', '90', '180']

const angleButton = (active: boolean) =>
  `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-1 text-center leading-tight ${
    active ? 'bg-accent text-accent-ink' : ''
  }`

/**
 * Biegewinkel: 45°, 90° und 180° als Knöpfe (soweit das Gerät sie kann), die übrigen Winkel in einem Menü hinter
 * „Weitere“. Ist dort ein Winkel gewählt, zeigt der Knopf ihn an
 */
export function AnglePicker({
  angles,
  derived,
  selected,
  onSelect,
  initialOpen = false,
}: {
  angles: BendAngle[]
  /** Hergeleitete Winkel, sie bekommen den Zusatz „hergeleitet“ */
  derived: BendAngle[]
  selected: BendAngle
  onSelect: (angle: BendAngle) => void
  /** Menü offen (Tests) */
  initialOpen?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(initialOpen)
  const main = angles.filter((angle) => MAIN_ANGLES.includes(angle))
  const more = angles.filter((angle) => !MAIN_ANGLES.includes(angle))
  const moreSelected = more.includes(selected)
  const note = (angle: BendAngle, active: boolean) =>
    derived.includes(angle) ? <span className={`text-xs ${active ? '' : 'text-muted'}`}>hergeleitet</span> : null
  const choose = (angle: BendAngle) => {
    onSelect(angle)
    setOpen(false)
  }

  return (
    <div className="mt-6">
      <p className="font-semibold">Biegewinkel</p>
      <div role="group" aria-label="Biegewinkel" className="mt-1 flex rounded-xl border-2 border-line bg-surface p-1">
        {main.map((angle) => (
          <button key={angle} type="button" aria-pressed={angle === selected} onClick={() => choose(angle)} className={angleButton(angle === selected)}>
            <span className="text-base font-bold">{angle}°</span>
            {note(angle, angle === selected)}
          </button>
        ))}
        {more.length > 0 && (
          <button
            type="button"
            aria-pressed={moreSelected}
            aria-expanded={open}
            aria-controls={`${id}-more`}
            onClick={() => setOpen(!open)}
            className={angleButton(moreSelected)}
          >
            <span className="text-base font-bold">{moreSelected ? `${selected}°` : 'Weitere'}</span>
            <span className={`text-xs ${moreSelected ? '' : 'text-muted'}`}>
              {open ? 'schließen ▴' : moreSelected ? 'weitere ▾' : 'Winkel ▾'}
            </span>
          </button>
        )}
      </div>
      {open && (
        <div id={`${id}-more`} role="group" aria-label="Weitere Biegewinkel" className="mt-2 grid grid-cols-4 gap-2 rounded-xl border-2 border-accent bg-surface p-2">
          {more.map((angle) => (
            <button
              key={angle}
              type="button"
              aria-pressed={angle === selected}
              onClick={() => choose(angle)}
              className={`${angleButton(angle === selected)} border-2 ${angle === selected ? 'border-accent' : 'border-line'}`}
            >
              <span className="text-base font-bold">{angle}°</span>
              {note(angle, angle === selected)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Auswahlwert „Eigenes Gerät anlegen“ im Geräte-Dropdown */
const NEW_DEVICE = '__new__'

const resultCard = 'mt-6 rounded-2xl border-2 border-accent bg-surface p-4'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

/** Länge in mm: leer = undefined, error = keine gültige Zahl */
export function readBendLength(input: string, unit: string): { mm: number | undefined; error: boolean } {
  if (input.trim() === '') return { mm: undefined, error: false }
  const value = parseDecimal(input)
  if (value === undefined) return { mm: undefined, error: true }
  return { mm: unit === LENGTH_UNIT ? value : math.unit(value, unit).toNumber(LENGTH_UNIT), error: false }
}

/** „1.130,0 mm“; in einer anderen Einheit mit passenden Nachkommastellen */
export function bendLengthText(mm: number, unit = LENGTH_UNIT): string {
  if (unit === LENGTH_UNIT) return `${formatNumber(mm, 1)} mm`
  const decimals = unit === 'cm' ? 2 : 3
  return `${formatNumber(math.unit(mm, LENGTH_UNIT).toNumber(unit), decimals)} ${formatAnyUnit(unit)}`
}

/** Bereich der Durchmesser eines Geräts, z. B. „Ø 8–28 mm und 5/16–1 1/8″“; ummantelte Größen zählen nicht mit */
export function deviceRange(device: Pick<BendDevice, 'rows'>): string {
  const mm = device.rows
    .filter((row) => row.unit === 'mm')
    .map((row) => ({ d: row.d.split(/\s*x\s*/)[0]!, value: Number.parseFloat(row.d.replace(',', '.')) }))
    .filter((row) => !Number.isNaN(row.value) && !/U$/.test(row.d))
    .sort((a, b) => a.value - b.value)
  const inch = device.rows.filter((row) => row.unit === 'inch')
  const span = (first: string | undefined, last: string | undefined, suffix: string) =>
    first === undefined ? [] : [first === last ? `${first}${suffix}` : `${first}–${last}${suffix}`]
  const parts = [...span(mm[0]?.d, mm.at(-1)?.d, ' mm'), ...span(inch[0]?.d, inch.at(-1)?.d, '″')]
  return parts.length === 0 ? '' : `Ø ${parts.join(' und ')}`
}

const TOTAL_TEXT: Record<Exclude<TotalRule, 'none'>, string> = {
  sum: 'L = L1 + L2',
  minusReduction: 'L = L1 + L2 − LM',
  plusReduction: 'L = L1 + L2 + LM',
}

function LengthField({
  id,
  label,
  hint,
  sketch,
  optional = false,
  value,
  unit,
  error,
  onChange,
  onUnit,
}: {
  id: string
  label: string
  hint?: string
  /** Hilfsskizze: welches Maß gemeint ist */
  sketch?: MeasureHintKind
  /** Freiwillige Eingabe: „optional“ rechts in der Beschriftungszeile */
  optional?: boolean
  value: string
  unit: string
  error: boolean
  onChange: (value: string) => void
  onUnit: (unit: string) => void
}) {
  return (
    <div className="mt-4 flex flex-col">
      {/* Beschriftung wächst, damit die Eingaben nebeneinanderstehender Felder bündig sind */}
      <label htmlFor={id} className={`flex flex-1 items-end gap-2 font-semibold ${sketch ? "pr-24" : ""}`}>
        <span>
          {label}
          <span className="sr-only"> in {formatAnyUnit(unit)}</span>
        </span>
        {optional && <OptionalTag />}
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
          className={`${fieldBase} w-28 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
        />
        <UnitSelect id={`${id}-unit`} label={`Einheit für ${label}`} units={LENGTH_UNITS} value={unit} onChange={onUnit} />
        {sketch && (
          <span className="-mt-7 ml-auto self-end">
            <MeasureHint kind={sketch} solid />
          </span>
        )}
      </div>
      {error && <p className={warning}>Bitte eine Zahl eingeben.</p>}
    </div>
  )
}

function ResultCard({
  tool,
  device,
  method,
  angle,
  reference,
  result,
  unit,
  segment,
  notes = [],
  derivedNote,
  reductionNote,
}: {
  /** Hinweis bei hergeleitetem Mindermaß */
  reductionNote?: string
  /** Hinweis bei hergeleitetem Rückmaß (Winkel nicht in der Herstellertabelle) */
  derivedNote?: string
  /** Hinweise der Quelle zur Zeile, z. B. nötiges Zubehör */
  notes?: string[]
  tool: PipeBendTool
  device: BendDevice
  method: PipeBendMethod
  angle: BendAngle
  reference: PipeBendReference
  result: PipeBendResult
  unit: string
  /** Biegesegment wie in der Quelle, z. B. „22, 18 U, 7/8“ */
  segment?: string
}) {
  return (
    <article className={resultCard} aria-label="Ergebnis">
      <p className="text-sm font-semibold text-muted">
        {method.resultLabel}: {method.resultFormula}
      </p>
      <p className="text-3xl font-bold">{bendLengthText(result.mark)}</p>
      {derivedNote && (
        <p role="note" className={warning}>
          {derivedNote}
        </p>
      )}
      {unit !== LENGTH_UNIT && <p className="text-base text-muted">= {bendLengthText(result.mark, unit)}</p>}
      {result.mark < 0 ? (
        <p role="note" className={warning}>
          Der Schenkel ist kürzer als das {method.setbackLabel.replace(/ \S+$/, '')}. Mit diesem Gerät und diesem Durchmesser
          geht dieser Schenkel so nicht.
        </p>
      ) : (
        <>
          <p className="mt-2 text-base">{method.instruction}</p>
          <h4 className="mt-4 font-bold">So wird angelegt</h4>
          <PipeBendMarkSketch
            markText={`${method.resultSymbol} = ${bendLengthText(result.mark)}`}
            legText={method.usesSetback ? `L1 = ${bendLengthText(result.legLength)}` : undefined}
            setbackText={method.usesSetback ? `${setbackSymbol(method)} = ${bendLengthText(result.setback)}` : undefined}
            markLabel={method.markLabel}
            radiusText={result.radius !== undefined ? `R ${bendLengthText(result.radius)}` : undefined}
          />
        </>
      )}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-base">
        {segment && (
          <>
            <dt className="font-semibold">Biegesegment</dt>
            <dd>{segment}</dd>
          </>
        )}
        <dt className="font-semibold">Schenkellänge L1</dt>
        <dd>
          {bendLengthText(result.legLength)} <span className="text-sm text-muted">bis Rohrmitte</span>
        </dd>
        {method.usesSetback && (
          <>
            <dt className="font-semibold">{method.setbackLabel}</dt>
            <dd>
              {bendLengthText(result.setback)} <span className="text-sm text-muted">bei {angle}°</span>
            </dd>
          </>
        )}
        {result.radius !== undefined && (
          <>
            <dt className="font-semibold">Biegeradius R</dt>
            <dd>{bendLengthText(result.radius)}</dd>
          </>
        )}
        {result.innerRadius !== undefined && (
          <>
            <dt className="font-semibold">Biegeradius innen</dt>
            <dd>{bendLengthText(result.innerRadius)}</dd>
          </>
        )}
        {result.secondLegLength !== undefined && (
          <>
            <dt className="font-semibold">Schenkellänge L2</dt>
            <dd>
              {bendLengthText(result.secondLegLength)} <span className="text-sm text-muted">bis Rohrmitte</span>
            </dd>
          </>
        )}
        {result.reduction !== undefined && result.totalRule !== 'none' && (
          <>
            <dt className="font-semibold">Mindermaß LM</dt>
            <dd>{bendLengthText(result.reduction)}</dd>
          </>
        )}
      </dl>
      {notes.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-base">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      {result.total !== undefined && result.totalRule !== 'none' && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-muted">Gesamtlänge (Zuschnitt) {TOTAL_TEXT[result.totalRule]}</p>
          <p className="text-2xl font-bold">{bendLengthText(result.total)}</p>
          {unit !== LENGTH_UNIT && <p className="text-base text-muted">= {bendLengthText(result.total, unit)}</p>}
          {reductionNote && (
            <p role="note" className={warning}>
              {reductionNote}
            </p>
          )}
          {result.totalRule === 'sum' && result.reduction !== undefined && !device.custom && (
            <p className="mt-1 text-sm text-muted">
              Die Tabelle nennt bei {angle}° ein Mindermaß, die Skizze der Quelle rechnet ohne.
            </p>
          )}
        </div>
      )}

      <p className="mt-3 text-sm text-muted">
        Quelle: {device.ref ? pipeBendRefText(tool, device.ref) : 'eigene Werte aus der Geräteanleitung'}
      </p>
      <p className="text-sm text-muted">Verfahren: {pipeBendRefText(tool, method.ref)}</p>
      {/* Rohrmitte ist der Messbezug jeder Herstellerangabe und steht schon beim Verfahren */}
      {(reference.type === 'wall' || reference.diameterFactor !== 0) && (
        <p className="text-sm text-muted">Messbezug: {pipeBendRefText(tool, reference.ref)}</p>
      )}
    </article>
  )
}

/** Kurzzeichen des Abzugs, z. B. „LR“ aus „Rückmaß LR“ oder „X“ aus „Korrekturmaß X“ */
export const setbackSymbol = (method: PipeBendMethod) => method.setbackLabel.split(' ').at(-1)!

/** „Biegesegment 22, 18 U, 7/8 (Art.-Nr. 153200)“; undefined ohne Angabe in der Quelle */
export function segmentText(row: PipeBendRow): string | undefined {
  if (!row.segment && !row.article) return undefined
  const article = row.article ? `Art.-Nr. ${row.article}` : ''
  return `Biegesegment ${[row.segment, row.segment && article ? `(${article})` : article].filter(Boolean).join(' ')}`
}

/** Name im Dropdown, z. B. „TUBE BENDER MAXI (Verbundrohr)“ */
const optionLabel = (device: BendDevice) => (device.note && !device.custom ? `${device.label} (${device.note})` : device.label)

/** Anlegemaß bzw. Biegepunkt am Rohrbieger aus Schenkellänge, Durchmesser und Winkel */
export function PipeBend({
  tool,
  initialDevice,
  initialSize,
  initialAngle,
  initialReference,
  initialMeasure = '',
  initialWallOffset = '',
  initialSecondLeg = '',
  initialUnit = DEFAULT_LENGTH_UNIT,
  customDevices: givenCustomDevices,
  initialMode = 'single',
}: {
  tool: PipeBendTool
  initialDevice?: string
  /** rowKey der Zeile, z. B. „12“ oder „14x2,0“ */
  initialSize?: string
  initialAngle?: BendAngle
  initialReference?: string
  initialMeasure?: string
  initialWallOffset?: string
  initialSecondLeg?: string
  initialUnit?: string
  /** Ein Bogen oder Biegefolge */
  initialMode?: PipeBendMode
  /** Eigene Geräte statt der gespeicherten (Tests) */
  customDevices?: CustomBendDevice[]
}) {
  const id = useId()
  const storedCustomDevices = useCustomBendDevices()
  const customInputs = givenCustomDevices ?? storedCustomDevices
  const [chosenDevice, setDevice] = useScopedState('device', initialDevice ?? tool.devices[0]!.key)
  const [chosenSize, setSize] = useScopedState<string | undefined>('size', initialSize)
  const [chosenAngle, setAngle] = useScopedState<BendAngle>('angle', initialAngle ?? '90')
  const [chosenReference, setReference] = useScopedState('reference', initialReference ?? tool.references[0]!.key)
  const [measure, setMeasure] = useScopedState('measure', initialMeasure)
  const [measureUnit, setMeasureUnit] = useScopedState('measureUnit', initialUnit)
  const [wallOffset, setWallOffset] = useScopedState('wallOffset', initialWallOffset)
  const [wallUnit, setWallUnit] = useScopedState('wallUnit', initialUnit)
  const [secondLeg, setSecondLeg] = useScopedState('secondLeg', initialSecondLeg)
  const [secondUnit, setSecondUnit] = useScopedState('secondUnit', initialUnit)
  /** Gerät im Editor; isNew: noch nicht gespeichert */
  const [editing, setEditing] = useState<{ device: CustomBendDevice; isNew: boolean } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [mode, setMode] = useScopedState<PipeBendMode>('mode', initialMode)

  const customDevices = customInputs
    .map((input) => ({ input, device: customToBendDevice(input, methodOf(tool, input)) }))
    .filter(({ device }) => device.rows.length > 0)
  const devices: BendDevice[] = [...tool.devices, ...customDevices.map(({ device }) => device)]
  const manufacturers = [...new Set(tool.devices.map((device) => device.manufacturer))]

  // Passt eine frühere Wahl nicht mehr (anderes Gerät, Winkel fehlt, Gerät gelöscht), gilt die erste passende
  const device = devices.find((candidate) => candidate.key === chosenDevice) ?? devices[0]!
  const customInput = customDevices.find((entry) => entry.device.key === device.key)?.input
  const baseMethod = methodOf(tool, device)
  // Eigene Geräte: alle gängigen Winkel mit eigenen Werten. Geräte aus dem Inhalt: Tabellenwinkel und hergeleitete Winkel
  const method = device.custom ? customMethod(baseMethod) : effectiveMethod(baseMethod)
  const tableRow = device.rows.find((candidate) => rowKey(candidate) === chosenSize) ?? device.rows[0]!
  const row = device.custom
    ? { ...tableRow, derived: [] as BendAngle[], derivedReduction: [] as BendAngle[] }
    : withDerived(baseMethod, tableRow)
  const angles = anglesFor(method, row)
  const angle = angles.includes(chosenAngle) ? chosenAngle : angles.includes('90') ? '90' : angles[0]!
  const references = referencesFor(tool, row, angle)
  const reference = references.find((candidate) => candidate.key === chosenReference) ?? references[0]!
  const isWall = reference.type === 'wall'
  // Gesamtlänge nur mit Regel der Quelle und, wo nötig, einem Mindermaß (aus der Tabelle oder hergeleitet)
  const totalRule = method.total[angle]
  const hasTotal = totalRule === 'sum' || ((totalRule === 'minusReduction' || totalRule === 'plusReduction') && row.reduction[angle] !== undefined)

  const first = readBendLength(measure, measureUnit)
  const wall = readBendLength(wallOffset, wallUnit)
  const second = readBendLength(secondLeg, secondUnit)
  const ready = first.mm !== undefined && (!isWall || wall.mm !== undefined)
  const result = ready
    ? pipeBendResult(method, row, angle, reference, {
        measure: first.mm!,
        wallOffset: isWall ? wall.mm : undefined,
        secondLeg: hasTotal ? second.mm : undefined,
      })
    : undefined

  const pristine = measure === '' && wallOffset === '' && secondLeg === ''
  const clear = () => {
    setMeasure('')
    setWallOffset('')
    setSecondLeg('')
  }

  const chooseDevice = (key: string) => {
    setConfirmDelete(false)
    if (key === NEW_DEVICE) setEditing({ device: emptyCustomDevice(tool.methods[0]!.key), isNew: true })
    else {
      setEditing(null)
      setDevice(key)
    }
  }
  const saveDevice = (saved: CustomBendDevice) => {
    saveCustomBendDevice(saved)
    setEditing(null)
    setDevice(customDeviceKey(saved.id))
  }
  const deleteDevice = () => {
    if (!customInput) return
    deleteCustomBendDevice(customInput.id)
    setConfirmDelete(false)
    setDevice(tool.devices[0]!.key)
  }

  const deviceInfo = [method.label, device.custom ? 'eigenes Gerät' : device.note, deviceRange(device)].filter(Boolean).join(', ')

  return (
    <>
      <SelectionBar
        bar={{
          key: 'mode',
          name: 'Was wird gebogen?',
          options: [
            { key: 'single', label: 'Ein Bogen', note: 'Anlegemaß' },
            { key: 'sequence', label: 'Mehrere Bögen', note: 'Etagen- und U-Bogen' },
          ],
        }}
        selected={mode}
        onSelect={(key) => setMode(key as PipeBendMode)}
      />
      <div className="mt-6">
        <label htmlFor={`${id}-device`} className="block font-semibold">
          Biegegerät
        </label>
        <select
          id={`${id}-device`}
          value={editing?.isNew ? NEW_DEVICE : device.key}
          onChange={(event) => chooseDevice(event.target.value)}
          className={`${fieldBase} mt-1 w-full`}
        >
          {manufacturers.map((manufacturer) => (
            <optgroup key={manufacturer} label={manufacturer}>
              {tool.devices
                .filter((candidate) => candidate.manufacturer === manufacturer)
                .map((candidate) => (
                  <option key={candidate.key} value={candidate.key}>
                    {optionLabel(candidate)}
                  </option>
                ))}
            </optgroup>
          ))}
          {customDevices.length > 0 && (
            <optgroup label="Eigene Geräte">
              {customDevices.map(({ device: candidate }) => (
                <option key={candidate.key} value={candidate.key}>
                  {candidate.label}
                </option>
              ))}
            </optgroup>
          )}
          {/* Fett: zeigen Chrome und Edge am PC, die Auswahllisten von Android und iOS ignorieren es */}
          <option value={NEW_DEVICE} style={{ fontWeight: 'bold' }}>
            + Eigenes Gerät anlegen …
          </option>
        </select>
        {!editing && <p className="mt-1 text-sm text-muted">{deviceInfo}</p>}
        {!editing && customInput && (
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={`${secondaryButton} flex-1`}
              onClick={() => {
                setConfirmDelete(false)
                setEditing({ device: customInput, isNew: false })
              }}
            >
              Bearbeiten
            </button>
            {confirmDelete ? (
              <button type="button" className={`${dangerButton} flex-1`} onClick={deleteDevice}>
                Wirklich löschen?
              </button>
            ) : (
              <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setConfirmDelete(true)}>
                Löschen
              </button>
            )}
          </div>
        )}
      </div>

      {editing ? (
        <PipeBendEditor
          key={editing.device.id}
          tool={tool}
          initial={editing.device}
          isNew={editing.isNew}
          onSave={saveDevice}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <>
          <div className="mt-4">
            <label htmlFor={`${id}-size`} className="block font-semibold">
              Rohr-Ø
            </label>
            <select
              id={`${id}-size`}
              value={rowKey(row)}
              onChange={(event) => setSize(event.target.value)}
              className={`${fieldBase} mt-1 w-full`}
            >
              {device.rows.map((candidate) => (
                <option key={rowKey(candidate)} value={rowKey(candidate)}>
                  {rowLabel(candidate)}
                </option>
              ))}
            </select>
            {segmentText(row) && <p className="mt-1 text-base font-semibold">{segmentText(row)}</p>}
            {row.notes.map((note) => (
              <p key={note} className="mt-1 text-sm text-muted">
                {note}
              </p>
            ))}
          </div>
          {mode === 'sequence' ? (
            <PipeBendSequence method={method} row={row} markLabel={method.markLabel} />
          ) : (
          <>
          <AnglePicker angles={angles} derived={row.derived} selected={angle} onSelect={setAngle} />
          <OptionList
            name="Gemessen bis"
            options={references.map((candidate) => ({ key: candidate.key, label: candidate.label, note: candidate.note }))}
            selected={reference.key}
            onSelect={setReference}
          />

          <h3 className="mt-6 text-lg font-bold">So wird gemessen</h3>
          <PipeBendSketch angle={angle} reference={reference} showSecondLeg={hasTotal} />

          <section className="mt-6" aria-labelledby={`${id}-inputs`}>
            <HeadingWithClear id={`${id}-inputs`} onClear={clear} disabled={pristine}>
              Maße
            </HeadingWithClear>
            {/* Kurze Zahlenfelder nebeneinander, so viele wie Platz ist */}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-x-6">
            <LengthField
              id={`${id}-measure`}
              label={reference.inputLabel}
              sketch={reference.type === 'wall' ? 'wall' : reference.diameterFactor < 0 ? 'outside' : reference.diameterFactor > 0 ? 'inside' : 'center'}
              value={measure}
              unit={measureUnit}
              error={first.error}
              onChange={setMeasure}
              onUnit={setMeasureUnit}
            />
            {isWall && (
              <LengthField
                id={`${id}-wall`}
                label={reference.wallLabel!}
                sketch="wallOffset"
                value={wallOffset}
                unit={wallUnit}
                error={wall.error}
                onChange={setWallOffset}
                onUnit={setWallUnit}
              />
            )}
            {hasTotal ? (
              <LengthField
                id={`${id}-second`}
                label={tool.secondLeg.label}
                sketch="secondLeg"
                optional
                value={secondLeg}
                unit={secondUnit}
                error={second.error}
                onChange={setSecondLeg}
                onUnit={setSecondUnit}
              />
            ) : null}
            </div>
            {hasTotal ? (
              <p className="mt-2 text-sm text-muted">{tool.secondLeg.text}</p>
            ) : (
              <p className="mt-4 text-sm text-muted">
                {totalRule === 'minusReduction' || row.derived.includes(angle)
                  ? (baseMethod.derive?.totalNote ?? 'Für diesen Durchmesser lässt sich kein Mindermaß herleiten, daher keine Gesamtlänge.')
                  : 'Für dieses Verfahren nennt die Quelle keine Gesamtlänge (Zuschnitt).'}
              </p>
            )}
          </section>

          {result && (
            <ResultCard
              tool={tool}
              device={device}
              method={method}
              angle={angle}
              reference={reference}
              result={result}
              unit={measureUnit}
              segment={segmentText(row)?.replace(/^Biegesegment /, '')}
              notes={row.notes}
              derivedNote={row.derived.includes(angle) ? baseMethod.derive?.note : undefined}
              reductionNote={row.derivedReduction.includes(angle) ? baseMethod.deriveReduction?.note : undefined}
            />
          )}
          </>
          )}
        </>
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
