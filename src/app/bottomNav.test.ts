import { describe, expect, it } from 'vitest'
import {
  addBottomNavItem,
  BOTTOM_NAV_OPTIONS,
  DEFAULT_BOTTOM_NAV,
  MAX_BOTTOM_NAV_ITEMS,
  moveBottomNavItem,
  removeBottomNavItem,
  resolveBottomNavIds,
  startNavItem,
  toStoredBottomNav,
  visibleBottomNavModules,
} from './bottomNav'
import { modules, workHoursNavItem } from './modules'

describe('Untere Leiste', () => {
  it('hat eindeutige ids und Adressen, der Standard besteht nur aus bekannten ids', () => {
    const ids = BOTTOM_NAV_OPTIONS.map((option) => option.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(BOTTOM_NAV_OPTIONS.map((option) => option.module.path)).size).toBe(ids.length)
    for (const id of DEFAULT_BOTTOM_NAV) expect(ids).toContain(id)
    expect(DEFAULT_BOTTOM_NAV.length).toBeLessThanOrEqual(MAX_BOTTOM_NAV_ITEMS)
  })

  it('bietet in der internen Edition auch den Fehlerfinder an', () => {
    expect(BOTTOM_NAV_OPTIONS.map((option) => option.module)).toContain(modules.errorCodes)
  })

  it('zeigt ohne eigene Wahl die bisherige Leiste', () => {
    expect(visibleBottomNavModules(true)).toEqual([
      startNavItem,
      workHoursNavItem,
      modules.tools,
      modules.formulas,
      modules.converter,
      modules.calculator,
      modules.lexicon,
      modules.favorites,
    ])
  })

  it('übernimmt eigene Auswahl und Reihenfolge, Favoriten erst mit gemerkten Einträgen', () => {
    const stored = ['checklists', 'favorites', 'start']
    expect(visibleBottomNavModules(true, stored)).toEqual([modules.checklists, modules.favorites, startNavItem])
    expect(visibleBottomNavModules(false, stored)).toEqual([modules.checklists, startNavItem])
    expect(visibleBottomNavModules(false, ['favorites'])).toEqual([])
  })

  it('verwirft Unbekanntes und Doppeltes und fällt bei leerer Liste auf den Standard zurück', () => {
    expect(resolveBottomNavIds(['news', 'gibt-es-nicht', 'news', 'tools'])).toEqual(['news', 'tools'])
    expect(resolveBottomNavIds([])).toEqual(DEFAULT_BOTTOM_NAV)
    expect(resolveBottomNavIds(['gibt-es-nicht'])).toEqual(DEFAULT_BOTTOM_NAV)
    const all = BOTTOM_NAV_OPTIONS.map((option) => option.id)
    expect(resolveBottomNavIds(all)).toHaveLength(MAX_BOTTOM_NAV_ITEMS)
  })

  it('speichert den Standard als leere Liste', () => {
    expect(toStoredBottomNav(DEFAULT_BOTTOM_NAV)).toEqual([])
    expect(toStoredBottomNav(['tools', 'start'])).toEqual(['tools', 'start'])
  })

  it('verschiebt, entfernt und ergänzt Einträge mit Grenzen', () => {
    const ids = ['start', 'tools', 'lexicon']
    expect(moveBottomNavItem(ids, 'tools', -1)).toEqual(['tools', 'start', 'lexicon'])
    expect(moveBottomNavItem(ids, 'tools', 1)).toEqual(['start', 'lexicon', 'tools'])
    expect(moveBottomNavItem(ids, 'start', -1)).toEqual(ids)
    expect(moveBottomNavItem(ids, 'lexicon', 1)).toEqual(ids)
    expect(removeBottomNavItem(ids, 'tools')).toEqual(['start', 'lexicon'])
    expect(removeBottomNavItem(['start'], 'start')).toEqual(['start'])
    expect(addBottomNavItem(ids, 'news')).toEqual([...ids, 'news'])
    expect(addBottomNavItem(ids, 'tools')).toEqual(ids)
    expect(addBottomNavItem(ids, 'gibt-es-nicht')).toEqual(ids)
    const full = BOTTOM_NAV_OPTIONS.slice(0, MAX_BOTTOM_NAV_ITEMS).map((option) => option.id)
    const rest = BOTTOM_NAV_OPTIONS[MAX_BOTTOM_NAV_ITEMS]!.id
    expect(addBottomNavItem(full, rest)).toEqual(full)
  })
})
