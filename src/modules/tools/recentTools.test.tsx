import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { isRecentlyAdded, NEW_BADGE_WINDOW_MS, RECENT_TOOL_WINDOW_MS } from './recentTools'
import { ToolListPage } from './ToolListPage'
import { toolEntries } from './tools'

const NOW = Date.parse('2026-12-01T12:00:00Z')

describe('Neue Tools hervorheben', () => {
  it('gilt eine Stunde nach dem Hinzufügen als neu', () => {
    const times = { 'tool.a': NOW - 30 * 60 * 1000, 'tool.b': NOW - RECENT_TOOL_WINDOW_MS - 1 }
    expect(isRecentlyAdded('tool.a', times, NOW)).toBe(true)
    expect(isRecentlyAdded('tool.b', times, NOW)).toBe(false)
    expect(isRecentlyAdded('tool.unbekannt', times, NOW)).toBe(false)
  })

  it('umrandet Tools der letzten Stunde gelb und nennt sie oben, ohne Überschrift', () => {
    const neu = toolEntries[0]!
    const woche = toolEntries[1]!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ToolListPage
          modes={[]}
          hiddenIds={new Set()}
          now={NOW}
          addedTimes={{ [neu.id]: NOW - 10 * 60 * 1000, [woche.id]: NOW - 2 * RECENT_TOOL_WINDOW_MS }}
        />
      </MemoryRouter>,
    )
    expect(html).toContain('aria-label="Neue Tools der letzten Stunde"')
    expect(html).not.toContain('<h2 id="new-tools-heading"')
    expect(html.match(/data-new="true"/g)).toHaveLength(1)
    // Übersicht oben: nur das Tool der letzten Stunde
    const overview = html.slice(html.indexOf('aria-label="Neue Tools der letzten Stunde"'), html.indexOf('</section>'))
    expect(overview).toContain(neu.title)
    // „Neu“ bleibt zentriert über den Links stehen
    expect(overview).toMatch(/<p class="flex justify-center"><span[^>]*>Neu<\/span><\/p>/)
    expect(overview).not.toContain(woche.title)
  })

  it('zeigt „Neu“ vor dem Namen bis eine Woche nach dem Hinzufügen', () => {
    const tage = toolEntries[0]!
    const alt = toolEntries[1]!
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
    // Nur in der Liste, die Übersicht oben gibt es ohne Tool der letzten Stunde nicht
    expect(html.match(/>Neu</g)).toHaveLength(1)
    expect(html).not.toContain('data-new')
    expect(html).not.toContain('Neue Tools der letzten Stunde')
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
