import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ModuleFavorites } from './ModuleFavorites'
import { SWIPE_THRESHOLD, SwipeFavorite, swipeIntent, swipeOffset } from './SwipeFavorite'
import { FormulaListPage } from '../modules/formulas/FormulaListPage'
import { getContentIndex } from '../search/sources'

describe('Wischen zu den Favoriten', () => {
  it('wischt nur nach rechts und überwiegend waagerecht, sonst scrollt die Seite', () => {
    expect(swipeIntent(4, 2)).toBe('pending')
    expect(swipeIntent(30, 5)).toBe('swipe')
    expect(swipeIntent(-30, 0)).toBe('scroll')
    expect(swipeIntent(10, 40)).toBe('scroll')
  })

  it('begrenzt die Verschiebung und schaltet erst ab der Schwelle', () => {
    expect(swipeOffset(-20)).toBe(0)
    expect(swipeOffset(500)).toBeGreaterThan(SWIPE_THRESHOLD)
    expect(swipeOffset(500)).toBeLessThan(500)
  })

  it('rendert die Zeile als Listeneintrag mit verschiebbarer Zeile', () => {
    const html = renderToStaticMarkup(
      <SwipeFavorite id="formula.x" className="rand" rowClassName="flex">
        Inhalt
      </SwipeFavorite>,
    )
    expect(html).toMatch(/^<li class="relative overflow-hidden rand">/)
    expect(html).toContain('touch-pan-y')
    expect(html).toContain('Inhalt')
  })

  it('macht die Zeilen der Formelliste wischbar', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FormulaListPage hiddenIds={new Set()} collapseCategories={false} collapsedGroups={{}} />
      </MemoryRouter>,
    )
    expect(html).toContain('touch-pan-y')
  })

  it('umrahmt den Favoriten-Block gelb', () => {
    const first = [...getContentIndex().values()].find((entry) => entry.moduleTitle === 'Formeln')!
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ModuleFavorites moduleTitle="Formeln" favoriteIds={new Set([first.id])} />
      </MemoryRouter>,
    )
    expect(html).toContain('border-bar-stripe')
    expect(html).not.toContain('border-brand/40')
  })
})
