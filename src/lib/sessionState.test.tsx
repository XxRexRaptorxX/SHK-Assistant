import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { clearSessionState, readSessionValue, SessionScope, useScopedState, useSessionState, writeSessionValue } from './sessionState'

afterEach(() => clearSessionState())

function Show({ storageKey }: { storageKey: string }) {
  const [value] = useSessionState(storageKey, () => 'start')
  return <span>{value}</span>
}

function ShowScoped() {
  const [value] = useScopedState('feld', 'start')
  return <span>{value}</span>
}

describe('Eingaben bis Neustart oder Tageswechsel merken', () => {
  it('liefert ohne gemerkten Wert den Startwert (auch als Funktion)', () => {
    expect(readSessionValue('a', 1)).toBe(1)
    expect(readSessionValue('a', () => 2)).toBe(2)
    expect(renderToStaticMarkup(<Show storageKey="x" />)).toBe('<span>start</span>')
  })

  it('liefert den gemerkten Wert am selben Tag', () => {
    writeSessionValue('x', 'gemerkt', new Date(2026, 11, 8, 6, 0))
    expect(readSessionValue('x', 'start', new Date(2026, 11, 8, 23, 59))).toBe('gemerkt')
  })

  it('gibt den gemerkten Wert an neu geöffnete Bausteine weiter', () => {
    writeSessionValue('x', 'gemerkt')
    expect(renderToStaticMarkup(<Show storageKey="x" />)).toBe('<span>gemerkt</span>')
    expect(renderToStaticMarkup(<Show storageKey="y" />)).toBe('<span>start</span>')
  })

  it('verwirft gemerkte Werte ab dem nächsten Tag', () => {
    writeSessionValue('x', 'gestern', new Date(2026, 11, 7, 23, 59))
    expect(readSessionValue('x', 'start', new Date(2026, 11, 8, 0, 1))).toBe('start')
    // Auch danach bleibt der alte Wert weg
    expect(readSessionValue('x', 'start', new Date(2026, 11, 7, 23, 59))).toBe('start')
  })

  it('liest im Bereich (z. B. je Tool) unter „Bereich:Name“', () => {
    writeSessionValue('tool:a:feld', 'gemerkt')
    expect(renderToStaticMarkup(<SessionScope name="tool:a"><ShowScoped /></SessionScope>)).toBe('<span>gemerkt</span>')
    expect(renderToStaticMarkup(<SessionScope name="tool:b"><ShowScoped /></SessionScope>)).toBe('<span>start</span>')
  })

  it('merkt ohne Bereich nichts', () => {
    writeSessionValue('feld', 'gemerkt')
    expect(renderToStaticMarkup(<ShowScoped />)).toBe('<span>start</span>')
  })
})
