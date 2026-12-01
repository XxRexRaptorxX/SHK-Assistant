import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FormulaLine } from './FormulaDetailPage'
import { Calculator } from './Calculator'
import { constantSubstitution, FormulaMath, hasFractionLayout, quantitySubstitution } from './FormulaMath'
import { formulaEntries } from './formulas'
import type { FormulaEntry } from './schema'

vi.mock('../figures/FigureView', () => ({ FigureView: () => null }))

const formula = (id: string) => {
  const entry = formulaEntries.find((candidate) => candidate.id === id)
  if (!entry) throw new Error(`Formel ${id} fehlt`)
  return entry
}

/** Sichtbarer Text mit | als Bruchstrich: Zähler|Nenner */
function plain(entry: FormulaEntry, substitutions?: Parameters<typeof FormulaMath>[0]['substitutions']): string {
  return renderToStaticMarkup(<FormulaMath formula={entry} substitutions={substitutions} />)
    .replace(/<span class="w-full border-t-2[^>]*>/g, '|')
    .replace(/<sup[^>]*>/g, '^')
    .replace(/<sub>/g, '_')
    .replace(/<[^>]+>/g, '')
}

describe('Bruchschreibweise', () => {
  it('fasst Produkte und Quotienten zu einem Bruch zusammen, Zahlen zuerst', () => {
    expect(plain(formula('formula.hydraulik.fliessgeschwindigkeit-rohr'))).toBe('4·V̇|π·d^2')
    expect(plain(formula('formula.gastechnik.zustandszahl'))).toBe('T_n·(p_amb+p_e−φ·p_s)|T·p_n·K')
  })

  it('zeigt ein Anzeige-Zeichen mit Schrägstrich als Bruch, linear bleibt der Schrägstrich', () => {
    const entry = formula('formula.gastechnik.luftdruck-aus-hoehe')
    expect(plain(entry)).toBe('p_0−Δp|Δh·h')
    expect(renderToStaticMarkup(<FormulaLine formula={entry} resultLabel="pamb" linear />)).toContain('p<sub>0</sub> - Δp/Δh · h')
  })

  it('zeigt Arkusfunktionen als arcsin usw. ohne die Einheiten-Hülle unit(…, "rad")', () => {
    const entry = formula('formula.geometrie.winkelfunktion-sinus')
    const rearranged = { ...entry, expression: entry.rearrangements!.find((r) => r.symbol === 'alpha')!.expression! }
    expect(plain(rearranged)).toBe('arcsin(a|c)')
    expect(renderToStaticMarkup(<FormulaLine formula={rearranged} resultLabel="α" linear />)).toContain('arcsin(a / c)')
  })

  it('lässt eingeklammerte Brüche als eigene Brüche stehen (Lehrbuchform)', () => {
    expect(plain(formula('formula.hydraulik.druckverlust-rohr'))).toBe('λ·l|d·ρ|2·v^2')
  })

  it('zeigt Wurzeln mit Strich, ln und Brüche im Nenner einer Summe', () => {
    expect(plain(formula('formula.geometrie.kreisdurchmesser'))).toBe('√4·A|π')
    expect(plain(formula('formula.heizungstechnik.logarithmische-temperaturdifferenz'))).toBe('ΔT_1−ΔT_2|ln(ΔT_1|ΔT_2)')
    expect(plain(formula('formula.thermodynamik.u-wert-einschichtig'))).toBe('1|R_si+d|λ+R_se')
  })

  it('stellt Klammern um Summen in Produkten dar, nicht um alleinstehende Zähler', () => {
    expect(plain(formula('formula.geometrie.kreisring-flaeche'))).toBe('π·(D^2−d^2)|4')
    expect(plain(formula('formula.thermodynamik.mischtemperatur-gleicher-stoff'))).toBe('m_k·T_k+m_w·T_w|m_k+m_w')
  })

  it('kann jede Formel darstellen', () => {
    for (const entry of formulaEntries) {
      if (entry.expression) expect(() => renderToStaticMarkup(<FormulaMath formula={entry} />)).not.toThrow()
    }
  })
})

describe('Formelzeile', () => {
  const kreis = formula('formula.geometrie.kreisflaeche')

  it('zeigt standardmäßig den Bruch und einen Knopf für die lineare Schreibweise', () => {
    const html = renderToStaticMarkup(<FormulaLine formula={kreis} resultLabel="A○" />)
    expect(html).toContain('border-t-2 border-current')
    expect(html).toContain('aria-label="Linear anzeigen"')
  })

  it('zeigt linear die bisherige Zeile und einen Knopf zurück zum Bruch', () => {
    const html = renderToStaticMarkup(<FormulaLine formula={kreis} resultLabel="A○" linear />)
    expect(html).toContain('>A = π · d ^ 2 / 4')
    expect(html).toContain('aria-label="Als Bruch anzeigen"')
    expect(html).toContain('font-mono')
  })

  it('blendet den Knopf aus, wenn beide Schreibweisen gleich aussehen', () => {
    const product = { ...kreis, expression: 'pi * d * d' }
    expect(hasFractionLayout(product)).toBe(false)
    for (const linear of [false, true]) {
      const html = renderToStaticMarkup(<FormulaLine formula={product} resultLabel="A○" linear={linear} />)
      expect(html).toContain('>A = π')
      expect(html).not.toContain('<button')
    }
  })

  it('zeigt in Formelzeile und Rechengrößen keine Zusatzzeichen wie ▮ oder ○', () => {
    const marked = { ...kreis, variables: kreis.variables.map((v) => ({ ...v, label: `${v.label ?? v.symbol}▮` })) }
    for (const linear of [false, true]) {
      const html = renderToStaticMarkup(<FormulaLine formula={marked} resultLabel="V▮" linear={linear} />)
      expect(html).not.toMatch(/[▮○]/u)
      expect(html).toContain('>V = ')
    }
  })

  it('zeigt auch im Rechner keine Zusatzzeichen', () => {
    const marked = {
      ...kreis,
      result: { ...kreis.result!, label: 'A○' },
      variables: kreis.variables.map((v) => ({ ...v, label: `${v.label ?? v.symbol}▮` })),
    }
    for (const showWorking of [false, true]) {
      const html = renderToStaticMarkup(<Calculator formula={marked} showWorking={showWorking} />)
      expect(html).not.toMatch(/[▮○]/u)
      expect(html).toContain('A = ')
    }
  })

  it('erkennt Bruch, Hochzahl, Wurzel und Quotienten-Zeichen', () => {
    expect(hasFractionLayout(kreis)).toBe(true)
    expect(hasFractionLayout({ ...kreis, expression: 'd ^ 2' })).toBe(true)
    expect(hasFractionLayout({ ...kreis, expression: 'sqrt(d)' })).toBe(true)
    expect(hasFractionLayout(formula('formula.gastechnik.luftdruck-aus-hoehe'))).toBe(true)
  })
})

describe('Rechenweg', () => {
  it('setzt Werte mit Einheit ein, klammert sie als Potenzbasis und lässt fehlende Symbole stehen', () => {
    const pipe = formula('formula.hydraulik.fliessgeschwindigkeit-rohr')
    const both = new Map([
      ['Vdot', quantitySubstitution(2, 'm^3/h')],
      ['d', quantitySubstitution(25, 'mm')],
    ])
    expect(plain(pipe, both)).toBe('4·2 m³/h|π·(25 mm)^2')
    expect(plain(pipe, new Map([['d', quantitySubstitution(25, 'mm')]]))).toBe('4·V̇|π·(25 mm)^2')
  })

  it('klammert negative Zahlen und setzt Konstanten mit Zahlenwert ein, Ausdrücke wie √3 nicht', () => {
    expect(renderToStaticMarkup(<>{quantitySubstitution(-3, '').node}</>)).toBe('(−3)')
    expect(renderToStaticMarkup(<>{constantSubstitution('9.80665 m/s^2')!.node}</>)).toContain('9,80665')
    expect(constantSubstitution('sqrt(3)')).toBeUndefined()
    expect(renderToStaticMarkup(<>{constantSubstitution('360 deg')!.node}</>).replace(/<[^>]+>/g, '')).toBe('360°')
  })

  it('schaltet im Ergebnis zwischen Ergebnis und Rechenweg um', () => {
    const pressure = formula('formula.hydraulik.hydrostatischer-druck')
    const plainResult = renderToStaticMarkup(<Calculator formula={pressure} showWorking={false} />)
    expect(plainResult).toContain('aria-label="Rechenweg anzeigen"')
    expect(plainResult).not.toContain('9,80665')
    const working = renderToStaticMarkup(<Calculator formula={pressure} showWorking />)
    expect(working).toContain('aria-pressed="true" title="Nur Ergebnis anzeigen"')
    expect(working).toContain('9,80665')
  })

  it('zeigt die Hinweise zu den Eingaben', () => {
    const html = renderToStaticMarkup(<Calculator formula={formula('formula.hydraulik.pumpe-antriebsleistung')} showWorking={false} />)
    expect(html).toContain('Als Dezimalzahl, z. B. 0,5 für 50 %')
    expect(html).toMatch(/aria-describedby="[^"]*-hint"/)
  })
})
