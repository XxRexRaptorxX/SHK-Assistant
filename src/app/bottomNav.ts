import { HomeIcon } from '../components/icons'
import { isInternalEdition } from '../config/edition'
import { modules, workHoursNavItem, type AppModule } from './modules'

// Untere Leiste: welche Bereiche darin stehen und in welcher Reihenfolge, wählbar in den Einstellungen

export const startNavItem: AppModule = { path: '/', title: 'Start', description: 'Startseite', icon: HomeIcon }

export interface BottomNavOption {
  /** Wird in den Einstellungen gespeichert, darf sich daher nicht ändern */
  id: string
  module: AppModule
}

/** Alles, was in die untere Leiste darf, in der Reihenfolge der Auswahlliste */
export const BOTTOM_NAV_OPTIONS: readonly BottomNavOption[] = [
  { id: 'start', module: startNavItem },
  { id: 'workHours', module: workHoursNavItem },
  { id: 'tools', module: modules.tools },
  { id: 'formulas', module: modules.formulas },
  { id: 'converter', module: modules.converter },
  { id: 'calculator', module: modules.calculator },
  { id: 'lexicon', module: modules.lexicon },
  { id: 'checklists', module: modules.checklists },
  // Alle Codesätze sind intern: in der öffentlichen Edition gibt es den Bereich nicht
  ...(isInternalEdition ? [{ id: 'errorCodes', module: modules.errorCodes }] : []),
  { id: 'news', module: modules.news },
  { id: 'expert', module: modules.expert },
  { id: 'favorites', module: modules.favorites },
]

/** Standardauswahl: Start, Stundenzettel, die Hauptmodule und Favoriten ganz rechts */
export const DEFAULT_BOTTOM_NAV: readonly string[] = [
  'start',
  'workHours',
  'tools',
  'formulas',
  'converter',
  'calculator',
  'lexicon',
  'favorites',
]

/** Mehr passen auf schmalen Handys nicht lesbar nebeneinander */
export const MAX_BOTTOM_NAV_ITEMS = 8

const optionsById = new Map(BOTTOM_NAV_OPTIONS.map((option) => [option.id, option]))

export function bottomNavOption(id: string): BottomNavOption | undefined {
  return optionsById.get(id)
}

/** Gewählte ids in Reihenfolge. Unbekanntes und Doppeltes fällt weg, leer heißt Standard. */
export function resolveBottomNavIds(stored: readonly string[]): string[] {
  const chosen = [...new Set(stored)].filter((id) => optionsById.has(id)).slice(0, MAX_BOTTOM_NAV_ITEMS)
  return chosen.length > 0 ? chosen : [...DEFAULT_BOTTOM_NAV]
}

/** Speicherform: der Standard als leere Liste, damit spätere Änderungen am Standard auch ankommen */
export function toStoredBottomNav(ids: readonly string[]): string[] {
  const isDefault = ids.length === DEFAULT_BOTTOM_NAV.length && ids.every((id, index) => id === DEFAULT_BOTTOM_NAV[index])
  return isDefault ? [] : [...ids]
}

/** Verschiebt einen Eintrag um `delta` Plätze, am Rand bleibt alles, wie es ist */
export function moveBottomNavItem(ids: readonly string[], id: string, delta: number): string[] {
  const from = ids.indexOf(id)
  const to = from + delta
  const next = [...ids]
  if (from < 0 || to < 0 || to >= ids.length) return next
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

/** Nimmt einen Eintrag heraus, der letzte bleibt stehen */
export function removeBottomNavItem(ids: readonly string[], id: string): string[] {
  return ids.length > 1 ? ids.filter((other) => other !== id) : [...ids]
}

/** Hängt einen Eintrag hinten an, solange Platz ist */
export function addBottomNavItem(ids: readonly string[], id: string): string[] {
  if (ids.includes(id) || ids.length >= MAX_BOTTOM_NAV_ITEMS || !optionsById.has(id)) return [...ids]
  return [...ids, id]
}

/** Reiter der unteren Leiste in gewählter Reihenfolge. Favoriten erst, wenn etwas gemerkt ist. */
export function visibleBottomNavModules(hasFavorites: boolean, stored: readonly string[] = []): AppModule[] {
  return resolveBottomNavIds(stored)
    .flatMap((id) => optionsById.get(id)?.module ?? [])
    .filter((module) => hasFavorites || module !== modules.favorites)
}
