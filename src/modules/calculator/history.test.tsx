import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CalculatorHistory } from './CalculatorHistory'
import {
  addEntry,
  calculationEntry,
  expressionText,
  groupByDay,
  insertResult,
  loadExpression,
  MAX_HISTORY,
  parseHistory,
  type HistoryEntry,
} from './history'
import { KeypadCalculator } from './KeypadCalculator'
import { INITIAL_STATE, press, scientificKeys, screen, STANDARD_KEYS, type CalculatorState, type Key } from './keypad'

const SCIENTIFIC = scientificKeys(false, 'deg')

function type(sequence: string, keys: Key[] = STANDARD_KEYS, start: CalculatorState = INITIAL_STATE): CalculatorState {
  return sequence.split(' ').reduce((state, id) => press(state, keys.find((key) => key.id === id)!), start)
}

/** Letzter Tastendruck einer Folge als Verlaufseintrag */
function entryFor(sequence: string, keys: Key[] = STANDARD_KEYS, start: CalculatorState = INITIAL_STATE, at = 0) {
  const ids = sequence.split(' ')
  const before = type(ids.slice(0, -1).join(' '), keys, start)
  return calculationEntry(before, type(ids.at(-1)!, keys, before), at)
}

const entry = (at: number, result = 1): HistoryEntry => ({
  at,
  tokens: [{ value: String(result), label: String(result) }],
  result,
  angle: 'deg',
})

describe('Verlauf der Taschenrechner', () => {
  it('nimmt eine Rechnung beim „=“ auf, aber nicht bei Fehlern oder erneutem „=“', () => {
    const added = entryFor('d1 d2 plus d3 equals', STANDARD_KEYS, INITIAL_STATE, 1000)
    expect(added).toMatchObject({ at: 1000, result: 15, angle: 'deg' })
    expect(expressionText(added!)).toBe('12+3')

    const done = type('d1 d2 plus d3 equals')
    expect(calculationEntry(done, type('equals', STANDARD_KEYS, done), 0)).toBeUndefined()
    expect(entryFor('d1 divide d0 equals')).toBeUndefined()
    expect(entryFor('d5 plus d1')).toBeUndefined()
  })

  it('ersetzt „Ans“ durch den damaligen Wert', () => {
    const first = type('d2 minus d7 equals', SCIENTIFIC)
    const added = entryFor('clear ans multiply d2 equals', SCIENTIFIC, first)
    expect(expressionText(added!)).toBe('(−5)×2')
    expect(added!.result).toBe(-10)
    // Geladen rechnet der Eintrag auch bei anderem „Ans“ gleich
    const loaded = loadExpression({ ...INITIAL_STATE, ans: 100 }, added!)
    expect(screen(loaded).preview).toBe('-10')
  })

  it('lädt eine Rechnung mit ihrem Winkelmaß zum Bearbeiten', () => {
    const rad = type('angle sin d1 equals', SCIENTIFIC)
    const added = entryFor('sin d3 d0 equals', SCIENTIFIC)!
    const loaded = loadExpression(rad, added)
    expect(loaded).toMatchObject({ angle: 'deg', evaluated: false })
    expect(screen(loaded)).toEqual({ input: 'sin(30', preview: '0,5' })
  })

  it('fügt ein Ergebnis nach Rechenzeichen an, sonst beginnt es eine neue Eingabe', () => {
    expect(screen(insertResult(type('d1 d2 plus'), 42)).input).toBe('12+42')
    expect(screen(insertResult(type('d1 d2'), 42)).input).toBe('42')
    expect(screen(insertResult(type('d1 plus d2 equals'), -7)).input).toBe('(−7)')
    // Mit dem eingefügten Ergebnis lässt sich weiterrechnen
    expect(type('plus d1 equals', STANDARD_KEYS, insertResult(INITIAL_STATE, 1.5)).ans).toBe(2.5)
  })

  it('führt den neuesten Eintrag zuerst und begrenzt die Länge', () => {
    let list: HistoryEntry[] = []
    for (let i = 0; i < MAX_HISTORY + 5; i += 1) list = addEntry(list, entry(i))
    expect(list).toHaveLength(MAX_HISTORY)
    expect(list[0]!.at).toBe(MAX_HISTORY + 4)
  })

  it('liest gespeicherte Einträge und übergeht kaputte', () => {
    const raw = JSON.stringify([entry(1), { at: 'x' }, { ...entry(2), tokens: [] }, entry(3)])
    expect(parseHistory(raw).map((e) => e.at)).toEqual([1, 3])
    expect(parseHistory('kein json')).toEqual([])
    expect(parseHistory(null)).toEqual([])
  })

  it('gruppiert nach Heute, Gestern und Datum', () => {
    const now = new Date(2026, 11, 9, 15)
    const groups = groupByDay(
      [entry(new Date(2026, 11, 9, 8).getTime()), entry(new Date(2026, 11, 8, 23).getTime()), entry(new Date(2026, 10, 30).getTime())],
      now,
    )
    expect(groups.map((g) => g.label)).toEqual(['Heute', 'Gestern', '30.11.2026'])
  })

  it('zeigt Rechnung und Ergebnis als Tippziele und meldet leeren Verlauf', () => {
    const noop = () => {}
    const sin = entryFor('sin d3 d0 equals', SCIENTIFIC, INITIAL_STATE, new Date(2026, 11, 9).getTime())!
    const html = renderToStaticMarkup(
      <CalculatorHistory entries={[sin]} onExpression={noop} onResult={noop} onClear={noop} onClose={noop} now={new Date(2026, 11, 9, 12)} />,
    )
    expect(html).toContain('aria-label="Rechnung übernehmen: sin(30"')
    expect(html).toContain('aria-label="Ergebnis einfügen: 0,5"')
    expect(html).toContain('>DEG</span>')
    expect(html).toContain('>Heute</h3>')
    expect(html).toContain('aria-label="Verlauf löschen"')

    const empty = renderToStaticMarkup(
      <CalculatorHistory entries={[]} onExpression={noop} onResult={noop} onClear={noop} onClose={noop} />,
    )
    expect(empty).toContain('Noch keine Rechnungen')
    expect(empty).not.toContain('Verlauf löschen')
  })

  it('ersetzt im Rechner das Tastenfeld durch den Verlauf', () => {
    const closed = renderToStaticMarkup(<KeypadCalculator mode="standard" />)
    expect(closed).toContain('aria-label="Verlauf" aria-expanded="false"')
    const open = renderToStaticMarkup(<KeypadCalculator mode="standard" initialHistoryOpen />)
    expect(open).toContain('aria-expanded="true"')
    expect(open).toContain('<section aria-label="Verlauf"')
    expect(open).not.toContain('aria-label="Alles löschen"')
  })
})
