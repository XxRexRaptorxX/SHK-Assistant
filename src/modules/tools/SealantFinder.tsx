import { useId } from 'react'
import { ClearInputsButton } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { formatNumber } from '../../lib/number'
import { formatAnyUnit } from '../units/labels'
import { alternativeUnits } from '../units/alternatives'
import { UnitSelect } from '../formulas/Calculator'
import { readFlueTemperature } from './FlueClearanceLookup'
import {
  criterionGroups,
  findSealants,
  temperatureText,
  type SealantCheck,
  type SealantCriterion,
  type SealantMatch,
  type SealantTemperatureRequest,
  type SealantTool,
} from './sealantTool'

/** Rechen-Einheit der Temperatur, wie im Katalog */
const TEMPERATURE_UNIT = 'degC'
const TEMPERATURE_UNITS = alternativeUnits(TEMPERATURE_UNIT, ['degF', 'K'])

const round = (value: number | undefined) => (value === undefined ? undefined : Math.round(value))

const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

/** Anforderung zum An- und Abwählen, mehrere gleichzeitig möglich */
function CriterionToggle({ label, active, onToggle }: { label: string; active: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={`min-h-12 rounded-xl border-2 px-2.5 py-1 text-base font-semibold leading-tight ${
        active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink'
      }`}
    >
      <span aria-hidden="true">{active ? '✓ ' : ''}</span>
      {label}
    </button>
  )
}

/**
 * Gruppe mit vielen Anforderungen als Auswahlliste: Antippen fügt hinzu, gewählte stehen als Chips darunter und
 * lassen sich mit ✕ wieder entfernen. Spart Platz gegenüber einer Schaltfläche je Werkstoff.
 */
function CriterionDropdown({
  id,
  name,
  criteria,
  selected,
  onToggle,
}: {
  id: string
  name: string
  criteria: SealantCriterion[]
  selected: readonly string[]
  onToggle: (key: string) => void
}) {
  const chosen = criteria.filter((criterion) => selected.includes(criterion.key))
  const available = criteria.filter((criterion) => !selected.includes(criterion.key))
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block text-sm font-semibold text-muted">
        {name}
      </label>
      <select
        id={id}
        value=""
        disabled={available.length === 0}
        onChange={(event) => {
          if (event.target.value) onToggle(event.target.value)
        }}
        className={`${fieldBase} mt-1 w-full`}
      >
        <option value="">{chosen.length === 0 ? 'Auswählen …' : 'Weiteren hinzufügen …'}</option>
        {available.map((criterion) => (
          <option key={criterion.key} value={criterion.key}>
            {criterion.label}
          </option>
        ))}
      </select>
      {chosen.length > 0 && (
        <ul aria-label={`Gewählt: ${name}`} className="mt-1.5 flex flex-wrap gap-1.5">
          {chosen.map((criterion) => (
            <li key={criterion.key}>
              <button
                type="button"
                onClick={() => onToggle(criterion.key)}
                aria-label={`${criterion.label} entfernen`}
                className="min-h-12 rounded-xl border-2 border-accent bg-accent px-2.5 py-1 text-base font-semibold leading-tight text-accent-ink"
              >
                {criterion.label} <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const RATING_TEXT = { yes: 'erfüllt', no: 'nicht erfüllt', open: 'keine Angabe' } as const
const RATING_SYMBOL = { yes: '✓', no: '✗', open: '?' } as const

function CheckItem({ check }: { check: SealantCheck }) {
  return (
    <li className="flex gap-2">
      <span
        aria-hidden="true"
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md text-sm font-bold ${
          check.rating === 'yes'
            ? 'bg-accent text-accent-ink'
            : check.rating === 'no'
              ? 'border-2 border-warn-ink bg-warn text-warn-ink'
              : 'bg-raised text-muted'
        }`}
      >
        {RATING_SYMBOL[check.rating]}
      </span>
      <span>
        <span className="font-semibold">{check.label}</span>
        <span className="sr-only">: {RATING_TEXT[check.rating]}</span>
        {check.condition && <span className="block text-sm text-muted">{check.condition}</span>}
      </span>
    </li>
  )
}

/** Festigkeit mit Prüfnorm: Wert fett, Norm aus der Klammer im Inhalt (z. B. „(DIN 53504)“) grau und ohne Klammern */
function StrengthText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\([^)]*\))/).map((part, index) =>
        part.startsWith('(') ? (
          <span key={index} className="whitespace-nowrap font-normal text-muted">
            {part.slice(1, -1)}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

function ProductCard({ tool, match }: { tool: SealantTool; match: SealantMatch }) {
  const { product, checks } = match
  const labelOf = (key: string) => tool.criteria.find((criterion) => criterion.key === key)?.label ?? key
  const temperature = product.temperature
  return (
    <li className="rounded-2xl border-2 border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-bold">
              {tool.manufacturer} {product.designation}
            </span>
            <span className="text-lg font-semibold">{product.name}</span>
          </p>
          <p className="text-sm text-muted">{product.basis}</p>
        </div>
        {product.article && (
          <p className="shrink-0 text-right leading-tight">
            <span className="block text-xs text-muted">Art.-Nr.</span>
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-muted">{product.article}</span>
          </p>
        )}
      </div>

      {checks.length > 0 && <ul className="mt-3 space-y-1.5 text-base">{checks.map((check) => <CheckItem key={check.key} check={check} />)}</ul>}

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-line pt-3 text-base">
        <dt className="text-muted">Temperatur</dt>
        <dd className="font-semibold">
          {temperature ? temperatureText(temperature.min, temperature.max) : 'keine Angabe'}
          {temperature?.peak !== undefined && (
            <span className="block text-sm font-normal text-muted">kurzzeitig bis +{formatNumber(temperature.peak, 0)} °C</span>
          )}
        </dd>
        {product.movement && (
          <>
            <dt className="text-muted">Bewegungsaufnahme</dt>
            <dd className="font-semibold">{product.movement}</dd>
          </>
        )}
        <dt className="text-muted">Festigkeit</dt>
        <dd className="font-semibold">{product.strength ? <StrengthText text={product.strength} /> : 'keine Angabe'}</dd>
        {product.skinTime && (
          <>
            <dt className="text-muted">Hautbildung</dt>
            <dd className="font-semibold">{product.skinTime}</dd>
          </>
        )}
        {product.cureRate && (
          <>
            <dt className="text-muted">Durchhärtung</dt>
            <dd className="font-semibold">
              {product.cureRate}
            </dd>
          </>
        )}
        {product.colors.length > 0 && (
          <>
            <dt className="text-muted">Farben</dt>
            <dd>{product.colors.join(', ')}</dd>
          </>
        )}
      </dl>

      <details className="mt-2 border-t border-line">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold text-accent">Alle Angaben und Hinweise</summary>
        {product.yes.length > 0 && (
          <>
            <p className="font-semibold">Laut Katalog geeignet bzw. vorhanden</p>
            <p className="text-base">{product.yes.map(labelOf).join(', ')}</p>
          </>
        )}
        {product.notes.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-base">
            {product.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
        <p className="pb-2 pt-2 text-xs text-muted">Quelle: {product.source}</p>
      </details>
    </li>
  )
}

function ProductList({ tool, matches }: { tool: SealantTool; matches: SealantMatch[] }) {
  return (
    <ul className="mt-3 space-y-3">
      {matches.map((match) => (
        <ProductCard key={match.product.key} tool={tool} match={match} />
      ))}
    </ul>
  )
}

/** Anforderungen antippen, optional Temperaturbereich: passende Dichtstoffe und Kleber eines Herstellers */
export function SealantFinder({
  tool,
  initialSelected = [],
  initialMin = '',
  initialMax = '',
  initialUnit = TEMPERATURE_UNIT,
}: {
  tool: SealantTool
  /** keys der vorgewählten Anforderungen */
  initialSelected?: string[]
  initialMin?: string
  initialMax?: string
  initialUnit?: string
}) {
  const id = useId()
  const [selected, setSelected] = useScopedState<string[]>('criteria', initialSelected)
  const [minInput, setMin] = useScopedState('temperatureMin', initialMin)
  const [maxInput, setMax] = useScopedState('temperatureMax', initialMax)
  const [unit, setUnit] = useScopedState('unit', initialUnit)

  const low = readFlueTemperature(minInput, unit)
  const high = readFlueTemperature(maxInput, unit)
  const reversed = low.celsius !== undefined && high.celsius !== undefined && low.celsius > high.celsius
  const request: SealantTemperatureRequest =
    low.error || high.error || reversed ? {} : { min: low.celsius, max: high.celsius }
  const result = findSealants(tool, selected, request)
  const filtered = selected.length > 0 || request.min !== undefined || request.max !== undefined

  const toggle = (key: string) =>
    setSelected((current) => (current.includes(key) ? current.filter((value) => value !== key) : [...current, key]))
  const reset = () => {
    setSelected([])
    setMin('')
    setMax('')
    setUnit(TEMPERATURE_UNIT)
  }
  const touched = selected.length > 0 || minInput !== '' || maxInput !== '' || unit !== TEMPERATURE_UNIT
  // Umgerechnete Grenzen anzeigen, wenn nicht in °C eingegeben
  const converted =
    unit !== TEMPERATURE_UNIT && (request.min !== undefined || request.max !== undefined)
      ? temperatureText(round(request.min), round(request.max))
      : ''

  const temperatureField = (
    fieldId: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    error: boolean,
  ) => (
    <div>
      <label htmlFor={fieldId} className="block text-sm font-semibold">
        {label}
        <span className="sr-only"> in {formatAnyUnit(unit)}</span>
      </label>
      <input
        id={fieldId}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        aria-invalid={error}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldBase} mt-1 w-28 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
      />
    </div>
  )

  return (
    <>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Anforderungen</h2>
        <ClearInputsButton onClear={reset} disabled={!touched} />
      </div>

      {criterionGroups(tool).map((group) =>
        tool.dropdownGroups.includes(group.name) ? (
          <CriterionDropdown
            key={group.name}
            id={`${id}-${group.name}`}
            name={group.name}
            criteria={group.criteria}
            selected={selected}
            onToggle={toggle}
          />
        ) : (
          <div key={group.name} className="mt-3">
            <p className="text-sm font-semibold text-muted">{group.name}</p>
            <div role="group" aria-label={group.name} className="mt-1 flex flex-wrap gap-1.5">
              {group.criteria.map((criterion) => (
                <CriterionToggle
                  key={criterion.key}
                  label={criterion.label}
                  active={selected.includes(criterion.key)}
                  onToggle={() => toggle(criterion.key)}
                />
              ))}
            </div>
          </div>
        ),
      )}

      <fieldset className="mt-6">
        <legend className="font-semibold">{tool.temperature.label}</legend>
        {tool.temperature.text && <p className="text-sm text-muted">{tool.temperature.text}</p>}
        <div className="mt-1 flex flex-wrap items-end gap-2">
          {temperatureField(`${id}-min`, 'Tiefste', minInput, setMin, low.error)}
          {temperatureField(`${id}-max`, 'Höchste', maxInput, setMax, high.error)}
          <UnitSelect
            id={`${id}-unit`}
            label={`Einheit für ${tool.temperature.label}`}
            units={TEMPERATURE_UNITS}
            value={unit}
            onChange={setUnit}
          />
        </div>
        {(low.error || high.error) && <p className={warning}>Bitte eine Zahl eingeben.</p>}
        {reversed && <p className={warning}>Die tiefste Temperatur liegt über der höchsten.</p>}
        {converted && <p className="mt-1 text-sm text-muted">Umgerechnet: {converted}</p>}
      </fieldset>

      <section className="mt-8" aria-labelledby={`${id}-matches`}>
        <h2 id={`${id}-matches`} className="text-xl font-bold">
          {filtered ? `Passt laut Katalog (${result.matches.length})` : `Alle Produkte (${result.matches.length})`}
        </h2>
        {result.matches.length > 0 ? (
          <ProductList tool={tool} matches={result.matches} />
        ) : (
          <p className="mt-2 text-base text-muted">Kein Produkt erfüllt laut Katalog alle Anforderungen.</p>
        )}
      </section>

      {result.open.length > 0 && (
        <section className="mt-8" aria-labelledby={`${id}-open`}>
          <h2 id={`${id}-open`} className="text-xl font-bold">
            Nicht alles angegeben ({result.open.length})
          </h2>
          <p className="text-sm text-muted">
            Keine Anforderung verfehlt, aber zu den mit ? markierten sagt der Katalog nichts. Im Datenblatt prüfen.
          </p>
          <ProductList tool={tool} matches={result.open} />
        </section>
      )}

      {result.excluded.length > 0 && (
        <details className="mt-8 rounded-2xl border-2 border-line">
          <summary className="min-h-12 cursor-pointer px-4 py-3 text-lg font-bold">
            Ungeeignet ({result.excluded.length})
          </summary>
          <div className="px-3 pb-3">
            <ProductList tool={tool} matches={result.excluded} />
          </div>
        </details>
      )}

    </>
  )
}
