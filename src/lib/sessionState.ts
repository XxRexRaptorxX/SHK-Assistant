import { createContext, createElement, useCallback, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'

interface Entry {
  /** Tag der letzten Änderung (lokal, YYYY-MM-DD) */
  day: string
  value: unknown
}

/**
 * Eingaben nur im Arbeitsspeicher: Sie überstehen den Wechsel zwischen Seiten,
 * gehen aber beim Schließen/Neuladen der App verloren. Ab einem neuen Tag gelten wieder die Startwerte.
 */
const memory = new Map<string, Entry>()

function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Gemerkter Wert von heute, sonst der Startwert */
export function readSessionValue<T>(key: string, initial: T | (() => T), now = new Date()): T {
  const entry = memory.get(key)
  if (entry && entry.day === today(now)) return entry.value as T
  memory.delete(key)
  return typeof initial === 'function' ? (initial as () => T)() : initial
}

export function writeSessionValue(key: string, value: unknown, now = new Date()): void {
  memory.set(key, { day: today(now), value })
}

/**
 * Wie useState, merkt sich den Wert aber unter `key` bis zum Neustart der App oder zum nächsten Tag.
 * Der Schlüssel muss je Eingabe eindeutig sein, z. B. "formula:<id>:values". Ohne Schlüssel wie useState.
 */
export function useSessionState<T>(key: string | undefined, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() =>
    key === undefined ? (typeof initial === 'function' ? (initial as () => T)() : initial) : readSessionValue(key, initial),
  )
  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      setValue((current) => {
        const next = typeof action === 'function' ? (action as (prev: T) => T)(current) : action
        if (key !== undefined) writeSessionValue(key, next)
        return next
      })
    },
    [key],
  )
  return [value, set]
}

const ScopeContext = createContext<string | undefined>(undefined)

/**
 * Bereich für useScopedState, z. B. "tool:<id>". Mit key={id} verwenden,
 * damit beim Wechsel zu einem anderen Eintrag alle Eingaben neu gelesen werden.
 */
export function SessionScope({ name, children }: { name: string; children: ReactNode }) {
  return createElement(ScopeContext.Provider, { value: name }, children)
}

/**
 * Wie useSessionState, der Schlüssel ist `name` innerhalb des umgebenden SessionScope.
 * Ohne SessionScope (z. B. in Tests oder an anderer Stelle eingebunden) wird nichts gemerkt.
 */
export function useScopedState<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const scope = useContext(ScopeContext)
  return useSessionState(scope === undefined ? undefined : `${scope}:${name}`, initial)
}

/** Für Tests: alle gemerkten Eingaben verwerfen */
export function clearSessionState(): void {
  memory.clear()
}
