import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import FormulaDetailPage from './FormulaDetailPage'
import { formulaEntries, formulaRearrangementGroups, rearrangedIds, relatedFormulas } from './formulas'

const related = (id: string) => {
  const formula = formulaEntries.find((entry) => entry.id === id)
  if (!formula) throw new Error(`Formel ${id} fehlt`)
  return relatedFormulas(formula, formulaEntries).map((entry) => entry.id)
}

describe('Verwandte Formeln', () => {
  it('nennt zuerst die Formeln mit derselben Skizze', () => {
    expect(related('formula.hydraulik.ausflussvolumen').slice(0, 2)).toContain('formula.hydraulik.ausflusszeit')
  })

  it('nennt alle anderen Formeln derselben Form, beim Kreis auch die Kugel', () => {
    const circle = related('formula.geometrie.kreisflaeche')
    expect(circle).toEqual(
      expect.arrayContaining([
        'formula.geometrie.kreisumfang',
        'formula.geometrie.kugel-oberflaeche',
        'formula.geometrie.kugel-volumen',
      ]),
    )
    expect(related('formula.geometrie.kugel-volumen')).toContain('formula.geometrie.kreisflaeche')
    expect(related('formula.geometrie.rechteck-umfang')).toContain('formula.geometrie.quader-volumen')
    for (const formula of formulaEntries.filter((entry) => entry.shape && !rearrangedIds.has(entry.id))) {
      const group = new Set((formulaRearrangementGroups.get(formula.id) ?? []).map((entry) => entry.id))
      const expected = formulaEntries
        .filter((entry) => entry.shape === formula.shape && entry.id !== formula.id)
        .filter((entry) => !rearrangedIds.has(entry.id) && !group.has(entry.id))
        .map((entry) => entry.id)
      expect(related(formula.id).slice(0, expected.length)).toEqual(expected)
    }
  })

  it('hängt Formeln, die eine Fläche weiterverwenden, nicht an Flächen fremder Formen', () => {
    for (const id of ['parallelogramm-flaeche', 'trapez-flaeche', 'dreieck-flaeche', 'rechteck-flaeche']) {
      expect(related(`formula.geometrie.${id}`)).not.toContain('formula.geometrie.kreisdurchmesser')
    }
    // Wer einen Durchmesser als Eingabe braucht, bekommt ihn weiter angeboten
    expect(related('formula.geometrie.kreisring-flaeche')).toContain('formula.geometrie.kreisdurchmesser')
  })

  it('lässt Umstellungen weg, die schon als Knopf in der Legende stehen', () => {
    const list = related('formula.elektrotechnik.ohmsches-gesetz-spannung')
    expect(list).not.toContain('formula.elektrotechnik.ohmsches-gesetz-stromstaerke')
    expect(list).not.toContain('formula.elektrotechnik.ohmsches-gesetz-widerstand')
    expect(list.some((id) => id.includes('.nach-'))).toBe(false)
  })

  it('verweist auf Formeln, die eine Eingabe berechnen, auch aus der Geometrie', () => {
    const list = related('formula.hydraulik.druckverlust-rohr')
    expect(list).toContain('formula.hydraulik.fliessgeschwindigkeit-rohr')
    expect(related('formula.lueftung.luftwechselzahl')).toContain('formula.geometrie.quader-volumen')
  })

  it('verbindet keine fremden Gruppen über allgemeine Größen wie Zeit', () => {
    expect(related('formula.elektrotechnik.elektrische-arbeit-wh')).not.toContain('formula.hydraulik.ausflusszeit')
    expect(related('formula.geometrie.kugel-volumen')).not.toContain('formula.gastechnik.energiemenge-gas')
  })

  it('findet Geschwister mit gemeinsamen Eingaben und nie die Formel selbst', () => {
    expect(related('formula.heizungstechnik.massenstrom-aus-waermeleistung')).toContain(
      'formula.heizungstechnik.volumenstrom-aus-waermeleistung',
    )
    for (const formula of formulaEntries) {
      const list = relatedFormulas(formula, formulaEntries)
      expect(list.map((entry) => entry.id)).not.toContain(formula.id)
      expect(new Set(list).size).toBe(list.length)
      expect(list.length).toBeLessThanOrEqual(8)
    }
  })

  it('zeigt die Liste unter dem Rechner mit Formelzeichen', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/formeln/geometrie.kreisflaeche']}>
        <Routes>
          <Route path="/formeln/:slug" element={<FormulaDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )
    const section = html.slice(html.indexOf('Verwandte Formeln'))
    expect(html.indexOf('Verwandte Formeln')).toBeGreaterThan(html.indexOf('Rechner'))
    expect(section).toContain('href="/formeln/geometrie.kreisumfang"')
    expect(section).toContain('Kreisumfang<span class="ml-2 font-normal text-muted">U○</span>')
    // In der Formelzeile das normale Zeichen ohne Zusatzzeichen (A statt A○)
    expect(html).toMatch(/>A = <span class="mx-0\.5 inline-flex flex-col/)
  })
})
