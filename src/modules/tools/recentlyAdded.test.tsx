import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { isRecentlyAdded, NEW_BADGE_WINDOW_MS, RECENT_WINDOW_MS } from '../../content/recentlyAdded'
import { FormulaListPage } from '../formulas/FormulaListPage'
import { formulaEntries, formulaPath, rearrangedIds } from '../formulas/formulas'
import { ToolListPage } from './ToolListPage'
import { toolEntries } from './tools'

const NOW = Date.parse('2026-12-01T12:00:00Z')

describe('Neue Tools und Formeln hervorheben', () => {
  it('gilt eine Stunde nach dem Hinzufügen als neu', () => {
    const times = { 'tool.a': NOW - 30 * 60 * 1000, 'tool.b': NOW - RECENT_WINDOW_MS - 1 }
    expect(isRecentlyAdded('tool.a', times, NOW)).toBe(true)
    expect(isRecentlyAdded('tool.b', times, NOW)).toBe(false)
    expect(isRecentlyAdded('tool.unbekannt', times, NOW)).toBe(false)
  })

  it('umgestellte Formeln erben den Zeitpunkt ihrer Formel', () => {
    const times = { 'formula.leistung': NOW - 10 * 60 * 1000 }
    expect(isRecentlyAdded('formula.leistung.nach-m', times, NOW)).toBe(true)
    expect(isRecentlyAdded('formula.leistung-alt', times, NOW)).toBe(false)
  })

  it('umrandet Formeln der letzten Stunde gelb', () => {
    const neu = formulaEntries.find((entry) => !rearrangedIds.has(entry.id))!
    const alt = formulaEntries.find((entry) => !rearrangedIds.has(entry.id) && entry.id !== neu.id)!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FormulaListPage
          modes={[]}
          hiddenIds={new Set()}
          now={NOW}
          addedTimes={{ [neu.id]: NOW - 10 * 60 * 1000, [alt.id]: NOW - 2 * RECENT_WINDOW_MS }}
        />
      </MemoryRouter>,
    )
    const framed = html.match(/<li data-new="true"[^>]*>[\s\S]*?<\/li>/g) ?? []
    expect(framed).toHaveLength(1)
    expect(framed[0]).toContain('border-bar-stripe')
    expect(framed[0]).toContain(formulaPath(neu.id).slice(1))
  })

  it('umrandet nur Tools der letzten Stunde gelb, ohne Block oben', () => {
    const neu = toolEntries[0]!
    const woche = toolEntries[1]!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ToolListPage
          modes={[]}
          hiddenIds={new Set()}
          now={NOW}
          addedTimes={{ [neu.id]: NOW - 10 * 60 * 1000, [woche.id]: NOW - 2 * RECENT_WINDOW_MS }}
        />
      </MemoryRouter>,
    )
    expect(html).not.toContain('Neue Tools der letzten Stunde')
    const framed = html.match(/<li data-new="true"[^>]*>[\s\S]*?<\/li>/g) ?? []
    expect(framed).toHaveLength(1)
    expect(framed[0]).toContain(neu.title)
    // Beide tragen „Neu“: das eine Stunde alte und das zwei Stunden alte Tool
    expect(html.match(/>Neu</g)).toHaveLength(2)
  })

  it('zeigt „Neu“ links in der Zeile mit „Ungeprüft“, bis eine Woche nach dem Hinzufügen', () => {
    const tage = toolEntries.find((entry) => entry.status === 'draft')!
    const alt = toolEntries.find((entry) => entry.id !== tage.id)!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ToolListPage
          modes={[]}
          hiddenIds={new Set()}
          now={NOW}
          addedTimes={{ [tage.id]: NOW - 6 * 24 * 60 * 60 * 1000, [alt.id]: NOW - NEW_BADGE_WINDOW_MS - 1 }}
        />
      </MemoryRouter>,
    )
    expect(html.match(/>Neu</g)).toHaveLength(1)
    expect(html).not.toContain('data-new')
    // Reihenfolge im Eintrag: Titel, Beschreibung, dann „Neu“ vor „Ungeprüft“ in einer Zeile
    const item = html.slice(html.indexOf(tage.title))
    const badgeRow = item.slice(item.indexOf(tage.summary), item.indexOf('</a>'))
    expect(badgeRow).toMatch(/<span class="mt-1\.5 flex[^"]*"><span[^>]*>Neu<\/span><span[^>]*>.*Ungeprüft/)
  })

  it('zeigt ohne neue Tools keinen Hinweis', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ToolListPage modes={[]} hiddenIds={new Set()} now={NOW} addedTimes={{}} />
      </MemoryRouter>,
    )
    expect(html).not.toContain('der letzten Stunde')
    expect(html).not.toContain('data-new')
  })
})
