import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { isRecentlyAdded, RECENT_TOOL_WINDOW_MS } from './recentTools'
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

  it('umrandet neue Tools in der Liste gelb und nennt sie oben', () => {
    const neu = toolEntries[0]!
    const alt = toolEntries[1]!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ToolListPage
          modes={[]}
          hiddenIds={new Set()}
          now={NOW}
          addedTimes={{ [neu.id]: NOW - 10 * 60 * 1000, [alt.id]: NOW - 2 * RECENT_TOOL_WINDOW_MS }}
        />
      </MemoryRouter>,
    )
    expect(html).toContain('Neues Tool der letzten Stunde')
    expect(html.match(/data-new="true"/g)).toHaveLength(1)
    expect(html).toContain('border-bar-stripe')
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
