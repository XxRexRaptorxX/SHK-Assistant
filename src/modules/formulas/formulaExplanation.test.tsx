import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { content } from '../../content'
import { FormulaExplanation } from './FormulaExplanation'
import FormulaDetailPage from './FormulaDetailPage'
import { formulaEntries } from './formulas'
import type { FormulaEntry } from './schema'

const pageAt = (slug: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/formeln/${slug}`]}>
      <Routes>
        <Route path="/formeln/:slug" element={<FormulaDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )

describe('Erklärung unter dem Ergebnis', () => {
  it('gibt es für jede Formel und jede umgestellte Seite', () => {
    const missing = formulaEntries.filter((formula) => !formula.explanation).map((formula) => formula.id)
    expect(missing).toEqual([])
  })

  it('verlangt bei Umstellungen mit eigenem Ausdruck eine eigene Erklärung', () => {
    const missing = (content.formulas as FormulaEntry[]).flatMap((formula) =>
      (formula.rearrangements ?? [])
        .filter((item) => item.expression !== undefined && !item.explanation)
        .map((item) => `${formula.id} nach ${item.symbol}`),
    )
    expect(missing).toEqual([])
  })

  it('übernimmt nicht die Erklärung der Ausgangsformel', () => {
    const base = formulaEntries.find((f) => f.id === 'formula.geometrie.kreisumfang')!
    const rearranged = formulaEntries.find((f) => f.id === 'formula.geometrie.kreisumfang.nach-d')!
    expect(rearranged.explanation?.working).not.toBe(base.explanation?.working)
  })

  it('steht eingeklappt direkt unter dem Ergebnis', () => {
    const html = pageAt('geometrie.kreisflaeche')
    const details = html.indexOf('<details')
    expect(details).toBeGreaterThan(html.indexOf('Kreisfläche</p>'))
    expect(html.slice(details, html.indexOf('>', details))).not.toContain('open')
    expect(html).toContain('So funktioniert die Formel')
    expect(html).toContain('Rechenweg</h3>')
    expect(html).toContain('Was das Ergebnis aussagt</h3>')
  })

  it('rechnet das erste Testbeispiel als Rechenbeispiel vor', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.waermemenge')!
    const html = renderToStaticMarkup(<FormulaExplanation formula={formula} />)
    expect(html).toContain('Rechenbeispiel</h3>')
    // 2 kg · 4,19 kJ/(kg·K) = 1,163… Wh/(kg·K) · 10 K = 83,8 kJ
    expect(html).toMatch(/83,80[^<]*<!-- -->[^<]*kJ|83,80 kJ/)
  })

  it('zeigt nichts ohne Erklärung, z. B. bei Tools', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.waermemenge')!
    const withoutExplanation: FormulaEntry = { ...formula, explanation: undefined }
    expect(renderToStaticMarkup(<FormulaExplanation formula={withoutExplanation} />)).toBe('')
  })

  it('lässt das Rechenbeispiel weg, wenn es kein Testbeispiel gibt', () => {
    const formula = formulaEntries.find((f) => f.id === 'formula.thermodynamik.waermemenge')!
    const html = renderToStaticMarkup(<FormulaExplanation formula={{ ...formula, examples: [] }} />)
    expect(html).not.toContain('Rechenbeispiel')
    expect(html).toContain('Rechenweg')
  })
})
