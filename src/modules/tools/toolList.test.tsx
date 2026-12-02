import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ToolListPage } from './ToolListPage'
import { toolEntries } from './tools'

const list = (props: Partial<Parameters<typeof ToolListPage>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ToolListPage hiddenIds={new Set()} collapseCategories={false} collapsedGroups={{}} {...props} />
    </MemoryRouter>,
  )

/** Knopf-Zustände: Panel-id → aufgeklappt; Unterkategorien haben „--“ in der id */
const toggles = (html: string) =>
  new Map([...html.matchAll(/aria-expanded="(true|false)" aria-controls="(tool-category-[^"]+)"/g)].map((m) => [m[2]!, m[1] === 'true']))

describe('Tool-Liste', () => {
  it('ordnet in unterteilten Kategorien jedes Tool einer Unterkategorie zu', () => {
    const divided = new Set(toolEntries.filter((entry) => entry.subcategory).map((entry) => entry.category))
    expect([...divided].sort()).toEqual(['Auslegung', 'Montage', 'Wartung'])
    expect(toolEntries.filter((entry) => divided.has(entry.category) && !entry.subcategory).map((entry) => entry.id)).toEqual([])
  })

  it('zeigt Kategorien und Unterkategorien aufgeklappt und klappt Kategorien per Einstellung ein', () => {
    const open = toggles(list())
    expect(open.get('tool-category-montage')).toBe(true)
    expect(open.get('tool-category-montage--elektro')).toBe(true)
    expect([...open.values()].every(Boolean)).toBe(true)

    const closed = list({ collapseCategories: true })
    expect([...toggles(closed)].filter(([id]) => !id.includes('--')).some(([, expanded]) => expanded)).toBe(false)
    expect(closed).toContain('id="tool-category-montage" hidden=""')
  })

  it('nimmt gemerkte Zustände vor dem Grundzustand und zeigt beim Suchen alle Treffer', () => {
    const collapsedGroups = { Wartung: true, 'Montage/Elektro': true }
    const states = toggles(list({ collapsedGroups }))
    expect(states.get('tool-category-wartung')).toBe(false)
    expect(states.get('tool-category-montage--elektro')).toBe(false)
    expect(states.get('tool-category-montage')).toBe(true)

    const found = toggles(list({ collapsedGroups, collapseCategories: true, initialQuery: 'Kabel' }))
    expect(found.size).toBeGreaterThan(0)
    expect([...found.values()].every(Boolean)).toBe(true)
  })
})
