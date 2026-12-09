import { useEffect, useRef, useState } from 'react'
import { ClockIcon } from '../../components/icons'
import { useSessionState } from '../../lib/sessionState'
import {
  INITIAL_STATE,
  keyForKeyboard,
  press,
  scientificKeys,
  screen,
  STANDARD_KEYS,
  type CalculatorState,
  type Key,
  type KeyStyle,
} from './keypad'
import { CalculatorHistory } from './CalculatorHistory'
import { calculatorHistory, calculationEntry, insertResult, loadExpression, type HistoryEntry } from './history'

const KEY_STYLES: Record<KeyStyle, string> = {
  digit: 'border border-edge bg-surface text-ink',
  operator: 'bg-raised font-bold text-accent',
  function: 'bg-raised text-ink',
  equals: 'bg-accent font-bold text-accent-ink',
  clear: 'bg-warn font-bold text-warn-ink',
}

/** Taschenrechner bzw. wissenschaftlicher Rechner: Anzeige und Tastenfeld */
export function KeypadCalculator({ mode, initialState = INITIAL_STATE, initialHistoryOpen = false }: {
  mode: 'standard' | 'scientific'
  /** Für Tests */
  initialState?: CalculatorState
  /** Für Tests */
  initialHistoryOpen?: boolean
}) {
  // Eingabe und Speicher bleiben bis zum Neustart der App bzw. bis zum nächsten Tag erhalten
  const [state, setState] = useSessionState(`calculator:${mode}`, initialState)
  const [historyOpen, setHistoryOpen] = useState(initialHistoryOpen)
  const history = calculatorHistory.useValue()
  const scientific = mode === 'scientific'
  const keys = scientific ? scientificKeys(state.second, state.angle) : STANDARD_KEYS
  const { input, preview } = screen(state)

  // Aktueller Stand, damit ein Tastendruck weiß, ob er eine Rechnung abschließt (→ Verlauf)
  const stateRef = useRef(state)
  stateRef.current = state
  const pressKey = (key: Key) => {
    const before = stateRef.current
    const after = press(before, key)
    stateRef.current = after
    setState(after)
    const entry = calculationEntry(before, after, Date.now())
    if (entry) calculatorHistory.add(entry)
  }
  const fromHistory = (change: (current: CalculatorState) => CalculatorState) => {
    const next = change(stateRef.current)
    stateRef.current = next
    setState(next)
    setHistoryOpen(false)
  }

  // Computertastatur: aktuelle Tastenbelegung ohne neues Abonnieren bei jedem Tastendruck
  const keysRef = useRef(keys)
  keysRef.current = keys
  const pressKeyRef = useRef(pressKey)
  pressKeyRef.current = pressKey
  const historyOpenRef = useRef(historyOpen)
  historyOpenRef.current = historyOpen
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      // Esc schließt zuerst den Verlauf, statt die Eingabe zu löschen
      if (event.key === 'Escape' && historyOpenRef.current) {
        event.preventDefault()
        setHistoryOpen(false)
        return
      }
      const key = keyForKeyboard(event, keysRef.current)
      if (!key) return
      event.preventDefault()
      pressKeyRef.current(key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="mx-auto max-w-md">
      <div className={`rounded-2xl border-2 border-line bg-surface text-right ${scientific ? 'px-4 py-2' : 'p-4'}`}>
        <div className="flex min-h-6 items-center justify-between gap-2 text-base text-muted">
          <span className="flex items-center gap-2 text-sm font-bold">
            <button
              type="button"
              onClick={() => setHistoryOpen((open) => !open)}
              aria-label="Verlauf"
              aria-expanded={historyOpen}
              title="Verlauf"
              className={`-my-1 -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full ${
                historyOpen ? 'bg-raised text-accent' : 'text-muted'
              }`}
            >
              <ClockIcon className="size-6" />
            </button>
            {scientific && <span>{state.angle === 'deg' ? 'DEG' : 'RAD'}</span>}
            {scientific && state.second && <span className="text-accent">2nd</span>}
          </span>
          <span className="break-all">{state.previous}</span>
        </div>
        <output
          aria-live="polite"
          aria-label="Eingabe"
          className={`mt-1 block min-h-12 font-semibold break-all ${state.evaluated ? 'text-4xl' : 'text-3xl'}`}
        >
          {input}
        </output>
        <p className="min-h-8 text-xl text-muted" aria-live="polite">
          {state.message ? (
            <span className="rounded-lg bg-warn px-2 font-semibold text-warn-ink">{state.message}</span>
          ) : (
            preview && `= ${preview}`
          )}
        </p>
      </div>

      {historyOpen ? (
        <CalculatorHistory
          entries={history}
          onExpression={(entry: HistoryEntry) => fromHistory((current) => loadExpression(current, entry))}
          onResult={(entry: HistoryEntry) => fromHistory((current) => insertResult(current, entry.result))}
          onClear={calculatorHistory.clear}
          onClose={() => setHistoryOpen(false)}
        />
      ) : (
        <div className={`mt-3 grid ${scientific ? 'grid-cols-5 gap-1.5' : 'grid-cols-4 gap-2'}`}>
          {keys.map((key: Key) => {
            const pressed = key.kind === 'action' && key.action === 'second' ? state.second : undefined
            return (
              <button
                key={key.id}
                type="button"
                aria-label={key.aria}
                aria-pressed={pressed}
                onClick={() => pressKey(key)}
                className={`rounded-2xl select-none active:scale-95 ${
                  scientific ? 'min-h-12 text-lg' : 'min-h-16 text-2xl'
                } ${KEY_STYLES[key.style]} ${pressed ? 'ring-2 ring-accent' : ''} ${
                  key.kind === 'digit' ? 'font-semibold' : ''
                }`}
              >
                {/* Zeichen der Taste „letzte Eingabe löschen“ rot */}
                {key.kind === 'action' && key.action === 'back' ? (
                  <span className="text-[var(--fig-hot)]">{key.label}</span>
                ) : (
                  key.label
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
