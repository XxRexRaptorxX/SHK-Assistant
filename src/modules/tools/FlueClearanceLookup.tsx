import { useId } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { useScopedState } from '../../lib/sessionState'
import { fieldBase } from '../../components/surfaces'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { formatAnyUnit } from '../units/labels'
import { SelectionBar } from './ChoiceLookup'
import { OptionList } from './FlueTypeLookup'
import {
  componentsFor,
  flueClearanceRefText,
  flueClearanceResult,
  type FlueClearanceRule,
  type FlueClearanceTool,
} from './flueClearanceTool'

/** Rechen-Einheit der Abgastemperatur, wie im Regelwerk */
const TEMPERATURE_UNIT = 'degC'
const TEMPERATURE_UNITS = alternativeUnits(TEMPERATURE_UNIT, ['degF', 'K'])

const resultCard = 'mt-6 rounded-2xl border-2 border-accent bg-surface p-4'
const ruleCard = 'rounded-2xl border-2 border-line bg-surface p-3'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

/** Eingabe in °C: leer = undefined, error = keine gültige Zahl */
export function readFlueTemperature(input: string, unit: string): { celsius: number | undefined; error: boolean } {
  if (input.trim() === '') return { celsius: undefined, error: false }
  const value = parseDecimal(input)
  if (value === undefined) return { celsius: undefined, error: true }
  return { celsius: unit === TEMPERATURE_UNIT ? value : math.unit(value, unit).toNumber(TEMPERATURE_UNIT), error: false }
}

function RuleCard({ tool, rule, muted = false }: { tool: FlueClearanceTool; rule: FlueClearanceRule; muted?: boolean }) {
  return (
    <li className={`${ruleCard} ${muted ? 'opacity-70' : ''}`}>
      <p className="text-2xl font-bold">{rule.value}</p>
      {rule.condition && <p className="mt-1 text-base">{rule.condition}</p>}
      {rule.maxFlueTemperature !== undefined && (
        <p className="mt-1 text-sm font-semibold">
          Nur bis {formatNumber(rule.maxFlueTemperature, 0)} °C Abgastemperatur bei Nennleistung
        </p>
      )}
      {rule.note && <p className="mt-1 text-base">{rule.note}</p>}
      <p className="mt-1 text-sm text-muted">Quelle: {flueClearanceRefText(tool, rule.ref)}</p>
    </li>
  )
}

/** Abstände von Feuerstätten und Abgasanlagen zu Bauteilen nachschlagen */
export function FlueClearanceLookup({
  tool,
  initialRegulation,
  initialObject,
  initialComponent,
  initialTemperature = '',
  initialUnit = TEMPERATURE_UNIT,
}: {
  tool: FlueClearanceTool
  /** key einer Quelle; sonst die erste */
  initialRegulation?: string
  initialObject?: string
  initialComponent?: string
  initialTemperature?: string
  initialUnit?: string
}) {
  const id = useId()
  const [regulation, setRegulation] = useScopedState('regulation', initialRegulation ?? tool.sources[0]!.key)
  const [object, setObject] = useScopedState('object', initialObject ?? tool.objects[0]!.key)
  const [chosenComponent, setComponent] = useScopedState('component', initialComponent)
  const [temperature, setTemperature] = useScopedState('temperature', initialTemperature)
  const [unit, setUnit] = useScopedState('unit', initialUnit)

  const components = componentsFor(tool, regulation, object)
  // Passt das gewählte Bauteil nicht zum Einbau, gilt das erste passende
  const component = components.find((candidate) => candidate.key === chosenComponent) ?? components[0]
  const { celsius, error } = readFlueTemperature(temperature, unit)
  const result = component ? flueClearanceResult(tool, regulation, object, component.key, celsius) : undefined
  const objectLabel = tool.objects.find((candidate) => candidate.key === object)?.label ?? ''

  return (
    <>
      {tool.sources.length > 1 && (
        <SelectionBar
          bar={{
            key: 'regulation',
            name: 'Regelwerk',
            options: tool.sources.map((source) => ({ key: source.key, label: source.label, note: source.edition })),
          }}
          selected={regulation}
          onSelect={setRegulation}
        />
      )}
      <OptionList name="Was wird eingebaut?" options={tool.objects} selected={object} onSelect={setObject} />
      <OptionList
        name="Woran grenzt es?"
        options={components}
        selected={component?.key}
        onSelect={setComponent}
      />

      <div className="mt-6">
        <label htmlFor={id} className="flex items-baseline font-semibold">
          <span>
            {tool.temperature.label}
            <span className="sr-only"> in {formatAnyUnit(unit)}</span>
          </span>
          <OptionalTag />
        </label>
        <p className="text-sm text-muted">{tool.temperature.text}</p>
        <div className="mt-1 flex items-center gap-2">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={temperature}
            aria-invalid={error}
            onChange={(event) => setTemperature(event.target.value)}
            className={`${fieldBase} w-28 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
          />
          <UnitSelect
            id={`${id}-unit`}
            label={`Einheit für ${tool.temperature.label}`}
            units={TEMPERATURE_UNITS}
            value={unit}
            onChange={setUnit}
          />
        </div>
        {error && <p className={warning}>Bitte eine Zahl eingeben.</p>}
      </div>

      {component && result && (
        <article className={resultCard} aria-label="Ergebnis">
          <p className="text-sm font-semibold text-muted">{objectLabel}</p>
          <h3 className="text-xl font-bold">Abstand zu: {component.label}</h3>
          {celsius !== undefined && unit !== TEMPERATURE_UNIT && (
            <p className="mt-1 text-sm text-muted">Abgastemperatur umgerechnet: {formatNumber(celsius, 0)} °C</p>
          )}
          {result.applicable.length > 1 && (
            <p className="mt-2 font-semibold">Einer dieser Wege genügt:</p>
          )}
          {result.applicable.length > 0 ? (
            <ul className="mt-2 grid gap-2">
              {result.applicable.map((rule, index) => (
                <RuleCard key={index} tool={tool} rule={rule} />
              ))}
            </ul>
          ) : (
            <p role="note" className={warning}>
              Für diese Abgastemperatur ist kein Weg hinterlegt. Angaben des Herstellers und die Feuerungsverordnung
              des Bundeslandes prüfen.
            </p>
          )}

          {result.tooHot.length > 0 && (
            <>
              <h4 className="mt-4 text-lg font-bold">Gilt nicht bei dieser Abgastemperatur</h4>
              <ul className="mt-2 grid gap-2">
                {result.tooHot.map((rule, index) => (
                  <RuleCard key={index} tool={tool} rule={rule} muted />
                ))}
              </ul>
            </>
          )}

          {result.notes.length > 0 && (
            <>
              <h4 className="mt-4 text-lg font-bold">Hinweise</h4>
              <ul className="mt-1 list-disc space-y-2 pl-5">
                {result.notes.map((note, index) => (
                  <li key={index} className="text-base">
                    {note.text} <span className="text-sm text-muted">({flueClearanceRefText(tool, note.ref)})</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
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
