import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { content } from '../../content'
import { ensureCustomUnits } from '../units/customUnits'
import {
  REARRANGED_SYMBOLS,
  clampSpacingFor,
  compensatorCount,
  compensatorFor,
  expansionResult,
  legCapacity,
  maxSectionLength,
  resolveExpansionFormulas,
  sectionPlan,
  slidingClampCount,
} from './expansion'
import { ExpansionCompensation, readField } from './ExpansionCompensation'
import { EXPANSION_FORMULA_SYMBOLS, checkExpansionTool, expansionReferences, type ExpansionTool } from './expansionTool'
import { isExpansionTool } from './schema'
import { filterTools, toolEntries } from './tools'

ensureCustomUnits()

const entry = toolEntries.find((candidate) => candidate.id === 'tool.dehnungsausgleich')
if (!entry || !isExpansionTool(entry)) throw new Error('Dehnungsausgleich-Tool erwartet')
const tool: ExpansionTool = entry
const formulas = resolveExpansionFormulas(tool, content.formulas)
const system = (key: string) => tool.systems.find((candidate) => candidate.key === key)!

/** Kennzahl-Kachel im Ergebnis: Bezeichnung (darf mit Formelzeichen enden), direkt danach der Wert; nur Buchstaben, Zahlen und / */
const stat = (label: string, value: string) =>
  new RegExp(`${label}[^<]*(?:<sub>[^<]*</sub>)?</p><p[^>]*>${value}</p>`)

const render = (props: Partial<Parameters<typeof ExpansionCompensation>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ExpansionCompensation tool={tool} {...props} />
    </MemoryRouter>,
  )

describe('Dehnungsausgleich: Formeln aus der Formelsammlung', () => {
  it('verweist auf Formeln und Skizzen, die es gibt, mit den erwarteten Symbolen', () => {
    for (const [name, symbols] of Object.entries(EXPANSION_FORMULA_SYMBOLS)) {
      const formula = formulas[name as keyof typeof formulas]
      expect(formula.variables.map((variable) => variable.symbol).sort(), name).toEqual([...symbols].sort())
    }
    for (const id of expansionReferences(tool).filter((id) => id.startsWith('figure.'))) {
      expect(content.figures.some((figure) => figure.id === id), id).toBe(true)
    }
  })

  it('rechnet die Beispiele der Quellen nach', () => {
    for (const example of tool.examples) {
      const selected = system(example.system)
      const result = expansionResult(formulas, {
        alpha: selected.alpha.value,
        c: selected.c?.value,
        u: selected.u?.value,
        length: example.length,
        temperatureDifference: example.temperatureDifference,
        outerDiameter: example.outerDiameter,
      })
      const close = (actual: number | undefined, expected: number) =>
        expect(Math.abs(actual! - expected) / expected, example.note).toBeLessThanOrEqual(example.tolerance)
      close(result.lengthChange, example.expected.lengthChange)
      if (example.expected.bendingLeg !== undefined) close(result.bendingLeg, example.expected.bendingLeg)
      if (example.expected.uBend !== undefined) close(result.uBend, example.expected.uBend)
    }
  })

  it('lässt fehlende Konstanten leer, statt etwas anzunehmen', () => {
    const result = expansionResult(formulas, { alpha: 0.026, c: 33, length: 7, temperatureDifference: 50, outerDiameter: 25 })
    expect(result.bendingLeg).toBeCloseTo(497.7, 0)
    expect(result.uBend).toBeUndefined()
    expect(expansionResult(formulas, { alpha: 0.026, length: 7 })).toEqual({})
  })
})

describe('Dehnungsausgleich: Inhalt', () => {
  it('besteht die fachliche Prüfung', () => {
    expect(checkExpansionTool(tool)).toEqual([])
  })

  it('meldet unbekannte Quellen und Kompensator-Tabellen', () => {
    const broken: ExpansionTool = {
      ...tool,
      systems: [{ ...tool.systems[0]!, compensators: 'fehlt', alpha: { value: 1, ref: { source: 'unbekannt', where: 'S. 1' } } }, ...tool.systems.slice(1)],
    }
    const issues = checkExpansionTool(broken)
    expect(issues).toEqual(expect.arrayContaining([expect.stringMatching(/unbekannte Quelle "unbekannt"/), expect.stringMatching(/unbekannte Kompensator-Tabelle "fehlt"/)]))
  })

  it('übernimmt die Werkstoffwerte der Wertelisten', () => {
    const lists = content.materials
    const value = (quantity: string, name: string, note?: string) =>
      lists
        .filter((set) => set.quantities.includes(quantity))
        .flatMap((set) => set.values)
        .find((item) => item.name === name && (note === undefined || item.note === note))?.value
    expect(system('mapressEdelstahl4401').c!.value).toBe(value('Werkstoffkonstante', 'Geberit Mapress Edelstahl', '1.4401'))
    expect(system('mapressEdelstahl4401').u!.value).toBe(value('Werkstoffkonstante U-Bogen', 'Geberit Mapress Edelstahl', '1.4401'))
    expect(system('rautitanFlexClip').alpha.value).toBe(value('Längenausdehnungskoeffizient', 'REHAU RAUTITAN flex mit Cliphalbschale'))
    expect(system('viegaMegapress').u!.value).toBe(value('Werkstoffkonstante U-Bogen', 'Viega Megapress'))
  })

  it('wird über Suchbegriffe und Systemnamen gefunden', () => {
    for (const query of ['Biegeschenkel', 'Kompensator', 'Mapress', 'RAUTITAN']) {
      expect(filterTools(toolEntries, query).map((found) => found.id), query).toContain(tool.id)
    }
  })
})

describe('Dehnungsausgleich: Kompensatoren', () => {
  const set = tool.compensators.find((candidate) => candidate.key === 'viegaAxial')!

  it('findet den Kompensator zum Außendurchmesser, sonst keinen', () => {
    expect(compensatorFor(set, 28)?.absorption).toBe(14)
    expect(compensatorFor(set, 30)).toBeUndefined()
  })

  it('teilt die Längenänderung auf Abschnitte mit je einem Kompensator auf', () => {
    expect(compensatorCount(16.5, 14)).toBe(2)
    expect(compensatorCount(14, 14)).toBe(1)
    expect(compensatorCount(3, 14)).toBe(1)
  })
})

describe('Dehnungsausgleich: Anzeige', () => {
  it('zeigt Längenänderung, beide Schenkellängen und die Kompensatoren für das Viega-Beispiel', () => {
    const html = render({ initial: { length: '20', minTemperature: '10', maxTemperature: '60', outerDiameter: '28' } })
    expect(html).toContain('16,5 mm')
    expect(html).toMatch(stat('Temperaturunterschied Δϑ', '50,0 K'))
    expect(html).toContain('1.311 mm (1,31 m)')
    expect(html).toContain('Bogenbreite etwa')
    expect(html).toMatch(stat('Größe', '28/25'))
    expect(html).toMatch(stat('Dehnungsaufnahme', '14,0 mm'))
    expect(html).toContain('2 Kompensatoren')
    expect(html).toContain('Ungeprüft')
  })

  it('lässt U-Bogen ohne Herstellerwert leer und sagt das', () => {
    const html = render({ initialSystem: 'rautitanStabil', initial: { length: '7', minTemperature: '10', maxTemperature: '60', outerDiameter: '25' } })
    expect(html).toContain('498 mm')
    expect(html).toContain('Keine Werkstoffkonstante U.')
    expect(html).toContain('Für dieses System nennt die Quelle keinen Wert')
    expect(html).not.toContain('Viega Axial-Kompensator')
  })

  it('warnt, wenn der Durchmesser außerhalb der Gültigkeit liegt', () => {
    const html = render({ initial: { length: '20', minTemperature: '10', maxTemperature: '60', outerDiameter: '76,1' } })
    expect(html).toContain('gelten laut Quelle nur bis 54,0 mm')
    expect(html).toContain('keinen Kompensator')
  })

  it('zeigt vorbelegte Werte aus der Quelle in anderer Farbe, eigene Eingaben nicht', () => {
    const html = render({ initial: { length: '20' } })
    const inputClass = (suffix: string) => html.match(new RegExp(`<input id="[^"]*-${suffix}"[^>]*class="([^"]*)"`))![1]!
    for (const field of ['alpha', 'c', 'u']) expect(inputClass(field), field).toContain('text-prefill')
    expect(inputClass('length')).not.toContain('text-prefill')
  })

  it('bietet an α, C und U die Wertelisten der Formeln an', () => {
    const html = render()
    for (const label of ['Längenausdehnungskoeffizient α', 'Werkstoffkonstante C', 'Werkstoffkonstante U']) {
      expect(html, label).toContain(`aria-label="Bekannte Werte für ${label}"`)
    }
    expect(formulas.lengthChange.variables.find((variable) => variable.symbol === 'alpha')!.name).toBe('Längenausdehnungskoeffizient')
  })

  it('bietet zu jedem Zahlenfeld mit Einheit eine Einheiten-Auswahl', () => {
    const html = render()
    for (const label of ['Längenausdehnungskoeffizient α', 'Rohrlänge bis zum Ausgleich', 'Tiefste Temperatur', 'Höchste Temperatur', 'Rohraußendurchmesser']) {
      expect(html, label).toContain(`aria-label="Einheit für ${label}"`)
    }
  })

  it('liest Zahlen mit Einheit und Temperaturen auch unter null', () => {
    expect(readField('2,5', 'cm', 'mm')).toEqual({ value: 25, error: false })
    expect(readField('-5', 'degC', 'degC', { positive: false })).toEqual({ value: -5, error: false })
    expect(readField('-5', 'm', 'm').error).toBe(true)
    expect(readField('', 'm', 'm')).toEqual({ value: undefined, error: false })
  })
})

describe('Dehnungsausgleich: Leitung aufteilen', () => {
  it('nutzt die Umstellungen der Formelsammlung', () => {
    expect(formulas.sectionLength.result?.symbol).toBe(REARRANGED_SYMBOLS.sectionLength)
    expect(formulas.bendingLegCapacity.result?.symbol).toBe('dl')
    expect(formulas.uBendCapacity.result?.symbol).toBe('dl')
  })

  it('rechnet die aufnehmbare Längenänderung als Umkehrung der Schenkellänge', () => {
    const leg = expansionResult(formulas, { alpha: 0.026, c: 33, length: 7, temperatureDifference: 50, outerDiameter: 25 }).bendingLeg!
    expect(legCapacity(formulas, 'bendingLeg', { constant: 33, leg, outerDiameter: 25 })).toBeCloseTo(9.1, 6)
    expect(legCapacity(formulas, 'uBend', { constant: 34, leg: 600, outerDiameter: 28 })).toBeCloseTo((600 / 34) ** 2 / 28, 6)
  })

  it('teilt eine lange Leitung in gleich lange Abschnitte', () => {
    const max = maxSectionLength(formulas, { alpha: 0.0165, temperatureDifference: 50, allowedChange: 14 })
    expect(max).toBeCloseTo(14 / (0.0165 * 50), 6)
    expect(sectionPlan(40, max)).toEqual({ count: 3, length: 40 / 3 })
    expect(sectionPlan(10, max)).toEqual({ count: 1, length: 10 })
  })

  it('zeigt Zahl der Ausgleichsstellen, Abstand, Festpunkte und Gleitschellen (Viega Kompensator)', () => {
    const html = render({
      initialTask: 'split',
      initial: { length: '40', minTemperature: '10', maxTemperature: '60', outerDiameter: '28' },
    })
    expect(html).toMatch(/id="[^"]*-absorption"[^>]*value="14"/)
    expect(html).not.toContain('Leer lassen')
    expect(html).toMatch(stat('Aufnahme je Kompensator', '14,0 mm'))
    expect(html).toContain('höchstens 16,97 m')
    expect(html).toMatch(stat('Ausgleichsstellen', '3 Kompensatoren'))
    expect(html).toContain('alle 13,33 m')
    expect(html).toMatch(stat('Festpunkte', '4'))
    expect(html).toMatch(stat('Gleitschellen zwischen den Festpunkten', '5'))
    expect(html).toMatch(stat('Gleitschellen insgesamt', '15'))
    expect(html).toContain('auf 3 Abschnitten')
  })

  it('zeigt im Ergebnis die Skizze der gewählten Ausführung', () => {
    const titleOf = (id: string) => content.figures.find((figure) => figure.id === id)!.title
    const cases = [
      ['compensator', tool.figures.sections],
      ['uBend', tool.figures.sectionsUBend],
      ['bendingLeg', tool.figures.sectionsBendingLeg],
    ] as const
    for (const [method, figure] of cases) {
      const html = render({ initialTask: 'split', initialMethod: method })
      expect(html, method).toContain(`aria-label="${titleOf(figure)}"`)
      for (const [, other] of cases.filter(([key]) => key !== method)) expect(html, method).not.toContain(`aria-label="${titleOf(other)}"`)
    }
  })

  it('bietet die Ausgleichsart als Kacheln mit Sinnbild an', () => {
    const html = render({ initialTask: 'split', initialMethod: 'uBend' })
    const group = html.slice(html.indexOf('aria-label="Ausgleich je Abschnitt"'))
    expect(group.match(/<button/g)?.length).toBeGreaterThanOrEqual(3)
    expect(group.slice(0, group.indexOf('Ausgleich je Abschnitt', 40))).toMatch(/aria-pressed="true"[^>]*>.*U-Bogen/s)
    for (const key of ['methodCompensator', 'methodUBend', 'methodBendingLeg'] as const) {
      expect(content.figures.some((figure) => figure.id === tool.figures[key]), key).toBe(true)
    }
    expect((group.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(3)
  })

  it('rechnet mit dem vorhandenen Platz für einen U-Bogen', () => {
    const html = render({
      initialSystem: 'mapressEdelstahl4401',
      initialTask: 'split',
      initialMethod: 'uBend',
      initial: { length: '40', minTemperature: '10', maxTemperature: '60', outerDiameter: '28', space: '600' },
    })
    expect(html).toMatch(stat('Aufnahme je U-Bogen', '11,1 mm'))
    expect(html).toMatch(stat('Ausgleichsstellen', '3 U-Bögen'))
  })

  it('nimmt eine frei eingegebene Dehnungsaufnahme, wenn das System keine Kompensator-Tabelle hat', () => {
    const html = render({
      initialSystem: 'rautitanStabil',
      initialTask: 'split',
      initial: { length: '30', minTemperature: '10', maxTemperature: '60', outerDiameter: '25' },
    })
    expect(html).toContain('Dehnungsaufnahme des Kompensators eingeben.')
    const withValue = render({
      initialSystem: 'rautitanStabil',
      initialTask: 'split',
      initial: { length: '30', minTemperature: '10', maxTemperature: '60', outerDiameter: '25', absorption: '13' },
    })
    expect(withValue).toContain('höchstens 10,00 m')
    expect(withValue).toMatch(stat('Ausgleichsstellen', '3 Kompensatoren'))
  })
})

describe('Dehnungsausgleich: Gleitschellen', () => {
  const table = (key: string) => tool.clampTables.find((candidate) => candidate.key === key)!

  it('zählt die Gleitschellen zwischen zwei Festpunkten', () => {
    expect(slidingClampCount(6, 1.5)).toBe(3)
    expect(slidingClampCount(4, 2)).toBe(1)
    expect(slidingClampCount(0.5, 2)).toBe(0)
  })

  it('nennt den Schellenabstand des Systems mit abweichendem Regelwerkswert', () => {
    const size = clampSpacingFor(table('geberitEdelstahl'), 28)!
    expect(size.spacing).toBe(2.5)
    expect(size.note).toBe('Nach ÖNORM EN 806-4: 1,8 m')
    expect(clampSpacingFor(table('rehauFlexClip'), 32)?.spacing).toBe(2)
    expect(compensatorFor(tool.compensators.find((set) => set.key === 'geberitEdelstahl')!, 54)?.absorption).toBe(18)
  })

  it('zeigt Abstand und Anzahl im Schritt Gleitschellen', () => {
    const html = render({ initialSystem: 'rautitanStabil', initialTask: 'clamps', initial: { length: '6', outerDiameter: '25' } })
    expect(html).toMatch(stat('Schellenabstand', '1,50 m'))
    expect(html).toMatch(stat('Gleitschellen zwischen den Festpunkten', '3'))
    expect(html).toContain('REHAU Technische Information RAUTITAN, S. 201, Tab. 32-1')
  })

  it('sagt, wenn für ein System kein Schellenabstand vorliegt', () => {
    const html = render({ initialSystem: 'viegaMegapress', initialTask: 'clamps', initial: { length: '6', outerDiameter: '48,3' } })
    expect(html).toContain('kein Schellenabstand vor')
  })

  it('übernimmt Kupfer, Edelstahl und Verbundrohr wie im Tool „Rohrschellenabstand“', () => {
    const other = content.tools.find((candidate) => candidate.id === 'tool.rohrschellenabstand') as unknown as {
      choices: { key: string; options: { key: string; label: string }[] }[]
      results: { cases: { when: Record<string, string>; value?: number }[] }[]
    }
    const sizeLabels = new Map(other.choices.find((choice) => choice.key === 'groesse')!.options.map((option) => [option.key, option.label]))
    const horizontal = other.results[0]!.cases
    for (const [pipe, key] of [
      ['kupfer', 'din1988Kupfer'],
      ['edelstahl', 'din1988Edelstahl'],
      ['verbund', 'mueproVerbund'],
    ] as const) {
      for (const size of table(key).sizes) {
        const match = horizontal.find(
          (item) =>
            item.when.rohr === pipe &&
            Number(sizeLabels.get(item.when.groesse!)!.replace(' mm', '').replace(',', '.')) === size.outerDiameter,
        )
        expect(match?.value, `${pipe} ${size.outerDiameter}`).toBe(size.spacing)
      }
    }
  })
})

describe('Dehnungsausgleich: Festpunkte', () => {
  it('rechnet die Druckkraft aus Betriebsdruck und Balgquerschnitt (Viega 28/25)', () => {
    const html = render({ initialTask: 'fixpoints', initial: { pressure: '10', outerDiameter: '28' } })
    expect(html).toMatch(/id="[^"]*-area"[^>]*value="9,02"/)
    expect(html).toMatch(stat('Druckkraft', '902 N'))
    expect(html).toMatch(stat('Festpunktkraft', '902 N'))
    expect(html).toContain('ohne fehlende Feder- bzw. Reibungskraft')
    expect(html).toMatch(stat('Maximale Festpunktbelastung laut Hersteller', String.raw`1\.814 N \(1,81 kN\)`))
    expect(html).toContain('bezogen auf 10 bar')
  })

  it('addiert Feder- und Reibungskraft (Sikla 18.7)', () => {
    const html = render({ initialTask: 'fixpoints', initial: { pressure: '10', outerDiameter: '28', spring: '100', friction: '50' } })
    expect(html).toMatch(stat('Festpunktkraft', String.raw`1\.052 N \(1,05 kN\)`))
    expect(html).toContain('Druck-, Feder- und Reibungskraft')
  })

  it('verlangt ohne Tabellenwert einen eigenen Balgquerschnitt', () => {
    const html = render({ initialSystem: 'rautitanStabil', initialTask: 'fixpoints', initial: { pressure: '6', outerDiameter: '25' } })
    expect(html).toContain('Betriebsdruck und Balgquerschnitt eingeben.')
    const own = render({ initialSystem: 'rautitanStabil', initialTask: 'fixpoints', initial: { pressure: '6', outerDiameter: '25', area: '5' } })
    expect(own).toMatch(stat('Druckkraft', '300 N'))
  })
})
