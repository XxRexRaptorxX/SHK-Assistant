import { useId, useState } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { primaryButton, secondaryButton } from '../../components/buttons'
import { fieldBase } from '../../components/surfaces'
import { UnitSelect } from '../formulas/Calculator'
import { alternativeUnits } from '../units/alternatives'
import { SelectionBar } from './ChoiceLookup'
import { customDeviceErrors, customMethod, emptyCustomRow, type CustomBendDevice, type CustomBendRow } from './pipeBendDevices'
import { methodAngles, type BendAngle, type PipeBendTool } from './pipeBendTool'

const LENGTH_UNITS = alternativeUnits('mm')
const card = 'mt-3 rounded-2xl border-2 border-line bg-surface p-3'
const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

function NumberInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  optional = false,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Freiwillige Eingabe: „optional“ rechts in der Beschriftungszeile */
  optional?: boolean
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline text-sm font-semibold">
        {label}
        {optional && <OptionalTag />}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldBase} mt-1 w-full`}
      />
    </div>
  )
}

/** Eigenes Biegegerät anlegen oder bearbeiten: Name, Verfahren und je Durchmesser die Werte aus der Geräteanleitung */
export function PipeBendEditor({
  tool,
  initial,
  isNew,
  onSave,
  onCancel,
}: {
  tool: PipeBendTool
  initial: CustomBendDevice
  isNew: boolean
  onSave: (device: CustomBendDevice) => void
  onCancel: () => void
}) {
  const id = useId()
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const method = tool.methods.find((candidate) => candidate.key === draft.method) ?? tool.methods[0]!
  // Eigene Geräte: alle gängigen Winkel, Gesamtlänge nur wo die Quelle des Verfahrens sie nennt
  const angles = methodAngles(customMethod(method))
  const errors = customDeviceErrors(draft, method)

  const updateRow = (rowId: string, change: (row: CustomBendRow) => CustomBendRow) =>
    setDraft({ ...draft, rows: draft.rows.map((row) => (row.id === rowId ? change(row) : row)) })
  const setAngleValue = (rowId: string, field: 'setback' | 'reduction', angle: BendAngle, value: string) =>
    updateRow(rowId, (row) => ({ ...row, [field]: { ...row[field], [angle]: value } }))

  const save = () => {
    setTried(true)
    if (errors.length === 0) onSave({ ...draft, name: draft.name.trim() })
  }

  return (
    <section className="mt-4 rounded-2xl border-2 border-accent bg-surface p-4" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="text-xl font-bold">
        {isNew ? 'Eigenes Gerät anlegen' : 'Eigenes Gerät bearbeiten'}
      </h3>
      <p className="mt-1 text-sm text-muted">
        Biegeradius, Rückmaß und Mindermaß stehen in der Biegetabelle der Anleitung des Biegegeräts. Eigene Geräte bleiben
        nur in diesem Browser gespeichert.
      </p>

      <div className="mt-4">
        <label htmlFor={`${id}-name`} className="block font-semibold">
          Name
        </label>
        <input
          id={`${id}-name`}
          type="text"
          autoComplete="off"
          placeholder="z. B. Handbieger Werkstatt"
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          className={`${fieldBase} mt-1 w-full`}
        />
      </div>

      <SelectionBar
        bar={{
          key: 'method',
          name: 'Verfahren',
          options: tool.methods.map((candidate) => ({ key: candidate.key, label: candidate.label, note: candidate.resultLabel })),
        }}
        selected={method.key}
        onSelect={(key) => setDraft({ ...draft, method: key })}
      />
      <p className="mt-1 text-sm text-muted">{method.instruction}</p>

      <div className="mt-4 flex items-center gap-2">
        <label htmlFor={`${id}-unit`} className="font-semibold">
          Maße in
        </label>
        <UnitSelect
          id={`${id}-unit`}
          label="Einheit aller Maße des Geräts"
          units={LENGTH_UNITS}
          value={draft.unit}
          onChange={(unit) => setDraft({ ...draft, unit })}
        />
      </div>

      {draft.rows.map((row, index) => (
        <div key={row.id} className={card}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">Durchmesser {index + 1}</p>
            <button
              type="button"
              className={secondaryButton}
              aria-label={`Durchmesser ${index + 1} entfernen`}
              disabled={draft.rows.length === 1}
              onClick={() => setDraft({ ...draft, rows: draft.rows.filter((candidate) => candidate.id !== row.id) })}
            >
              Entfernen
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <NumberInput
              id={`${id}-${row.id}-d`}
              label="Rohr-Ø (außen)"
              value={row.d}
              onChange={(value) => updateRow(row.id, (current) => ({ ...current, d: value }))}
            />
            <NumberInput
              id={`${id}-${row.id}-r`}
              label="Biegeradius R"
              optional
              value={row.radius}
              onChange={(value) => updateRow(row.id, (current) => ({ ...current, radius: value }))}
            />
          </div>
          {angles.map((angle) => {
            const rule = method.total[angle]
            const withReduction = rule === 'minusReduction' || rule === 'plusReduction'
            if (!method.usesSetback && !withReduction) return null
            return (
              <fieldset key={angle} className="mt-3">
                <legend className="font-semibold">{angle}°</legend>
                <div className="grid grid-cols-2 gap-2">
                  {method.usesSetback && (
                    <NumberInput
                      id={`${id}-${row.id}-lr${angle}`}
                      label={`${method.setbackLabel} ${angle}°`}
                      placeholder="leer = gibt es nicht"
                      value={row.setback[angle] ?? ''}
                      onChange={(value) => setAngleValue(row.id, 'setback', angle, value)}
                    />
                  )}
                  {withReduction && (
                    <NumberInput
                      id={`${id}-${row.id}-lm${angle}`}
                      label={`Mindermaß LM ${angle}°`}
                      optional
                      value={row.reduction[angle] ?? ''}
                      onChange={(value) => setAngleValue(row.id, 'reduction', angle, value)}
                    />
                  )}
                </div>
              </fieldset>
            )
          })}
        </div>
      ))}

      <button
        type="button"
        className={`${secondaryButton} mt-3 w-full`}
        onClick={() => setDraft({ ...draft, rows: [...draft.rows, emptyCustomRow()] })}
      >
        Durchmesser hinzufügen
      </button>

      {tried && errors.length > 0 && (
        <ul role="alert" className={`${warning} list-disc space-y-1 pl-8`}>
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex gap-2">
        <button type="button" className={`${primaryButton} flex-1`} onClick={save}>
          Speichern
        </button>
        <button type="button" className={`${secondaryButton} flex-1`} onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </section>
  )
}
