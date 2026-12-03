import { useEffect, useState } from 'react'
import { loadErrorCodes } from './load'
import type { ErrorCodeSetEntry } from './schema'

export type ErrorCodesState =
  | { status: 'loading' }
  | { status: 'ready'; sets: ErrorCodeSetEntry[] }
  /** Datei nicht erreichbar, z. B. erster Aufruf ohne Netz vor dem Vorcachen */
  | { status: 'failed' }

let loaded: ErrorCodesState | undefined

/** Alle Codesätze samt Codes; geladen wird erst, wenn eine Seite sie braucht (enabled) */
export function useErrorCodes(enabled = true): ErrorCodesState {
  const [state, setState] = useState<ErrorCodesState>(loaded ?? { status: 'loading' })
  useEffect(() => {
    if (!enabled || state.status !== 'loading') return
    let cancelled = false
    loadErrorCodes().then(
      (sets) => {
        loaded = { status: 'ready', sets }
        if (!cancelled) setState(loaded)
      },
      () => {
        if (!cancelled) setState({ status: 'failed' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, state.status])
  return state
}
