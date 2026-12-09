import { z } from 'zod'
import { createStoredState } from '../../lib/storedState'
import type { AngleMode, Token } from './engine'
import { resultTokens, type CalculatorState } from './keypad'

// Verlauf der letzten Rechnungen von Standard- und wissenschaftlichem Rechner (wie beim Android-Rechner).
// Dauerhaft auf dem Gerät im localStorage; beide Rechner teilen sich einen Verlauf.

export interface HistoryEntry {
  /** Zeitpunkt der Rechnung (ms) */
  at: number
  /** Eingabe als Bausteine, um sie wieder zu laden; „Ans“ ist schon durch den Wert ersetzt */
  tokens: Token[]
  result: number
  /** Winkelmaß beim Rechnen, damit sin, cos … beim erneuten Laden gleich rechnen */
  angle: AngleMode
}

/** Ältere Einträge fallen heraus */
export const MAX_HISTORY = 100

const tokenSchema = z.object({ value: z.string(), label: z.string(), signClose: z.boolean().optional() })
const entrySchema = z.object({
  at: z.number(),
  tokens: z.array(tokenSchema).min(1),
  result: z.number(),
  angle: z.enum(['deg', 'rad']),
})

/** Gespeicherten Verlauf lesen; kaputte Einträge werden übergangen */
export function parseHistory(raw: string | null): HistoryEntry[] {
  try {
    const data: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(data)) return []
    return data.flatMap((item) => {
      const parsed = entrySchema.safeParse(item)
      return parsed.success ? [parsed.data] : []
    })
  } catch {
    return []
  }
}

/** Taste „Ans“ durch den damaligen Wert ersetzen, sonst rechnet der Eintrag später anders */
function replaceAns(tokens: readonly Token[], ans: number): Token[] {
  // Beschriftung wie im Rechner, negative Werte also „(−5)“
  const label = resultTokens(ans).map((token) => token.label).join('')
  return tokens.map((token) => (token.value === 'ans' ? { value: `(${ans})`, label } : token))
}

/** Hat der Tastendruck eine Rechnung abgeschlossen? Dann der Eintrag für den Verlauf */
export function calculationEntry(before: CalculatorState, after: CalculatorState, at: number): HistoryEntry | undefined {
  if (before.evaluated || !after.evaluated || before.tokens.length === 0) return undefined
  return { at, tokens: replaceAns(before.tokens, before.ans), result: after.ans, angle: before.angle }
}

/** Neuester Eintrag zuerst */
export function addEntry(entries: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...entries].slice(0, MAX_HISTORY)
}

export const expressionText = (entry: HistoryEntry) => entry.tokens.map((token) => token.label).join('')

const ANGLE_FUNCTIONS = /^a?(sin|cos|tan)\($/

/** Hängt das Ergebnis vom Winkelmaß ab? Dann zeigt der Verlauf DEG bzw. RAD an */
export const usesAngle = (entry: HistoryEntry) => entry.tokens.some((token) => ANGLE_FUNCTIONS.test(token.value))

/** Rechnung aus dem Verlauf zum Bearbeiten in die Eingabe laden */
export function loadExpression(state: CalculatorState, entry: HistoryEntry): CalculatorState {
  return { ...state, tokens: [...entry.tokens], evaluated: false, message: '', second: false, angle: entry.angle }
}

/** Erwartet die Eingabe als Nächstes eine Zahl (leer, nach Rechenzeichen oder Klammer auf)? */
const expectsNumber = (tokens: readonly Token[]) => {
  const last = tokens.at(-1)
  return last === undefined || /[-+*/^(]$/.test(last.value)
}

/**
 * Ergebnis aus dem Verlauf einfügen: nach Rechenzeichen anhängen („12 + “ → „12 + 42“),
 * sonst beginnt damit eine neue Eingabe.
 */
export function insertResult(state: CalculatorState, value: number): CalculatorState {
  const base = state.evaluated || !expectsNumber(state.tokens) ? [] : state.tokens
  return { ...state, tokens: [...base, ...resultTokens(value)], evaluated: false, message: '', second: false }
}

function dayKey(time: number): string {
  const date = new Date(time)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

const dateFormat = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Einträge nach Tagen gruppiert: „Heute“, „Gestern“, sonst Datum; neueste zuerst */
export function groupByDay(entries: readonly HistoryEntry[], now = new Date()): { label: string; entries: HistoryEntry[] }[] {
  const today = dayKey(now.getTime())
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime())
  const groups: { key: string; label: string; entries: HistoryEntry[] }[] = []
  for (const entry of entries) {
    const key = dayKey(entry.at)
    let group = groups.at(-1)
    if (group?.key !== key) {
      const label = key === today ? 'Heute' : key === yesterday ? 'Gestern' : dateFormat.format(new Date(entry.at))
      group = { key, label, entries: [] }
      groups.push(group)
    }
    group.entries.push(entry)
  }
  return groups.map(({ label, entries: list }) => ({ label, entries: list }))
}

const STORAGE_KEY = 'shk-calculator-history'

const store = createStoredState<HistoryEntry[]>({
  key: STORAGE_KEY,
  read: () => {
    try {
      return parseHistory(globalThis.localStorage?.getItem(STORAGE_KEY) ?? null)
    } catch {
      return []
    }
  },
  write: (value) => {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch {
      // ohne Speicher gilt der Verlauf bis zum Neuladen
    }
  },
  fallback: [],
})

export const calculatorHistory = {
  useValue: store.useValue,
  add: (entry: HistoryEntry) => store.set(addEntry(store.get(), entry)),
  clear: () => store.set([]),
}
