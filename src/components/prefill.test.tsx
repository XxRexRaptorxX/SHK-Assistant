import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Calculator } from '../modules/formulas/Calculator'
import { formulaEntries } from '../modules/formulas/formulas'
import { FactorCalculator } from '../modules/tools/FactorCalculator'
import { Stepper } from '../modules/tools/HeatingCurveSimulator'
import { PipeHeatLossComparison } from '../modules/tools/PipeHeatLoss'
import { isFactorTool, isPipeHeatLossTool } from '../modules/tools/schema'
import { toolEntries } from '../modules/tools/tools'
import { ensureCustomUnits } from '../modules/units/customUnits'
import { prefillText } from './surfaces'

ensureCustomUnits()

/** class-Attribut des Eingabefelds mit dieser id-Endung */
const inputClass = (html: string, idSuffix: string) => html.match(new RegExp(`<input id="[^"]*${idSuffix}"[^>]*class="([^"]*)"`))?.[1]

describe('Vorbelegte Werte in Eingabefeldern', () => {
  it('färbt nur vorbelegte Werte gelb', () => {
    expect(prefillText(true)).toBe('text-prefill')
    expect(prefillText(false)).toBe('')
  })

  it('Formelrechner: Faustwert (default) gelb, leere Felder nicht', () => {
    const formula = formulaEntries.find((entry) => entry.id === 'formula.heizungstechnik.mag-vordruck')!
    const html = renderToStaticMarkup(<Calculator formula={formula} />)
    for (const variable of formula.variables) {
      const className = inputClass(html, `-${variable.symbol}`)!
      if (variable.default !== undefined) expect(className, variable.symbol).toContain('text-prefill')
      else expect(className, variable.symbol).not.toContain('text-prefill')
    }
  })

  it('Faktor-Rechner: Vorgabewert gelb, eigene Eingabe nicht', () => {
    const tool = toolEntries.find((entry) => entry.id === 'tool.rohrdaemmung')
    if (!tool || !isFactorTool(tool)) throw new Error('Faktor-Tool erwartet')
    const render = (initialInputs = {}) =>
      renderToStaticMarkup(
        <MemoryRouter>
          <FactorCalculator tool={tool} initialInputs={initialInputs} />
        </MemoryRouter>,
      )
    expect(render()).toContain('text-prefill')
    expect(render({ lambda: '0,05' })).not.toContain('text-prefill')
  })

  it('Wärmeverlust: λ aus dem Dämmstoff und vorbelegte Dämmstärken gelb, Temperaturen als Vorgabe gelb', () => {
    const tool = toolEntries.find((entry) => entry.id === 'tool.waermeverlust-rohrleitung')
    if (!tool || !isPipeHeatLossTool(tool)) throw new Error('Wärmeverlust-Tool erwartet')
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PipeHeatLossComparison tool={tool} />
      </MemoryRouter>,
    )
    expect(inputClass(html, '-lambda')).toContain('text-prefill')
    expect(inputClass(html, '-t0')).toContain('text-prefill')
    expect(html.match(/text-prefill/g)!.length).toBeGreaterThanOrEqual(4)
  })

  it('Stepper: gelb, solange der Vorgabewert eingestellt ist', () => {
    const stepper = (value: number) =>
      renderToStaticMarkup(<Stepper label="Wert" unit="K" value={value} min={0} max={10} step={1} onChange={() => {}} default={5} />)
    expect(stepper(5)).toContain('text-prefill')
    expect(stepper(6)).not.toContain('text-prefill')
  })
})
