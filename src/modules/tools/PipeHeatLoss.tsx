import { useId, useMemo } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { useScopedState } from '../../lib/sessionState'
import { Link } from 'react-router'
import { secondaryButton } from '../../components/buttons'
import { content } from '../../content'
import { formulaPath } from '../formulas/formulas'
import { RichText } from '../../components/RichText'
import { fieldBase, prefillText } from '../../components/surfaces'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { Stepper } from './HeatingCurveSimulator'
import {
  pipeHeatLoss,
  pipeHeatLossRefText,
  pipeSizeText,
  resolvePipeHeatLossModel,
  type PipeHeatLossRef,
  type PipeHeatLossResult,
  type PipeHeatLossTool,
  type PipeOrientation,
} from './pipeHeatLossTool'

const card = 'rounded-2xl border-2 border-accent bg-surface p-4'
const rowCard = 'rounded-2xl border-2 border-line bg-surface p-3'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'
const removeButton = 'inline-flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-line text-xl font-bold'

// Rechen-Einheiten: Eingaben in anderen Einheiten werden darauf umgerechnet
const DIAMETER = 'mm'
const THICKNESS = 'mm'
const LENGTH = 'm'
const HOURS = 'h'
const LAMBDA = 'W/(m*K)'
const CUSTOM_SIZE = '__custom__'
// Wärmepreis: mathjs kennt keine Währungen, daher eigener Umrechnungsfaktor auf ct/kWh
const PRICE_UNITS: Record<string, number> = { 'ct/kWh': 1, '€/kWh': 100 }
const PRICE = 'ct/kWh'

/** Wärmepreis in ct/kWh aus Feld und gewählter Einheit */
export function readPrice(input: string, unit: string): number | undefined {
  const { value } = readPositive(input)
  const factor = PRICE_UNITS[unit]
  return value === undefined || factor === undefined ? undefined : value * factor
}

/** Zahl aus einem Feld: leer = undefined, error = keine gültige Zahl > 0 */
function readPositive(input: string): { value: number | undefined; error: boolean } {
  if (input.trim() === '') return { value: undefined, error: false }
  const value = parseDecimal(input)
  return value === undefined || value <= 0 ? { value: undefined, error: true } : { value, error: false }
}

/** Wie readPositive, aber umgerechnet von der gewählten Einheit in die Rechen-Einheit */
export function readIn(input: string, unit: string, target: string): number | undefined {
  const { value } = readPositive(input)
  return value === undefined ? undefined : unit === target ? value : math.unit(value, unit).toNumber(target)
}

/** Text mit Komma für ein Eingabefeld */
const fieldText = (value: number) => String(value).replace('.', ',')

function Source({ tool, refValue }: { tool: PipeHeatLossTool; refValue: PipeHeatLossRef | undefined }) {
  if (!refValue) return null
  return <p className="mt-1 text-sm text-muted">Quelle: {pipeHeatLossRefText(tool, refValue)}</p>
}

/** Zahlenfeld mit Einheiten-Auswahl wie im Formelrechner; mainUnit ist die Rechen-Einheit */
function NumberField({
  id,
  label,
  mainUnit,
  unit,
  onUnitChange,
  units,
  value,
  onChange,
  placeholder,
  prefilled = false,
}: {
  id: string
  label: string
  mainUnit: string
  unit: string
  onUnitChange: (unit: string) => void
  /** Eigene Einheiten-Liste statt der mathjs-Alternativen, z. B. für Preise */
  units?: string[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Vorgabewert aus dem Inhalt steht noch unverändert im Feld: gelb */
  prefilled?: boolean
}) {
  const { error } = readPositive(value)
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
        <span className="sr-only"> in {formatAnyUnit(unit)}</span>
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          aria-invalid={error}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldBase} w-28 ${prefillText(prefilled)} ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
        />
        <UnitSelect
          id={`${id}-unit`}
          label={`Einheit für ${label}`}
          units={units ?? alternativeUnits(mainUnit)}
          value={unit}
          onChange={onUnitChange}
        />
      </div>
    </div>
  )
}

interface ThicknessRow {
  key: string
  value: string
  unit: string
}

const ORIENTATIONS: { key: PipeOrientation; label: string }[] = [
  { key: 'horizontal', label: 'Waagrecht' },
  { key: 'vertical', label: 'Senkrecht' },
]

/** Emissionsgrad mit so vielen Stellen wie in der Quelle (z. B. 0,9 / 0,26 / 0,725) */
const emissivityText = (value: number) => String(value).replace('.', ',')

const watts = (value: number) => `${formatNumber(value, value < 100 ? 1 : 0)} W`
const perMeter = (value: number) => `${formatNumber(value, value < 100 ? 1 : 0)} W/m`

interface Variant {
  key: string
  label: string
  thickness: number
  result: PipeHeatLossResult
}

/** Wärmeverlust einer Rohrleitung ohne Dämmung im Vergleich zu mehreren Dämmstärken */
export function PipeHeatLossComparison({ tool }: { tool: PipeHeatLossTool }) {
  const idPrefix = useId()
  // Ausdrücke der verwiesenen Formeln aus der Formelsammlung einsetzen
  const model = useMemo(() => resolvePipeHeatLossModel(tool.model, content.formulas), [tool.model])
  const firstSeries = tool.pipeSeries.find((series) => series.key === tool.defaultSeries) ?? tool.pipeSeries[0]!
  const firstMaterial = tool.insulationMaterials.find((material) => material.key === tool.defaultInsulation) ?? tool.insulationMaterials[0]!

  const [seriesKey, setSeriesKey] = useScopedState('seriesKey', firstSeries.key)
  const [size, setSize] = useScopedState('size', firstSeries.defaultSize)
  const [customDiameter, setCustomDiameter] = useScopedState('customDiameter', '')
  const [diameterUnit, setDiameterUnit] = useScopedState('diameterUnit', DIAMETER)
  const [orientation, setOrientation] = useScopedState<PipeOrientation>('orientation', 'horizontal')
  const [medium, setMedium] = useScopedState('medium', tool.inputs.medium.default)
  const [ambient, setAmbient] = useScopedState('ambient', tool.inputs.ambient.default)
  const [bareKey, setBareKey] = useScopedState('bareKey', tool.bareSurfaces[0]!.key)
  const [materialKey, setMaterialKey] = useScopedState('materialKey', firstMaterial.key)
  const [lambdaText, setLambdaText] = useScopedState('lambdaText', fieldText(firstMaterial.lambda))
  const [lambdaUnit, setLambdaUnit] = useScopedState('lambdaUnit', LAMBDA)
  const [insulationSurfaceKey, setInsulationSurfaceKey] = useScopedState('insulationSurfaceKey', tool.defaultInsulationSurface)
  const [thicknesses, setThicknesses] = useScopedState<ThicknessRow[]>('thicknesses', () =>
    tool.defaultThicknesses.map((value, index) => ({ key: `t${index}`, value: fieldText(value), unit: THICKNESS })),
  )
  const [nextKey, setNextKey] = useScopedState('nextKey', tool.defaultThicknesses.length)
  const [length, setLength] = useScopedState('length', '')
  const [lengthUnit, setLengthUnit] = useScopedState('lengthUnit', LENGTH)
  const [hours, setHours] = useScopedState('hours', '')
  const [hoursUnit, setHoursUnit] = useScopedState('hoursUnit', HOURS)
  const [price, setPrice] = useScopedState('price', '')
  const [priceUnit, setPriceUnit] = useScopedState('priceUnit', PRICE)

  const series = tool.pipeSeries.find((candidate) => candidate.key === seriesKey) ?? firstSeries
  const bareSurface = tool.bareSurfaces.find((surface) => surface.key === bareKey) ?? tool.bareSurfaces[0]!
  const material = tool.insulationMaterials.find((candidate) => candidate.key === materialKey) ?? firstMaterial
  const insulationSurface =
    tool.insulationSurfaces.find((surface) => surface.key === insulationSurfaceKey) ?? tool.insulationSurfaces[0]!

  const pipeDiameter =
    size === CUSTOM_SIZE
      ? readIn(customDiameter, diameterUnit, DIAMETER)
      : series.sizes.find((candidate) => candidate.label === size)?.outerDiameter
  const lambda = readIn(lambdaText, lambdaUnit, LAMBDA)
  /** Vorbelegte Dämmstärke aus dem Inhalt, noch unverändert */
  const isDefaultThickness = (row: ThicknessRow) => {
    const index = tool.defaultThicknesses.findIndex((_, position) => `t${position}` === row.key)
    return index >= 0 && row.unit === THICKNESS && row.value === fieldText(tool.defaultThicknesses[index]!)
  }
  const lengthM = readIn(length, lengthUnit, LENGTH)
  const hoursPerYear = readIn(hours, hoursUnit, HOURS)
  const pricePerKwh = readPrice(price, priceUnit)

  const selectSeries = (key: string) => {
    const next = tool.pipeSeries.find((candidate) => candidate.key === key) ?? firstSeries
    setSeriesKey(next.key)
    setSize(next.defaultSize)
  }
  const selectMaterial = (key: string) => {
    const next = tool.insulationMaterials.find((candidate) => candidate.key === key) ?? firstMaterial
    setMaterialKey(next.key)
    setLambdaText(fieldText(next.lambda))
    setLambdaUnit(LAMBDA)
  }
  const updateThickness = (key: string, change: Partial<ThicknessRow>) =>
    setThicknesses((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row)))
  const addThickness = () => {
    setThicknesses((rows) => [...rows, { key: `t${nextKey}`, value: '', unit: THICKNESS }])
    setNextKey((key) => key + 1)
  }
  const removeThickness = (key: string) => setThicknesses((rows) => rows.filter((row) => row.key !== key))

  const warmer = medium > ambient
  const variants: Variant[] = []
  if (pipeDiameter !== undefined && warmer) {
    const base = { pipeDiameter, medium, ambient, orientation }
    variants.push({
      key: 'bare',
      label: 'Ungedämmt',
      thickness: 0,
      result: pipeHeatLoss(model, { ...base, emissivity: bareSurface.emissivity, thickness: 0 }),
    })
    if (lambda !== undefined) {
      const seen = new Set<number>()
      for (const row of thicknesses) {
        const thickness = readIn(row.value, row.unit, THICKNESS)
        if (thickness === undefined || seen.has(thickness)) continue
        seen.add(thickness)
        variants.push({
          key: row.key,
          label: `${formatNumber(thickness, Number.isInteger(thickness) ? 0 : 1)} mm Dämmung`,
          thickness,
          result: pipeHeatLoss(model, { ...base, emissivity: insulationSurface.emissivity, thickness, lambda }),
        })
      }
    }
    variants.sort((a, b) => a.thickness - b.thickness)
  }
  const bare = variants[0]
  const outsideValidity = variants.some((variant) => variant.result.outsideValidity)

  return (
    <>
      <section className="mt-6" aria-labelledby={`${idPrefix}-pipe`}>
        <h2 id={`${idPrefix}-pipe`} className="text-xl font-bold">
          Rohrleitung
        </h2>
        <SelectionBar
          bar={{ key: 'series', name: 'Rohr', options: tool.pipeSeries.map((candidate) => ({ key: candidate.key, label: candidate.label, note: '' })) }}
          selected={series.key}
          onSelect={selectSeries}
        />
        <div className="mt-3">
          <label htmlFor={`${idPrefix}-size`} className="block font-semibold">
            Abmessung (Außendurchmesser)
          </label>
          <select
            id={`${idPrefix}-size`}
            value={size}
            onChange={(event) => setSize(event.target.value)}
            className={`${fieldBase} mt-1 w-full max-w-xs`}
          >
            {series.sizes.map((candidate) => (
              <option key={candidate.label} value={candidate.label}>
                {pipeSizeText(series, candidate)}
              </option>
            ))}
            <option value={CUSTOM_SIZE}>Eigener Durchmesser</option>
          </select>
          <Source tool={tool} refValue={series.ref} />
          {series.inchRef && <Source tool={tool} refValue={series.inchRef} />}
        </div>
        {size === CUSTOM_SIZE && (
          <div className="mt-3">
            <NumberField
              id={`${idPrefix}-diameter`}
              label="Außendurchmesser des Rohres"
              mainUnit={DIAMETER}
              unit={diameterUnit}
              onUnitChange={setDiameterUnit}
              value={customDiameter}
              onChange={setCustomDiameter}
            />
          </div>
        )}
        <SelectionBar
          bar={{ key: 'orientation', name: 'Verlegung', options: ORIENTATIONS.map((candidate) => ({ ...candidate, note: '' })) }}
          selected={orientation}
          onSelect={(key) => setOrientation(key as PipeOrientation)}
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Stepper {...tool.inputs.medium} value={medium} onChange={setMedium} />
          <Stepper {...tool.inputs.ambient} value={ambient} onChange={setAmbient} />
        </div>
        <SelectionBar
          bar={{
            key: 'bareSurface',
            name: 'Oberfläche des Rohres',
            options: tool.bareSurfaces.map((surface) => ({ key: surface.key, label: surface.label, note: '' })),
          }}
          selected={bareSurface.key}
          onSelect={setBareKey}
          wrap
        />
        <p className="mt-2 text-base">
          Emissionsgrad ε = {emissivityText(bareSurface.emissivity)}
          {bareSurface.note && ` (${bareSurface.note})`}
        </p>
        <Source tool={tool} refValue={bareSurface.ref} />
      </section>

      <section className="mt-6" aria-labelledby={`${idPrefix}-insulation`}>
        <h2 id={`${idPrefix}-insulation`} className="text-xl font-bold">
          Dämmung
        </h2>
        <SelectionBar
          bar={{
            key: 'material',
            name: 'Dämmstoff',
            options: tool.insulationMaterials.map((candidate) => ({ key: candidate.key, label: candidate.label, note: '' })),
          }}
          selected={material.key}
          onSelect={selectMaterial}
          wrap
        />
        {material.note && <p className="mt-2 text-base">{material.note}</p>}
        <Source tool={tool} refValue={material.ref} />
        <div className="mt-3">
          <NumberField
            id={`${idPrefix}-lambda`}
            label="Wärmeleitfähigkeit λ (aus dem Datenblatt änderbar)"
            mainUnit={LAMBDA}
            unit={lambdaUnit}
            onUnitChange={setLambdaUnit}
            value={lambdaText}
            onChange={setLambdaText}
            prefilled={lambdaText === fieldText(material.lambda) && lambdaUnit === LAMBDA}
          />
        </div>
        <SelectionBar
          bar={{
            key: 'insulationSurface',
            name: 'Oberfläche der Dämmung',
            options: tool.insulationSurfaces.map((surface) => ({ key: surface.key, label: surface.label, note: '' })),
          }}
          selected={insulationSurface.key}
          onSelect={setInsulationSurfaceKey}
          wrap
        />
        <p className="mt-2 text-base">Emissionsgrad ε = {emissivityText(insulationSurface.emissivity)}</p>
        <Source tool={tool} refValue={insulationSurface.ref} />

        <h3 className="mt-4 font-semibold">Dämmstärken zum Vergleich</h3>
        <ul className="mt-2 space-y-2">
          {thicknesses.map((row, index) => (
            <li key={row.key} className="flex items-end gap-2">
              <NumberField
                id={`${idPrefix}-${row.key}`}
                label={`Dämmstärke ${index + 1}`}
                mainUnit={THICKNESS}
                unit={row.unit}
                onUnitChange={(unit) => updateThickness(row.key, { unit })}
                value={row.value}
                onChange={(value) => updateThickness(row.key, { value })}
                prefilled={isDefaultThickness(row)}
              />
              <button
                type="button"
                aria-label={`Dämmstärke ${index + 1} entfernen`}
                onClick={() => removeThickness(row.key)}
                className={removeButton}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={addThickness} className={`${secondaryButton} mt-3`}>
          + Dämmstärke
        </button>
      </section>

      <section className="mt-6" aria-labelledby={`${idPrefix}-extra`}>
        <h2 id={`${idPrefix}-extra`} className="flex items-baseline text-xl font-bold">
          Hochrechnen
          <OptionalTag />
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <NumberField
            id={`${idPrefix}-length`}
            label="Leitungslänge"
            mainUnit={LENGTH}
            unit={lengthUnit}
            onUnitChange={setLengthUnit}
            value={length}
            onChange={setLength}
          />
          <NumberField
            id={`${idPrefix}-hours`}
            label="Betriebsstunden pro Jahr"
            mainUnit={HOURS}
            unit={hoursUnit}
            onUnitChange={setHoursUnit}
            value={hours}
            onChange={setHours}
          />
          <NumberField
            id={`${idPrefix}-price`}
            label="Wärmepreis"
            mainUnit={PRICE}
            unit={priceUnit}
            onUnitChange={setPriceUnit}
            units={Object.keys(PRICE_UNITS)}
            value={price}
            onChange={setPrice}
          />
        </div>
      </section>

      <section className="mt-6" aria-labelledby={`${idPrefix}-result`}>
        <h2 id={`${idPrefix}-result`} className="text-xl font-bold">
          Vergleich
        </h2>
        <div aria-live="polite">
          {!warmer ? (
            <p className={warning}>Die Temperatur des Mediums muss über der Raumluft liegen.</p>
          ) : pipeDiameter === undefined ? (
            <p className="mt-3 text-base text-muted">Außendurchmesser des Rohres eingeben.</p>
          ) : (
            <>
              {lambda === undefined && <p className={warning}>Wärmeleitfähigkeit der Dämmung eingeben.</p>}
              <ul className="mt-3 space-y-3">
                {variants.map((variant) => (
                  <VariantCard
                    key={variant.key}
                    variant={variant}
                    bare={bare}
                    lengthM={lengthM}
                    hoursPerYear={hoursPerYear}
                    pricePerKwh={pricePerKwh}
                  />
                ))}
              </ul>
              {outsideValidity && (
                <p className={warning}>
                  Außerhalb des Gültigkeitsbereichs der Konvektionsformeln (Mittel aus Oberflächen- und Lufttemperatur{' '}
                  {formatNumber(tool.model.convection.meanMin, 0)} °C bis {formatNumber(tool.model.convection.meanMax, 0)} °C). Das
                  Ergebnis ist nur grob.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="mt-6">
        <details className={card}>
          <summary className="min-h-10 cursor-pointer py-2 font-semibold">Rechenweg</summary>
          <ul className="mt-2 space-y-3">
            {(
              [
                ['Dämmschicht', model.insulationResistance],
                ['Oberfläche', model.surfaceResistance],
                ['Wärmeverlust gedämmt', model.heatLoss],
                ['Wärmeverlust ungedämmt', model.bareHeatLoss],
                ['Oberflächentemperatur', model.surfaceTemperature],
                ['Strahlung', model.radiation],
              ] as const
            ).map(([title, formula]) => (
              <li key={title}>
                <p className="font-semibold">{title}</p>
                <p className="font-mono text-sm">{formula.expression}</p>
                <p className="text-sm">{formula.text}</p>
                <Source tool={tool} refValue={formula.ref} />
                {'formula' in formula && (
                  <Link to={formulaPath(formula.formula)} className="mt-1 inline-flex min-h-10 items-center text-base font-semibold underline">
                    Im Formelrechner öffnen
                  </Link>
                )}
              </li>
            ))}
            <li>
              <p className="font-semibold">Konvektion</p>
              <p className="font-mono text-sm">waagrecht laminar: {tool.model.convection.horizontalLaminar}</p>
              <p className="font-mono text-sm">waagrecht turbulent: {tool.model.convection.horizontalTurbulent}</p>
              <p className="font-mono text-sm">senkrecht: {tool.model.convection.vertical}</p>
              <p className="text-sm">{tool.model.convection.text}</p>
              <Source tool={tool} refValue={tool.model.convection.ref} />
            </li>
          </ul>
        </details>
      </section>

      {tool.infos.map((info) => (
        <section key={info.title} className="mt-6">
          <h2 className="text-xl font-bold">{info.title}</h2>
          <p className="mt-2 text-base">{info.text}</p>
          <Source tool={tool} refValue={info.ref} />
        </section>
      ))}

      <section className="mt-6">
        <h2 className="text-xl font-bold">Quellen</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {tool.sources.map((source) => (
            <li key={source.key}>{source.source}</li>
          ))}
        </ul>
      </section>

      <div className="mt-6 text-base text-muted">
        <RichText text={tool.closingNote} />
      </div>
    </>
  )
}

function VariantCard({
  variant,
  bare,
  lengthM,
  hoursPerYear,
  pricePerKwh,
}: {
  variant: Variant
  bare: Variant | undefined
  lengthM: number | undefined
  hoursPerYear: number | undefined
  pricePerKwh: number | undefined
}) {
  const { result } = variant
  const share = bare && bare.result.heatLoss > 0 ? result.heatLoss / bare.result.heatLoss : 1
  const saving = 1 - share
  const total = lengthM === undefined ? undefined : result.heatLoss * lengthM
  // Ohne Länge wird je Meter hochgerechnet
  const energy = hoursPerYear === undefined ? undefined : (result.heatLoss * (lengthM ?? 1) * hoursPerYear) / 1000
  const cost = energy === undefined || pricePerKwh === undefined ? undefined : (energy * pricePerKwh) / 100
  return (
    <li className={variant.thickness === 0 ? rowCard : `${rowCard} border-accent`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold">{variant.label}</p>
        <p className="text-2xl font-bold">{perMeter(result.heatLoss)}</p>
      </div>
      <div className="mt-2 h-4 w-full overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(1, Math.min(100, share * 100))}%` }} />
      </div>
      {variant.thickness > 0 && (
        <p className="mt-2 text-base font-bold text-accent">
          Einsparung gegenüber ungedämmt: {formatNumber(saving * 100, 0)} %
        </p>
      )}
      <ul className="mt-2 space-y-0.5 text-base">
        <li>Oberflächentemperatur: ≈ {formatNumber(result.surface, 1)} °C</li>
        {variant.thickness > 0 && <li>Außendurchmesser mit Dämmung: {formatNumber(result.outerDiameter, 1)} mm</li>}
        {total !== undefined && <li>Ganze Leitung: {watts(total)}</li>}
        {energy !== undefined && (
          <li>
            Pro Jahr{lengthM === undefined ? ' und Meter' : ''}: {formatNumber(energy, energy < 100 ? 1 : 0)} kWh
            {cost !== undefined && ` ≈ ${formatNumber(cost, 2)} €`}
          </li>
        )}
      </ul>
    </li>
  )
}
