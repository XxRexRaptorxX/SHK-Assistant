import { createStoredState } from '../../lib/storedState'

// Ein- und ausgeklappte Kategorien und Unterkategorien der Formelsammlung, dauerhaft auf dem Gerät.
// Gespeichert wird nur, was jemand angetippt hat; alles andere folgt dem Grundzustand
// (Kategorien: Einstellung „Kategorien der Formeln eingeklappt“, Unterkategorien: aufgeklappt).

export const COLLAPSED_GROUPS_STORAGE_KEY = 'shk-formula-groups'

/** Gruppen-Schlüssel → eingeklappt (true) bzw. aufgeklappt (false) */
export type CollapsedGroups = Readonly<Record<string, boolean>>

/** Schlüssel einer Kategorie bzw. Unterkategorie, z. B. „Hydraulik“ und „Hydraulik/Pumpen“ */
export const groupKey = (category: string, subcategory?: string) =>
  subcategory === undefined ? category : `${category}/${subcategory}`

export function parseCollapsedGroups(raw: string | null): CollapsedGroups {
  try {
    const data: unknown = raw ? JSON.parse(raw) : {}
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {}
    return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'))
  } catch {
    return {}
  }
}

const collapsedState = createStoredState<CollapsedGroups>({
  key: COLLAPSED_GROUPS_STORAGE_KEY,
  read: () => {
    try {
      return parseCollapsedGroups(globalThis.localStorage?.getItem(COLLAPSED_GROUPS_STORAGE_KEY) ?? null)
    } catch {
      return {}
    }
  },
  write: (value) => {
    try {
      globalThis.localStorage?.setItem(COLLAPSED_GROUPS_STORAGE_KEY, JSON.stringify(value))
    } catch {
      // ohne Speicher gilt der Zustand bis zum Neuladen
    }
  },
  fallback: {},
})

export function useCollapsedGroups(): CollapsedGroups {
  return collapsedState.useValue()
}

export function setGroupCollapsed(key: string, collapsed: boolean): void {
  collapsedState.set({ ...collapsedState.get(), [key]: collapsed })
}

/**
 * Gemerkte Zustände der Kategorien vergessen (Unterkategorien bleiben), damit die umgeschaltete
 * Einstellung sofort für alle Kategorien gilt.
 */
export function resetCategoryStates(): void {
  const current = collapsedState.get()
  collapsedState.set(Object.fromEntries(Object.entries(current).filter(([key]) => key.includes('/'))))
}
