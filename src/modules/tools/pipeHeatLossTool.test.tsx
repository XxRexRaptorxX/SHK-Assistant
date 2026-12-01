import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PipeHeatLossComparison, readIn, readPrice } from './PipeHeatLoss'
import {
  checkPipeHeatLossTool,
  convectionCoefficient,
  insulatedHeatLoss,
  pipeHeatLoss,
  pipeSizeText,
  radiationCoefficient,
  type PipeHeatLossTool,
} from './pipeHeatLossTool'
import { isPipeHeatLossTool } from './schema'
import { filterTools, toolEntries } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.waermeverlust-rohrleitung')
if (!entry || !isPipeHeatLossTool(entry)) throw new Error('Wärmeverlust-Tool erwartet')
const tool: PipeHeatLossTool = entry
const { model } = tool

describe('Wärmeverlust Rohrleitung: Inhalt', () => {
  it('ist fehlerfrei, öffentlich und als ungeprüft markiert', () => {
    expect(checkPipeHeatLossTool(tool)).toEqual([])
    expect(tool.status).toBe('draft')
    expect(tool.visibility).toBe('public')
    expect(tool.category).toBe('Demonstration')
  })

  it('wird über die Suche gefunden', () => {
    expect(filterTools(toolEntries, 'Dämmstärke').map((candidate) => candidate.id)).toContain(tool.id)
  })
})

// Referenzwerte aus dem Rechenbeispiel der Quelle: klimaaktiv, Leitfaden für Technische Isolierung (2022),
// Kapitel 5.3.8, S. 53–56 (senkrechte Dampfleitung DN 200, 300 °C, Raum 22 °C, 120 mm Mineralwolle)
describe('Wärmeverlust Rohrleitung: Rechenbeispiel der Quelle', () => {
  it('freie Konvektion senkrecht bei Δϑ = 10 K: 3,7487 W/(m²·K)', () => {
    expect(convectionCoefficient(model, 'vertical', 0.4591, 10)).toBeCloseTo(3.7487, 4)
  })

  it('Strahlung bei ε = 0,13, 32 °C / 22 °C: 0,7963 W/(m²·K)', () => {
    // Die Quelle rechnet im Zahlenbeispiel mit 273 statt 273,15 (ihre Formel nennt 273,15): Abweichung ~0,12 %
    const value = radiationCoefficient(model, 0.13, 32, 22)
    expect(Math.abs(value - 0.7963) / 0.7963).toBeLessThan(0.002)
  })

  it('vorläufiger Wärmeverlust mit αₐ = 4,5451: 167,27 W/m', () => {
    const q = insulatedHeatLoss(model, { di: 0.2191, da: 0.4591, lambda: 0.078, alpha: 4.5451, medium: 300, ambient: 22 })
    expect(q).toBeCloseTo(167.27, 1)
  })

  it('ungedämmt DN 200, 80 °C, ε = 0,4: rund 392,41 W/m (Tabelle 24)', () => {
    const result = pipeHeatLoss(model, { pipeDiameter: 219.1, medium: 80, ambient: 22, orientation: 'vertical', emissivity: 0.4, thickness: 0 })
    expect(result.heatLoss).toBeGreaterThan(392.41 * 0.998)
    expect(result.heatLoss).toBeLessThan(392.41 * 1.002)
  })
})

describe('Wärmeverlust Rohrleitung: Rechnung', () => {
  const base = { pipeDiameter: 22, medium: 60, ambient: 15, orientation: 'horizontal' as const }

  it('Iteration: Oberflächentemperatur passt zu Wärmeverlust und Widerständen', () => {
    const result = pipeHeatLoss(model, { ...base, emissivity: 0.9, thickness: 20, lambda: 0.04 })
    const da = result.outerDiameter / 1000
    expect(result.outerDiameter).toBeCloseTo(62, 6)
    // Wärme, die an der Oberfläche abgegeben wird = Wärme durch die Dämmung
    expect(Math.PI * da * result.alpha * (result.surface - 15)).toBeCloseTo(result.heatLoss, 4)
    expect(result.surface).toBeGreaterThan(15)
    expect(result.surface).toBeLessThan(60)
  })

  it('mehr Dämmung = weniger Verlust, alles unter ungedämmt', () => {
    const bare = pipeHeatLoss(model, { ...base, emissivity: 0.725, thickness: 0 }).heatLoss
    const losses = [10, 20, 30, 40].map(
      (thickness) => pipeHeatLoss(model, { ...base, emissivity: 0.9, thickness, lambda: 0.04 }).heatLoss,
    )
    expect(losses[0]).toBeLessThan(bare)
    for (let index = 1; index < losses.length; index++) expect(losses[index]).toBeLessThan(losses[index - 1]!)
  })

  it('waagrecht: laminar bei kleinem Rohr, turbulent bei großem Rohr und großer Differenz', () => {
    expect(convectionCoefficient(model, 'horizontal', 0.022, 45)).toBeCloseTo(1.22 * (45 / 0.022) ** 0.25, 6)
    expect(convectionCoefficient(model, 'horizontal', 1.2, 100)).toBeCloseTo(1.21 * 100 ** (1 / 3), 6)
  })

  it('meldet, wenn die Konvektionsformeln nicht mehr gelten', () => {
    expect(pipeHeatLoss(model, { ...base, emissivity: 0.9, thickness: 0 }).outsideValidity).toBe(false)
    expect(pipeHeatLoss(model, { ...base, medium: 140, emissivity: 0.9, thickness: 0 }).outsideValidity).toBe(true)
  })
})

describe('Wärmeverlust Rohrleitung: Anzeige', () => {
  it('zeigt ungedämmt und die vorbelegten Dämmstärken', () => {
    const html = renderToStaticMarkup(<PipeHeatLossComparison tool={tool} />)
    expect(html).toContain('Ungedämmt')
    for (const thickness of tool.defaultThicknesses) expect(html).toContain(`${thickness} mm Dämmung`)
    expect(html).toContain('W/m')
    expect(html).toContain('Einsparung gegenüber ungedämmt')
  })

  it('Einheiten-Auswahl: Eingaben in cm werden auf mm umgerechnet', () => {
    expect(readIn('2', 'cm', 'mm')).toBeCloseTo(20, 9)
    expect(readIn('2,2', 'cm', 'mm')).toBeCloseTo(22, 9)
    expect(readIn('', 'cm', 'mm')).toBeUndefined()
    const html = renderToStaticMarkup(<PipeHeatLossComparison tool={tool} />)
    expect(html).toContain('Einheit für Dämmstärke 1')
    expect(html).toContain('Einheit für Leitungslänge')
  })

  it('Stahlrohr: Abmessung mit Zoll-Angabe nach der Sikla-Tabelle (DIN EN 10255)', () => {
    const steel = tool.pipeSeries.find((series) => series.key === 'stahl')!
    const inchOf = (diameter: number) => steel.sizes.find((size) => size.outerDiameter === diameter)?.inch
    expect(inchOf(21.3)).toBe('1/2″')
    expect(inchOf(26.9)).toBe('3/4″')
    expect(inchOf(42.4)).toBe('1 1/4″')
    expect(inchOf(168.3)).toBeUndefined()
    // Kupferrohr (DIN EN 1057) wird metrisch bezeichnet: keine Zoll-Angabe
    expect(tool.pipeSeries.find((series) => series.key === 'kupfer')!.sizes.every((size) => !size.inch)).toBe(true)
  })

  it('Text im Auswahlfeld: DN, Zoll und Außendurchmesser bzw. Kupfer-Abmessung', () => {
    const steel = tool.pipeSeries.find((series) => series.key === 'stahl')!
    const copper = tool.pipeSeries.find((series) => series.key === 'kupfer')!
    expect(pipeSizeText(steel, steel.sizes.find((size) => size.label === 'DN 20')!)).toBe('DN 20 · 3/4″ · Ø 26,9 mm')
    expect(pipeSizeText(steel, steel.sizes.find((size) => size.label === 'DN 200')!)).toBe('DN 200 · Ø 219,1 mm')
    expect(pipeSizeText(copper, copper.sizes.find((size) => size.outerDiameter === 22)!)).toBe('22 × 1 mm')
  })

  it('Wärmepreis: €/kWh wird auf ct/kWh umgerechnet', () => {
    expect(readPrice('12', 'ct/kWh')).toBeCloseTo(12, 9)
    expect(readPrice('0,12', '€/kWh')).toBeCloseTo(12, 9)
    expect(readPrice('', '€/kWh')).toBeUndefined()
    const html = renderToStaticMarkup(<PipeHeatLossComparison tool={tool} />)
    expect(html).toContain('Einheit für Wärmepreis')
    expect(html).toContain('€/kWh')
  })
})
