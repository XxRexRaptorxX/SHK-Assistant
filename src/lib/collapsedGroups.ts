import { createStoredState } from './storedState'

// Ein- und ausgeklappte Kategorien und Unterkategorien der Übersichten, dauerhaft auf dem Gerät.
// Gespeichert wird nur, was jemand angetippt hat; alles andere folgt dem Grundzustand
// (Kategorien: Einstellung „Kategorien der … eingeklappt“, Unterkategorien: aufgeklappt).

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

function createCollapsedGroups(key: string) {
  const state = createStoredState<CollapsedGroups>({
    key,
    read: () => {
      try {
        return parseCollapsedGroups(globalThis.localStorage?.getItem(key) ?? null)
      } catch {
        return {}
      }
    },
    write: (value) => {
      try {
        globalThis.localStorage?.setItem(key, JSON.stringify(value))
      } catch {
        // ohne Speicher gilt der Zustand bis zum Neuladen
      }
    },
    fallback: {},
  })
  return {
    useValue: state.useValue,
    get: state.get,
    setCollapsed: (group: string, collapsed: boolean) => state.set({ ...state.get(), [group]: collapsed }),
    /**
     * Gemerkte Zustände der Kategorien vergessen (Unterkategorien bleiben), damit die umgeschaltete
     * Einstellung sofort für alle Kategorien gilt.
     */
    resetCategories: () =>
      state.set(Object.fromEntries(Object.entries(state.get()).filter(([group]) => group.includes('/')))),
  }
}

export type CollapsedGroupsStore = ReturnType<typeof createCollapsedGroups>

export const formulaGroups = createCollapsedGroups('shk-formula-groups')
export const toolGroups = createCollapsedGroups('shk-tool-groups')
