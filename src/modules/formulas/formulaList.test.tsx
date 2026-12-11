import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { FormulaListPage, FormulaPreview } from './FormulaListPage'
import { formulaEntries, groupFormulasBySubcategory, OTHER_SUBCATEGORY, rearrangedIds } from './formulas'
import type { ReactNode } from 'react'
import { groupKey, parseCollapsedGroups } from '../../lib/collapsedGroups'

const inRouter = (node: ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
import { FormulaTitle } from './FormulaTitle'
import { plainSymbol } from './FormulaMath'

describe('Formelliste', () => {
  it('zeigt hinter dem Namen grau das Formelzeichen des Ergebnisses', () => {
    const html = renderToStaticMarkup(
      <FormulaTitle entry={{ title: 'Kreisfläche', result: { symbol: 'A', name: 'Fläche', unit: 'm^2', units: [], decimals: 2 } }} />,
    )
    expect(html).toBe('Kreisfläche<span class="ml-2 font-normal text-muted">A</span>')
  })

  it('nutzt die Anzeige-Bezeichnung und lässt Formeln ohne Ergebnis unverändert', () => {
    const withLabel = { symbol: 'dTm', label: 'ΔTₘ', name: 'x', unit: 'K', units: [], decimals: 2 }
    expect(renderToStaticMarkup(<FormulaTitle entry={{ title: 'T', result: withLabel }} />)).toContain('>ΔTₘ</span>')
    expect(renderToStaticMarkup(<FormulaTitle entry={{ title: 'Entwurf', result: undefined }} />)).toBe('Entwurf')
  })

  it('zeigt die Zustandszahl in der Liste mit ihrem Zeichen', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FormulaListPage hiddenIds={new Set()} />
      </MemoryRouter>,
    )
    expect(html).toContain('Zustandszahl<span class="ml-2 font-normal text-muted">Z</span>')
    expect(html).toContain('>Gastechnik</span>')
  })

  it('ordnet in unterteilten Kategorien jede Formel einer Unterkategorie zu', () => {
    const base = formulaEntries.filter((entry) => !rearrangedIds.has(entry.id))
    const divided = new Set(base.filter((entry) => entry.subcategory).map((entry) => entry.category))
    const missing = base.filter((entry) => divided.has(entry.category) && !entry.subcategory).map((entry) => entry.id)
    expect(missing).toEqual([])
  })

  it('sortiert Unterkategorien alphabetisch, „Weitere“ zuletzt, und lässt ungeteilte Kategorien ohne Namen', () => {
    const groups = groupFormulasBySubcategory<{ id: string; subcategory?: string }>([
      { id: 'a', subcategory: 'Pumpen' },
      { id: 'b' },
      { id: 'c', subcategory: 'Druck' },
    ])
    expect(groups.map((g) => [g.subcategory, g.entries.map((e) => e.id)])).toEqual([
      ['Druck', ['c']],
      ['Pumpen', ['a']],
      [OTHER_SUBCATEGORY, ['b']],
    ])
    expect(groupFormulasBySubcategory<{ id: string; subcategory?: string }>([{ id: 'x' }])).toEqual([{ subcategory: undefined, entries: [{ id: 'x' }] }])
  })

  /** Knopf-Zustände: Panel-id → aufgeklappt; Unterkategorien haben „--“ in der id */
  const toggles = (html: string) =>
    new Map([...html.matchAll(/aria-expanded="(true|false)" aria-controls="(formula-category-[^"]+)"/g)].map((m) => [m[2]!, m[1] === 'true']))
  const categoryToggles = (html: string) => [...toggles(html)].filter(([id]) => !id.includes('--'))
  const list = (props: Partial<Parameters<typeof FormulaListPage>[0]> = {}) =>
    inRouter(<FormulaListPage hiddenIds={new Set()} collapseCategories={false} collapsedGroups={{}} {...props} />)

  it('zeigt Unterkategorien als einklappbare Zwischenüberschriften', () => {
    const html = list()
    expect(html).toMatch(/<h3[^>]*><button[^>]*aria-controls="formula-category-hydraulik--pumpen"/)
    const geometry = [...toggles(html)].filter(([id]) => id.startsWith('formula-category-geometrie--'))
    expect(geometry.length).toBeGreaterThan(0)
    expect(geometry.every(([, open]) => open)).toBe(true)
    // Kreisformeln stehen in „Flächen und Umfänge“ bzw. „Körper“, nicht in einer eigenen Unterkategorie
    expect(toggles(html).has('formula-category-geometrie--kreis')).toBe(false)
  })

  it('klappt Kategorien standardmäßig auf, eingeklappt nur per Einstellung', () => {
    const open = list()
    expect(categoryToggles(open).every(([, expanded]) => expanded)).toBe(true)
    expect(open).not.toMatch(/id="formula-category-[^"]+" hidden/)

    const closed = list({ collapseCategories: true })
    expect(categoryToggles(closed).some(([, expanded]) => expanded)).toBe(false)
    expect(closed).toMatch(/id="formula-category-hydraulik" hidden/)
  })

  it('nimmt gemerkte Zustände vor dem Grundzustand, auch für Unterkategorien', () => {
    const html = list({ collapseCategories: true, collapsedGroups: { Hydraulik: false, 'Hydraulik/Pumpen': true } })
    const states = toggles(html)
    expect(states.get('formula-category-hydraulik')).toBe(true)
    expect(states.get('formula-category-geometrie')).toBe(false)
    expect(states.get('formula-category-hydraulik--pumpen')).toBe(false)
    expect(states.get('formula-category-hydraulik--druck')).toBe(true)
    expect(html).toMatch(/id="formula-category-hydraulik--pumpen" hidden/)
  })

  it('klappt beim Suchen alle Treffer auf, auch wenn sie eingeklappt gemerkt sind', () => {
    const html = list({ collapseCategories: true, collapsedGroups: { 'Hydraulik/Pumpen': true }, initialQuery: 'Pumpe' })
    expect([...toggles(html).values()].every(Boolean)).toBe(true)
  })

  it('liest gemerkte Zustände robust', () => {
    expect(parseCollapsedGroups('{"Hydraulik":true,"Hydraulik/Pumpen":false,"x":1}')).toEqual({
      Hydraulik: true,
      'Hydraulik/Pumpen': false,
    })
    expect(parseCollapsedGroups('kaputt')).toEqual({})
    expect(parseCollapsedGroups('[true]')).toEqual({})
    expect(groupKey('Hydraulik', 'Pumpen')).toBe('Hydraulik/Pumpen')
  })

  it('zeigt unter jedem Namen grau die Formel in Bruchschreibweise', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FormulaListPage hiddenIds={new Set()} />
      </MemoryRouter>,
    )
    // Brüche werden als übereinanderstehende Zähler/Nenner gesetzt
    expect(html).toContain('data-formula-preview')
    expect(html).toContain('border-t-2 border-current')
  })

  it('zeigt in der Formel unter dem Namen die normalen Zeichen ohne Zusatzzeichen', () => {
    expect(plainSymbol('V▮')).toBe('V')
    expect(plainSymbol('A⏢')).toBe('A')
    expect(plainSymbol('A⬡')).toBe('A')
    expect(plainSymbol('V⬢')).toBe('V')
    expect(plainSymbol('b◠')).toBe('b')
    expect(plainSymbol('V̇_2')).toBe('V̇_2')
    for (const entry of formulaEntries) {
      expect(renderToStaticMarkup(<FormulaPreview entry={entry} />)).not.toMatch(/[■-◿⏢⬡⬢]/u)
    }
    const volume = formulaEntries.find((entry) => entry.result?.label === 'V▮')
    expect(renderToStaticMarkup(<FormulaPreview entry={volume!} />)).toMatch(/^<span[^>]*>V = /)
  })
})
