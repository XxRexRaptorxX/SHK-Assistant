import { describe, expect, it } from 'vitest'
import { content } from '../../content'
import { formatNumber, formatResult, parseDecimal } from '../../lib/number'
import { formatUnit } from '../../lib/units'
import { asTargetUnit, math } from '../../lib/math'
import { alternativeUnits } from '../units/alternatives'
import {
  builtinConstantsUsed,
  checkFormula,
  evaluateExample,
  evaluateFormula,
  exampleInputs,
  formatExpression,
  NOT_COMPUTABLE,
  rangeError,
} from './engine'
import { ensureCustomUnits } from '../units/customUnits'
import { formulaEntries } from './formulas'
import { formulaCollection, type FormulaEntry } from './schema'
import { presetsFor } from '../materials/materials'

// Rein mathematisches Testgerüst (kein Fachinhalt): Fläche = Länge × Breite
const fixture: FormulaEntry = {
  id: 'formula.test-flaeche',
  visibility: 'public',
  status: 'verified',
  source: 'Test',
  verifiedBy: 'TS',
  verifiedAt: '2026-01-01',
  title: 'Testfläche',
  description: 'Test',
  category: '',
  tags: ['allgemein'],
  variables: [
    { symbol: 'l', name: 'Länge', unit: 'm', units: ['cm'], description: '' },
    { symbol: 'b', name: 'Breite', unit: 'm', units: [], description: '' },
  ],
  constants: [],
  result: { symbol: 'A', name: 'Fläche', unit: 'm^2', units: ['cm^2'], decimals: 2 },
  expression: 'l * b',
  examples: [{ inputs: { l: '200 cm', b: 3 }, expected: '6 m^2', tolerance: 0.001 }],
}

describe('Formel-Engine', () => {
  it('rechnet mit Einheiten und rechnet das Ergebnis um', () => {
    const inputs = { l: { value: 2, unit: 'm' }, b: { value: 3, unit: 'm' } }
    expect(evaluateFormula(fixture, inputs)).toBeCloseTo(6)
    expect(evaluateFormula(fixture, inputs, 'cm^2')).toBeCloseTo(60000)
  })

  it('zeigt die Formel mit Malpunkt und Anzeige-Bezeichnungen', () => {
    const withLabel = { ...fixture, variables: fixture.variables.map((v) => (v.symbol === 'b' ? { ...v, label: 'B' } : v)) }
    expect(formatExpression(withLabel)).toBe('l · B')
  })

  it('zeigt die Kreiszahl als π', () => {
    expect(formatExpression({ ...fixture, expression: 'pi * l^2 / 4' })).toBe('π · l ^ 2 / 4')
  })

  it('schreibt π in allen Formeln als pi, nie als Zahl', () => {
    const numeric = formulaEntries.filter((formula) => /3\.14/.test(formula.expression)).map((formula) => formula.id)
    expect(numeric).toEqual([])
  })

  it('führt Konstanten benannt statt als Kommazahl oder Wurzel aus einer Zahl', () => {
    const unnamed = formulaEntries
      .filter((formula) => /\d\.\d|sqrt\(\s*\d+\s*\)/.test(formula.expression))
      .map((formula) => `${formula.id}: ${formula.expression}`)
    expect(unnamed).toEqual([])
  })

  it('erkennt eingebaute Konstanten wie π in der Formel', () => {
    expect(builtinConstantsUsed({ ...fixture, expression: 'pi * l^2 + b' })).toEqual(['pi'])
    expect(builtinConstantsUsed(fixture)).toEqual([])
  })

  it('zeigt den natürlichen Logarithmus als ln, den Zehnerlogarithmus unverändert', () => {
    expect(formatExpression({ ...fixture, expression: 'log(l / b) + log10(l)' })).toBe('ln(l / b) + log10(l)')
  })

  it('prüft Testbeispiele', () => {
    expect(evaluateExample(fixture, fixture.examples[0]!).ok).toBe(true)
    expect(checkFormula({ ...fixture, examples: [{ ...fixture.examples[0]!, expected: 7 }] })[0]).toMatch(/Testbeispiel 1/)
  })

  it('meldet unbekannte Symbole, Einheiten und unbenutzte Variablen', () => {
    expect(checkFormula({ ...fixture, expression: 'l * x' })).toEqual(
      expect.arrayContaining([expect.stringMatching(/"x"/), expect.stringMatching(/"b" kommt/)]),
    )
    expect(checkFormula({ ...fixture, result: { ...fixture.result!, units: ['kg'] } })[0]).toMatch(/passt nicht/)
    expect(checkFormula({ ...fixture, result: { ...fixture.result!, unit: 'xyz' } })[0]).toMatch(/unbekannte Einheit/)
  })

  it('erlaubt die Höhe per GPS nur bei Längeneinheiten', () => {
    const withLocate = (unit: string, units: string[] = []): FormulaEntry => ({
      ...fixture,
      variables: fixture.variables.map((v) => (v.symbol === 'l' ? { ...v, unit, units, locate: 'altitude' as const } : v)),
      examples: [],
    })
    expect(checkFormula(withLocate('m', ['cm']))).toEqual([])
    expect(checkFormula(withLocate('ft'))).toEqual([])
    expect(checkFormula(withLocate('kg'))).toEqual(expect.arrayContaining([expect.stringMatching(/locate "altitude" braucht eine Längeneinheit/)]))
  })

  it('prüft den erlaubten Bereich von Eingaben (z. B. cos φ zwischen 0 und 1)', () => {
    const cos = { symbol: 'c', name: 'Leistungsfaktor', unit: '', units: [], description: '', min: 0, max: 1 }
    expect(rangeError(cos, 0.85)).toBeUndefined()
    expect(rangeError(cos, 1.2)).toBe('muss zwischen 0 und 1 liegen')
    expect(rangeError({ ...cos, max: undefined }, -1)).toBe('muss mindestens 0 sein')
    const withCos: FormulaEntry = {
      ...fixture,
      variables: [...fixture.variables, cos],
      expression: 'l * b * c',
      examples: [{ inputs: { l: 2, b: 3, c: 1.5 }, expected: 9, tolerance: 0.001 }],
    }
    expect(checkFormula(withCos)).toEqual(['Testbeispiel 1: c muss zwischen 0 und 1 liegen'])
  })

  it('liest und formatiert deutsche Zahlen und Einheiten', () => {
    expect(parseDecimal('12,5')).toBe(12.5)
    expect(parseDecimal('1.234,5')).toBeUndefined()
    expect(parseDecimal('abc')).toBeUndefined()
    expect(formatNumber(1234.5, 2)).toBe('1.234,50')
    expect(formatUnit('kJ/(kg K)')).toBe('kJ/(kg·K)')
    expect(formatUnit('kJ/(kg*K)')).toBe('kJ/(kg·K)')
    expect(formatUnit('ohm*mm^2/m')).toBe('Ω·mm²/m')
    expect(formatUnit('m^3/h')).toBe('m³/h')
    expect(formatUnit('kohm')).toBe('kΩ')
    expect(formatUnit('degC')).toBe('°C')
    expect(['deg', 'grad', 'arcmin', 'arcsec'].map((u) => formatUnit(u))).toEqual(['°', 'gon', '′', '″'])
    expect(formatUnit('N/cm^2')).toBe('N/cm²')
    expect(formatUnit('gradDH', new Map([['gradDH', '°dH']]))).toBe('°dH')
  })
})

describe('Ergebnisanzeige', () => {
  it('zeigt die festen Nachkommastellen, solange mindestens zwei gültige Stellen bleiben', () => {
    expect(formatResult(1234.5, 2)).toBe('1.234,50')
    expect(formatResult(0.29, 2)).toBe('0,29')
    expect(formatResult(1, 2)).toBe('1,00')
    expect(formatResult(0, 2)).toBe('0,00')
  })

  it('zeigt kleine Werte mit drei gültigen Stellen statt 0,00', () => {
    expect(formatResult(0.000314159, 2)).toBe('0,000314')
    expect(formatResult(0.0628, 2)).toBe('0,0628')
    expect(formatResult(0.0000405, 3)).toBe('0,0000405')
    expect(formatResult(0.000157, 4)).toBe('0,000157')
    expect(formatResult(-0.0119, 2)).toBe('-0,0119')
    expect(formatResult(7.6, 0)).toBe('7,6')
  })
})

describe('Ergebnisse außerhalb des sinnvollen Bereichs', () => {
  ensureCustomUnits()
  const find = (id: string) => formulaEntries.find((f) => f.id === id)!
  const inputs = (formula: FormulaEntry, values: Record<string, number>) =>
    Object.fromEntries(formula.variables.map((v) => [v.symbol, { value: values[v.symbol]!, unit: v.unit }]))
  const message = (id: string, values: Record<string, number>) => {
    const formula = find(id)
    try {
      evaluateFormula(formula, inputs(formula, values))
      return 'kein Fehler'
    } catch (error) {
      return (error as Error).message
    }
  }

  it.each([
    ['formula.geometrie.pythagoras-kathete', { c: 3, b: 4 }, /Hypotenuse muss länger/],
    ['formula.geometrie.kreisring-flaeche', { D: 20, d: 22 }, /Außendurchmesser muss/],
    ['formula.thermodynamik.mischtemperatur-masse-kalt', { mw: 1, Tw: 330, Tm: 340, Tk: 290 }, /zwischen/],
    ['formula.thermodynamik.mischtemperatur-masse-warm', { mk: 1, Tm: 280, Tk: 290, Tw: 330 }, /zwischen/],
    ['formula.thermodynamik.mischtemperatur-masse-warm', { mk: 1, Tm: 330, Tk: 290, Tw: 330 }, /zwischen/],
  ])('%s: verständlicher Hinweis statt unsinnigem Ergebnis', (id, values, expected) => {
    expect(message(id, values)).toMatch(expected)
  })

  it('meldet Wurzeln aus negativen Zahlen ohne Fachchinesisch', () => {
    const noLimit: FormulaEntry = { ...find('formula.geometrie.pythagoras-kathete') }
    noLimit.result = { ...noLimit.result!, min: undefined, minMessage: undefined }
    expect(() => evaluateFormula(noLimit, inputs(noLimit, { c: 3, b: 4 }))).toThrow(NOT_COMPUTABLE)
  })

  it('lässt keine negativen Werte unter der Wurzel zu', () => {
    expect(rangeError(find('formula.geometrie.kreisdurchmesser').variables[0]!, -1)).toBe('muss mindestens 0 sein')
    const speed = find('formula.hydraulik.geschwindigkeit-aus-druck')
    expect(rangeError(speed.variables.find((v) => v.symbol === 'pdy')!, -1)).toBe('muss mindestens 0 sein')
  })

  it('rechnet gültige Werte weiter normal', () => {
    expect(message('formula.geometrie.kreisring-flaeche', { D: 22, d: 20 })).toBe('kein Fehler')
    expect(message('formula.geometrie.pythagoras-kathete', { c: 5, b: 5 })).toBe('kein Fehler')
  })
})

describe('Wählbare Einheiten', () => {
  ensureCustomUnits()

  it('bietet gleichartige Einheiten aus dem Umrechner an', () => {
    const areas = alternativeUnits('m^2')
    expect(areas).toContain('cm^2')
    expect(areas).toContain('mm^2')
    expect(alternativeUnits('m^3/h')).toContain('l/min')
    // ausdrücklich genannte Einheiten kommen dazu, unbekannte Kombinationen bleiben allein
    expect(alternativeUnits('kJ/(kg K)', ['J/(kg K)'])).toEqual(['kJ/(kg K)', 'J/(kg K)'])
    expect(alternativeUnits('')).toEqual([''])
  })

  it('rechnet Ergebnisse auch in Kehrwert-Einheiten wie 1/K aus', () => {
    const inverse: FormulaEntry = {
      ...fixture,
      variables: [{ symbol: 'l', name: 'Länge', unit: 'K', units: [], description: '' }],
      result: { symbol: 'k', name: 'Kehrwert', unit: '1/K', units: [], decimals: 3 },
      expression: '1 / l',
      examples: [],
    }
    expect(evaluateFormula(inverse, { l: { value: 4, unit: 'K' } })).toBeCloseTo(0.25)
  })

  it('rechnet absolute Temperaturen in °C mit Nullpunkt, Differenzen bleiben in K', () => {
    const mix = formulaEntries.find((f) => f.id === 'formula.thermodynamik.mischtemperatur-gleicher-stoff')!
    const inputs = {
      mk: { value: 10, unit: 'kg' },
      Tk: { value: 10, unit: 'degC' },
      mw: { value: 10, unit: 'kg' },
      Tw: { value: 50, unit: 'degC' },
    }
    expect(evaluateFormula(mix, inputs, 'degC')).toBeCloseTo(30)
    expect(evaluateFormula(mix, inputs)).toBeCloseTo(303.15)
    const diff = formulaEntries.find((f) => f.id === 'formula.thermodynamik.temperaturdifferenz')!
    expect(evaluateFormula(diff, { T2: { value: 30, unit: 'degC' }, T1: { value: 20, unit: 'degC' } })).toBeCloseTo(10)
  })

  it('bietet PS und kcal nur dort an, wo sie fachlich passen', () => {
    // PS ist mechanische Leistung, kcal Wärme: nicht automatisch bei elektrischer Leistung
    expect(alternativeUnits('W')).not.toContain('Pferdestaerke')
    expect(alternativeUnits('W')).not.toContain('kcal/h')
    expect(alternativeUnits('W')).not.toContain('BTU/h')
    expect(alternativeUnits('kJ')).not.toContain('BTU')
    expect(alternativeUnits('kJ')).not.toContain('kcal')
    const units = (id: string) => {
      const f = formulaEntries.find((entry) => entry.id === id)!
      return alternativeUnits(f.result!.unit, f.result!.units)
    }
    expect(units('formula.elektrotechnik.leistung-spannung-strom')).not.toContain('Pferdestaerke')
    expect(units('formula.thermodynamik.waermemenge')).toContain('kcal')
    expect(units('formula.thermodynamik.waermeleistung-aus-masse')).toContain('kcal/h')
  })

  it('führt die spezifische Wärmekapazität überall in Wh/(kg*K), kJ/(kg*K) bleibt wählbar', () => {
    const isHeatCapacity = (item: { name: string; term?: string }) =>
      item.name === 'Spezifische Wärmekapazität' || item.term === 'Spezifische Wärmekapazität'
    const items = formulaEntries.flatMap((f) => [...f.variables, ...(f.result ? [f.result] : [])]).filter(isHeatCapacity)
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item.unit).toBe('Wh/(kg*K)')
      expect(item.units).toContain('kJ/(kg*K)')
    }
    const materials = content.materials.filter((set) => set.quantities.includes('Spezifische Wärmekapazität'))
    expect(materials.map((set) => set.unit)).toEqual(['Wh/(kg*K)'])
    expect(math.unit(1, 'Wh/(kg*K)').toNumber('kJ/(kg*K)')).toBeCloseTo(3.6)
  })

  it('bietet beim Brennwert keine Druckeinheiten an, obwohl die Dimension dieselbe ist', () => {
    expect(alternativeUnits('kWh/m^3')).toEqual(['kWh/m^3'])
    expect(alternativeUnits('kWh/l')).toEqual(['kWh/l'])
    const fuel = formulaEntries.flatMap((f) => f.variables).filter((v) => v.term === 'Brennwert')
    expect(fuel.length).toBeGreaterThan(0)
    for (const variable of fuel) expect(alternativeUnits(variable.unit, variable.units)).not.toContain('bar')
    expect(alternativeUnits('bar')).not.toContain('kWh/m^3')
  })

  it('bietet in Formeln nur Einheiten an, die im Handwerk vorkommen', () => {
    const offered = formulaEntries
      .flatMap((f) => [...f.variables, f.result!])
      .flatMap((item) => alternativeUnits(item.unit, item.units))
    for (const unit of ['hectare', 'acre', 'km^2', 'km^3', 'mile', 'yd', 'gal', 'oilbarrel', 'lbm', 'uV', 'MV', 'Quartal', 'Kalenderjahr', 'Industrieminute']) {
      expect(offered).not.toContain(unit)
    }
    expect(alternativeUnits('m')).toEqual(expect.arrayContaining(['mm', 'cm', 'm', 'inch']))
    expect(alternativeUnits('bar')).toEqual(expect.arrayContaining(['mbar', 'Pa', 'psi', 'mWS']))
    expect(alternativeUnits('m^3')).toEqual(expect.arrayContaining(['l', 'm^3']))
    expect(alternativeUnits('kg')).toEqual(expect.arrayContaining(['g', 'kg', 't']))
    expect(alternativeUnits('s')).toEqual(expect.arrayContaining(['s', 'min', 'h', 'day']))
  })

  it('vermischt Scheinleistung (VA) nicht mit Wirkleistung (W)', () => {
    expect(alternativeUnits('VA', ['kVA'])).toEqual(['VA', 'kVA'])
    expect(alternativeUnits('W')).not.toContain('VA')
  })

  it('rechnet Drehstrom: Wirkleistung mit cos φ, Scheinleistung ohne', () => {
    const p = formulaEntries.find((f) => f.id === 'formula.elektrotechnik.drehstrom-wirkleistung')!
    const s = formulaEntries.find((f) => f.id === 'formula.elektrotechnik.drehstromleistung')!
    const ui = { U: { value: 400, unit: 'V' }, I: { value: 50, unit: 'A' } }
    expect(evaluateFormula(p, { ...ui, cosphi: { value: 1, unit: '' } }, 'kW')).toBeCloseTo(34.641, 3)
    expect(evaluateFormula(p, { ...ui, cosphi: { value: 0.8, unit: '' } }, 'kW')).toBeCloseTo(27.713, 3)
    expect(evaluateFormula(s, ui, 'kVA')).toBeCloseTo(34.641, 3)
  })

  it('bietet bei Temperaturen keine automatischen Alternativen an (Differenz ≠ Temperatur)', () => {
    expect(alternativeUnits('K')).toEqual(['K'])
    expect(alternativeUnits('degC')).toEqual(['degC'])
  })

  // Jede angebotene Einheit muss dasselbe Ergebnis liefern (Umrechnung über mathjs)
  for (const formula of formulaEntries.filter((f) => f.result && f.examples.length > 0)) {
    it(`${formula.id}: Ergebnis unabhängig von der gewählten Einheit`, () => {
      const result = formula.result!
      for (const example of formula.examples) {
        const inputs = exampleInputs(formula, example)
        const baseline = evaluateFormula(formula, inputs)
        const same = (actual: number, expected: number) =>
          expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(expected)))

        for (const variable of formula.variables) {
          const input = inputs[variable.symbol]!
          for (const unit of alternativeUnits(variable.unit, variable.units)) {
            const value =
              unit === variable.unit ? input.value : math.unit(input.value, variable.unit).toNumber(asTargetUnit(unit))
            same(evaluateFormula(formula, { ...inputs, [variable.symbol]: { value, unit } }), baseline)
          }
        }
        for (const unit of alternativeUnits(result.unit, result.units)) {
          const expected =
            unit === result.unit ? baseline : math.unit(baseline, result.unit).toNumber(asTargetUnit(unit))
          same(evaluateFormula(formula, inputs, unit), expected)
        }
      }
    })
  }
})

// CLAUDE.md: Jede Formel wird automatisch gegen ihre Testbeispiele geprüft.
describe('Formeln in content/formulas', () => {
  // Zusatzeinheiten (z. B. mWS) wie in der App registrieren
  ensureCustomUnits()

  for (const formula of formulaEntries) {
    describe(formula.id, () => {
      it('besteht die fachliche Prüfung', () => {
        expect(checkFormula(formula)).toEqual([])
      })
      if (formula.examples.length === 0) {
        it.todo('Testbeispiel fehlt (Entwurf)')
      }
      formula.examples.forEach((example, index) => {
        it(`Testbeispiel ${index + 1}`, () => {
          const { expected, actual } = evaluateExample(formula, example)
          expect(Math.abs(actual - expected)).toBeLessThanOrEqual(example.tolerance * Math.abs(expected))
        })
      })
    })
  }
})

describe('Feste Anzeige-Einheiten und Auswahlwerte', () => {
  it('nutzt unitLabel nur bei Werten ohne Einheit', () => {
    const wrong = formulaEntries
      .flatMap((f) => [...f.variables, ...(f.result ? [f.result] : [])].map((item) => ({ id: f.id, item })))
      .filter(({ item }) => item.unitLabel !== undefined && (item.unit !== '' || item.units.length > 0))
      .map(({ id, item }) => `${id}: ${item.symbol}`)
    expect(wrong).toEqual([])
    expect(
      formulaCollection.check!(
        { ...fixture, variables: fixture.variables.map((v) => ({ ...v, unitLabel: '%' })) },
      ),
    ).toEqual(expect.arrayContaining([expect.stringMatching(/unitLabel nur bei Werten ohne Einheit/)]))
  })

  it('bietet in der Siegert-Formel die Brennstofffaktoren zur Auswahl an', () => {
    const siegert = formulaEntries.find((f) => f.id === 'formula.abgastechnik.abgasverlust')!
    for (const symbol of ['A2', 'B']) {
      const variable = siegert.variables.find((v) => v.symbol === symbol)!
      expect(presetsFor(variable).map((p) => p.name)).toEqual(['Heizöl EL', 'Erdgas', 'Flüssiggas'])
    }
    expect(siegert.variables.find((v) => v.symbol === 'O2')!.unitLabel).toBe('Vol.-%')
    expect(siegert.result!.unitLabel).toBe('%')
  })

  it('bietet bei Brennwert/Heizwert die Faktoren Hs/Hi je Brennstoff zur Auswahl an', () => {
    for (const id of ['formula.gastechnik.heizwert-aus-brennwert', 'formula.gastechnik.brennwert-aus-heizwert']) {
      const formula = formulaEntries.find((f) => f.id === id)!
      const presets = presetsFor(formula.variables.find((v) => v.symbol === 'f')!)
      expect(presets.map((p) => [p.name, p.value, p.draft])).toEqual(
        expect.arrayContaining([
          ['Erdgas', 1.11, false],
          ['Heizöl', 1.06, true],
          ['Flüssiggas', 1.09, true],
          ['Holz', 1.08, true],
        ]),
      )
    }
  })

  it('bietet bei der Biegeschenkellänge Werkstoffkonstanten gängiger Werkstoffe und Rohrsysteme zur Auswahl an', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.biegeschenkel-laenge')!
    const presets = presetsFor(formula.variables.find((v) => v.symbol === 'C')!)
    expect(presets.map((p) => [p.name, p.value])).toEqual(
      expect.arrayContaining([
        ['Kupfer', 61],
        ['Stahl', 90],
        ['Edelstahl', 61],
        ['Geberit Mapress C-Stahl', 55],
        ['Geberit Mapress Kupfer', 52],
        ['VSH SudoPress', 45],
        ['REHAU RAUTITAN stabil', 33],
        ['REHAU RAUTITAN flex ohne Cliphalbschale', 12],
        ['REHAU RAUTITAN flex mit Cliphalbschale', 12],
        ['Viega Megapress', 45],
        ['REHAU FASTLOC ML', 33],
      ]),
    )
    expect(presets.every((p) => p.unit === '' && p.source !== '')).toBe(true)
  })

  it('bietet beim U-Bogen eigene Konstanten an, nicht die C-Werte für L-, Z- und T-Form', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.biegeschenkel-laenge-u-bogen')!
    const presets = presetsFor(formula.variables.find((v) => v.symbol === 'U')!)
    expect(presets.map((p) => [p.name, p.note, p.value, p.draft])).toEqual(
      expect.arrayContaining([
        ['Geberit Mapress Edelstahl', '1.4401', 34, false],
        ['Geberit Mapress C-Stahl', '1.0034', 31, false],
        ['Viega Megapress', expect.any(String), 25, true],
        ['Viega Edelstahl- und Kupferrohre', expect.any(String), 32, true],
        ['VSH SudoPress', expect.any(String), 25, true],
      ]),
    )
    expect(presets.some((p) => p.name.startsWith('REHAU'))).toBe(false)
  })

  it('bietet bei der Längenausdehnung die Rehau-Koeffizienten mit und ohne Cliphalbschale an', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.laengenausdehnung')!
    const presets = presetsFor(formula.variables.find((v) => v.symbol === 'alpha')!)
    expect(presets.map((p) => [p.name, p.value, p.unit])).toEqual(
      expect.arrayContaining([
        ['REHAU RAUTITAN flex ohne Cliphalbschale', 0.15, 'mm/(m*K)'],
        ['REHAU RAUTITAN flex mit Cliphalbschale', 0.04, 'mm/(m*K)'],
        ['Edelstahl 1.4401', 0.0165, 'mm/(m*K)'],
        ['Rotguss', 0.018, 'mm/(m*K)'],
        ['Geberit Mapress C-Stahl', 0.012, 'mm/(m*K)'],
      ]),
    )
  })
})
