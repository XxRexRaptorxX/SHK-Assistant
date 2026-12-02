import { useId } from 'react'
import { RichText } from '../../components/RichText'
import { formatResult } from '../../lib/number'
import { formatAnyUnit } from '../units/labels'
import { evaluateFormula, exampleInputs } from './engine'
import { constantSubstitution, FormulaMath, plainSymbol, quantitySubstitution, type Substitution } from './FormulaMath'
import type { FormulaEntry } from './schema'
import { renderSymbol } from './SymbolText'

/**
 * Eingeklappter Block unter dem Ergebnis: Rechenweg in Worten, ein Rechenbeispiel und was das
 * Ergebnis aussagt. Das Rechenbeispiel entsteht aus dem ersten Testbeispiel (vom Build geprüft).
 */
export function FormulaExplanation({ formula }: { formula: FormulaEntry }) {
  const idPrefix = useId()
  const explanation = formula.explanation
  if (!explanation) return null
  const example = workedExample(formula)
  return (
    <details className="group mt-4 rounded-2xl border-2 border-line bg-surface px-4 print:hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 py-2 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        So funktioniert die Formel
        <span aria-hidden="true" className="ml-auto text-xl transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="space-y-5 pb-4">
        <section aria-labelledby={`${idPrefix}-working`}>
          <h3 id={`${idPrefix}-working`} className="font-bold">
            Rechenweg
          </h3>
          <div className="mt-1">
            <RichText text={explanation.working} renderText={renderSymbol} />
          </div>
        </section>
        {example && (
          <section aria-labelledby={`${idPrefix}-example`}>
            <h3 id={`${idPrefix}-example`} className="font-bold">
              Rechenbeispiel
            </h3>
            <p className="mt-1 text-muted">Mit den Werten des Testbeispiels dieser Formel, in den Einheiten der Formel:</p>
            <p className="mt-2 overflow-x-auto py-1 text-xl">
              {example.resultLabel} = <FormulaMath formula={formula} substitutions={example.substitutions} plain /> ={' '}
              <strong className="whitespace-nowrap">
                {example.result}
                {example.unit && ` ${example.unit}`}
              </strong>
            </p>
          </section>
        )}
        <section aria-labelledby={`${idPrefix}-meaning`}>
          <h3 id={`${idPrefix}-meaning`} className="font-bold">
            Was das Ergebnis aussagt
          </h3>
          <div className="mt-1">
            <RichText text={explanation.meaning} renderText={renderSymbol} />
          </div>
        </section>
      </div>
    </details>
  )
}

/** Erstes Testbeispiel als eingesetzte Werte samt Ergebnis; undefined, wenn es keins gibt oder es nicht rechnet */
function workedExample(formula: FormulaEntry) {
  const example = formula.examples[0]
  const result = formula.result
  if (!example || !result || formula.expression === '') return undefined
  try {
    const inputs = exampleInputs(formula, example)
    const substitutions = new Map<string, Substitution>()
    for (const constant of formula.constants) {
      const substitution = constantSubstitution(constant.value)
      if (substitution) substitutions.set(constant.symbol, substitution)
    }
    for (const variable of formula.variables) {
      const input = inputs[variable.symbol]
      if (input) substitutions.set(variable.symbol, quantitySubstitution(input.value, variable.unit))
    }
    const value = evaluateFormula(formula, inputs)
    return {
      resultLabel: renderSymbol(plainSymbol(result.label ?? result.symbol)),
      substitutions,
      result: formatResult(value, result.decimals),
      unit: result.unit ? formatAnyUnit(result.unit) : (result.unitLabel ?? ''),
    }
  } catch {
    return undefined
  }
}
