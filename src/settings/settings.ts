import { FRACTION_STYLES, type FractionStyle } from '../lib/fractions'
import { createStoredState } from '../lib/storedState'

// Persönliche Einstellungen. Reine Anzeige-Vorlieben, daher localStorage statt IndexedDB.

export const SETTINGS_STORAGE_KEY = 'shk-settings'

export interface Settings {
  /** Umrechner: unübliche Einheiten ausblenden (Standard: aus) */
  hideRareUnits: boolean
  /** Umrechner: ausgeschriebene Einheitennamen hinter den Einheiten (Standard: an) */
  showUnitNames: boolean
  /** Handy schütteln öffnet „Fehler melden“ (Standard: an) */
  shakeToReport: boolean
  /** Formeln in einer Zeile mit / statt als Bruch (Standard: aus) */
  linearFormulas: boolean
  /** Rechner: Ergebnis als Rechenweg mit eingesetzten Zahlen (Standard: aus) */
  showWorking: boolean
  /** Formelsammlung: Kategorien beim Öffnen eingeklappt (Standard: aus) */
  collapseFormulaCategories: boolean
  /** Tools: Kategorien beim Öffnen eingeklappt (Standard: aus) */
  collapseToolCategories: boolean
  /** Brüche in Maßen und Anteilen als Bruchzeichen „½″“ oder mit Schrägstrich „1/2″“ (Standard: Bruchzeichen) */
  fractionStyle: FractionStyle
  /** Gewählte Modi (ids aus content/modes); leer = „Alles“ (Standard) */
  modes: string[]
  /** Untere Leiste: ids aus BOTTOM_NAV_OPTIONS in Reihenfolge; leer = Standardauswahl */
  bottomNav: string[]
}

export const DEFAULT_SETTINGS: Settings = {
  hideRareUnits: false,
  showUnitNames: true,
  shakeToReport: true,
  linearFormulas: false,
  showWorking: false,
  collapseFormulaCategories: false,
  collapseToolCategories: false,
  fractionStyle: 'unicode',
  modes: [],
  bottomNav: [],
}

/** Liste von ids ohne Doppelte; alles andere als ein Array fällt auf den Standard zurück */
function idList(value: unknown, fallback: string[]): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : fallback
}

type FlagKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

/** Liest gespeicherte Einstellungen; Unbekanntes oder Kaputtes fällt auf die Standardwerte zurück. */
export function parseSettings(raw: string | null): Settings {
  try {
    const data: unknown = raw ? JSON.parse(raw) : {}
    const record = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
    const flag = (key: FlagKey): boolean => (typeof record[key] === 'boolean' ? record[key] : DEFAULT_SETTINGS[key])
    return {
      hideRareUnits: flag('hideRareUnits'),
      showUnitNames: flag('showUnitNames'),
      shakeToReport: flag('shakeToReport'),
      linearFormulas: flag('linearFormulas'),
      showWorking: flag('showWorking'),
      collapseFormulaCategories: flag('collapseFormulaCategories'),
      collapseToolCategories: flag('collapseToolCategories'),
      fractionStyle: FRACTION_STYLES.find((style) => style === record.fractionStyle) ?? DEFAULT_SETTINGS.fractionStyle,
      modes: idList(record.modes, DEFAULT_SETTINGS.modes),
      bottomNav: idList(record.bottomNav, DEFAULT_SETTINGS.bottomNav),
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

const settingsState = createStoredState<Settings>({
  key: SETTINGS_STORAGE_KEY,
  read: () => {
    try {
      return parseSettings(globalThis.localStorage?.getItem(SETTINGS_STORAGE_KEY) ?? null)
    } catch {
      return DEFAULT_SETTINGS
    }
  },
  write: (value) => {
    try {
      globalThis.localStorage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(value))
    } catch {
      // ohne Speicher gilt die Einstellung bis zum Neuladen
    }
  },
  fallback: DEFAULT_SETTINGS,
})

export function useSettings(): Settings {
  return settingsState.useValue()
}

export function updateSettings(change: Partial<Settings>): void {
  settingsState.set({ ...settingsState.get(), ...change })
}
