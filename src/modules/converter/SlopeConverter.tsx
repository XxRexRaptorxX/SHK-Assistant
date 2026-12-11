import { useId, type ReactNode } from 'react'
import { useSessionState } from '../../lib/sessionState'
import { formatSignificant, parseDecimal } from '../../lib/number'
import { useSettings } from '../../settings/settings'
import { ResultsTable, Select, ValueInput } from './converterUi'
import { parseFraction, toFraction } from './ratio'
import { formatFraction } from './RatioConverter'
import { ratioToSlope, SLOPE_FORMS, SLOPE_LABELS, slopeToRatio, type SlopeForm } from './slope'
import { aligned, withStacked } from './StackedFraction'

function formatSlope(value: number | undefined, form: SlopeForm): ReactNode {
  if (value === undefined) return aligned('–')
  if (form === 'fraction') return withStacked(formatFraction(value), toFraction(value))
  const text = formatSignificant(value, 5)
  return aligned(form === 'oneTo' ? `1 : ${text}` : text)
}

function hintFor(form: SlopeForm): string {
  switch (form) {
    case 'degree':
      return 'Winkel unter 90°'
    case 'oneTo':
      return 'x ungleich 0'
    case 'decimal':
      return 'Beispiel: 0,02'
    case 'fraction':
      return 'Beispiel: 1/50 oder 3/4'
    default:
      return 'Beispiel: 2,5'
  }
}

interface SlopeConverterProps {
  initialValue?: string
  initialForm?: SlopeForm
  /** Unübliche Formen aus dem Inhalt (rare) */
  rare?: readonly string[]
  /** Für Tests überschreibbar, sonst aus den Einstellungen */
  hideRareUnits?: boolean
}

export function SlopeConverter({ initialValue = '2', initialForm = 'percent', rare = [], hideRareUnits }: SlopeConverterProps) {
  const id = useId()
  const settings = useSettings()
  const hideRare = hideRareUnits ?? settings.hideRareUnits
  const forms = SLOPE_FORMS.filter((f) => !(hideRare && rare.includes(f)))
  const options = forms.map((f) => ({ value: f, label: SLOPE_LABELS[f] }))
  const [raw, setRaw] = useSessionState('converter:slope:value', initialValue)
  const [chosenForm, setForm] = useSessionState<SlopeForm>('converter:slope:form', initialForm)
  const form = forms.includes(chosenForm) ? chosenForm : (forms[0] ?? 'percent')
  const value = form === 'fraction' ? parseFraction(raw) : parseDecimal(raw)
  const ratio = value === undefined ? undefined : slopeToRatio(value, form)
  const invalid = raw.trim() !== '' && ratio === undefined

  return (
    <section className="mt-2" aria-label="Steigung umrechnen">
      <label htmlFor={`${id}-value`} className="block font-semibold">
        Steigung
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-2 [&>input]:flex-1">
        <ValueInput
          id={`${id}-value`}
          value={raw}
          onChange={setRaw}
          invalid={invalid}
          inputMode={form === 'fraction' ? 'text' : 'decimal'}
          hint={hintFor(form)}
        />
        <Select id={`${id}-form`} label="Angabe als" options={options} value={form} onChange={setForm} />
      </div>
      <ResultsTable
        title="Ergebnis"
        rows={
          ratio === undefined
            ? []
            : forms.map((target) => ({
                key: target,
                value: formatSlope(ratioToSlope(ratio, target), target),
                label: SLOPE_LABELS[target],
                highlight: target === form,
              }))
        }
      />
    </section>
  )
}
