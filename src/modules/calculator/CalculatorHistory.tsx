import { useState } from 'react'
import { secondaryButton } from '../../components/buttons'
import { CalculatorIcon, TrashIcon } from '../../components/icons'
import { formatResult } from './engine'
import { expressionText, groupByDay, usesAngle, type HistoryEntry } from './history'

/**
 * Verlauf statt Tastenfeld: Rechnung antippen lädt sie zum Bearbeiten,
 * Ergebnis antippen fügt es in die Eingabe ein (wie beim Android-Rechner).
 */
export function CalculatorHistory({ entries, onExpression, onResult, onClear, onClose, now }: {
  entries: readonly HistoryEntry[]
  onExpression: (entry: HistoryEntry) => void
  onResult: (entry: HistoryEntry) => void
  onClear: () => void
  onClose: () => void
  /** Für Tests */
  now?: Date
}) {
  // Löschen in zwei Schritten, damit ein versehentlicher Tipp mit Handschuhen nichts verwirft
  const [confirming, setConfirming] = useState(false)
  const groups = groupByDay(entries, now)

  return (
    <section aria-label="Verlauf" className="mt-3 flex h-[22rem] flex-col rounded-2xl border-2 border-line bg-surface">
      <header className="flex items-center gap-2 border-b border-edge p-2">
        <h2 className="flex-1 pl-2 text-lg font-bold">Verlauf</h2>
        {entries.length > 0 &&
          (confirming ? (
            <button
              type="button"
              onClick={() => {
                onClear()
                setConfirming(false)
              }}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-warn px-3 font-bold text-warn-ink"
            >
              <TrashIcon className="size-5" />
              Wirklich löschen?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label="Verlauf löschen"
              title="Verlauf löschen"
              className="flex size-12 items-center justify-center rounded-xl text-[var(--fig-hot)]"
            >
              <TrashIcon className="size-6" />
            </button>
          ))}
        <button
          type="button"
          onClick={onClose}
          aria-label="Zurück zum Tastenfeld"
          title="Zurück zum Tastenfeld"
          className={`${secondaryButton} px-3`}
        >
          <CalculatorIcon className="size-6" />
        </button>
      </header>

      {entries.length === 0 ? (
        <p className="m-auto px-4 text-center text-lg text-muted">Noch keine Rechnungen</p>
      ) : (
        <ol className="flex-1 overflow-y-auto">
          {groups.map((group) => (
            <li key={group.label}>
              <h3 className="sticky top-0 bg-raised px-4 py-1 text-sm font-bold text-muted">{group.label}</h3>
              <ol className="divide-y divide-edge">
                {group.entries.map((entry, index) => {
                  const expression = expressionText(entry)
                  const result = formatResult(entry.result)
                  return (
                    <li key={`${entry.at}-${index}`} className="py-1 text-right">
                      <button
                        type="button"
                        onClick={() => onExpression(entry)}
                        aria-label={`Rechnung übernehmen: ${expression}`}
                        className="flex min-h-11 w-full items-center justify-end gap-2 px-4 text-lg break-all text-muted"
                      >
                        {usesAngle(entry) && (
                          <span className="shrink-0 text-sm font-bold">{entry.angle === 'deg' ? 'DEG' : 'RAD'}</span>
                        )}
                        <span>{expression} =</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResult(entry)}
                        aria-label={`Ergebnis einfügen: ${result}`}
                        className="block min-h-12 w-full px-4 text-right text-2xl font-semibold break-all"
                      >
                        {result}
                      </button>
                    </li>
                  )
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
