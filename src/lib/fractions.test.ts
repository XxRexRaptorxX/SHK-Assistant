import { describe, expect, it } from 'vitest'
import { formatFractions, fractionsToAscii, fractionsToUnicode } from './fractions'
import { normalizeForSearch } from './text'

describe('Bruch-Schreibweise', () => {
  it('schreibt Bruchzeichen mit Schrägstrich', () => {
    expect(fractionsToAscii('½″')).toBe('1/2″')
    expect(fractionsToAscii('1 ¼')).toBe('1 1/4')
    expect(fractionsToAscii('2½')).toBe('2 1/2')
    expect(fractionsToAscii('Rp ⅜ × 1 ¼×¾')).toBe('Rp 3/8 × 1 1/4×3/4')
    expect(fractionsToAscii('Quartal (¼ Jahr)')).toBe('Quartal (1/4 Jahr)')
    expect(fractionsToAscii('¾"-Anschlussgewinde')).toBe('3/4"-Anschlussgewinde')
  })

  it('schreibt Zollmaße und Gewinde mit Bruchzeichen', () => {
    expect(fractionsToUnicode('1/2″')).toBe('½″')
    expect(fractionsToUnicode('1 1/4″ (31,8 mm)')).toBe('1 ¼″ (31,8 mm)')
    expect(fractionsToUnicode('1/2" Eck')).toBe('½" Eck')
    expect(fractionsToUnicode('3/4 Zoll')).toBe('¾ Zoll')
    expect(fractionsToUnicode('DN 20 · 3/4″ · Ø 26,9 mm')).toBe('DN 20 · ¾″ · Ø 26,9 mm')
    expect(fractionsToUnicode('22, 18 U, 7/8″')).toBe('22, 18 U, ⅞″')
    expect(fractionsToUnicode('Rp 1/2 und R 1 1/4')).toBe('Rp ½ und R 1 ¼')
    expect(fractionsToUnicode('G 3/4')).toBe('G ¾')
  })

  it('schreibt Bereiche bis zum Zoll-Zeichen um', () => {
    expect(fractionsToUnicode('1/4–3/4″')).toBe('¼–¾″')
    // 5/16 hat kein Bruchzeichen und bleibt
    expect(fractionsToUnicode('Ø 8–28 mm und 5/16–1 1/8″')).toBe('Ø 8–28 mm und 5/16–1 ⅛″')
  })

  it('lässt Schrägstriche ohne Maß unverändert', () => {
    for (const text of [
      '75/65/20 °C',
      'Stecker X20, Kontakt 3/14',
      'V = 4/3 · π · r³',
      'Z1/Z2 = Wärmepumpe 1/2.',
      '1/3 ≈ 3/8',
      '1.22 * (dT / da)^(1/4)',
      'R32/R125/R134a (30/30/40 %)',
      'Ausgabe Deutschland (8/11.17)',
      'VWL 57 … 127/5 IS',
      'https://example.com/1/2"',
      '5/16″',
      'R 1/23',
    ]) {
      expect(fractionsToUnicode(text)).toBe(text)
    }
  })

  it('wählt die Richtung nach der Einstellung', () => {
    expect(formatFractions('Rp ½ und 3/4″', 'unicode')).toBe('Rp ½ und ¾″')
    expect(formatFractions('Rp ½ und 3/4″', 'ascii')).toBe('Rp 1/2 und 3/4″')
    expect(formatFractions('ohne Bruch', 'ascii')).toBe('ohne Bruch')
  })

  it('findet in der Suche beide Schreibweisen', () => {
    expect(normalizeForSearch('1 ¼″')).toBe(normalizeForSearch('1 1/4″'))
    expect(normalizeForSearch('1¼')).toBe('1 1/4')
    expect(normalizeForSearch('⅜')).toBe('3/8')
  })
})
