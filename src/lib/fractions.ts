// Schreibweise von Brüchen in Maßen und Anteilen: Bruchzeichen („½″“) oder Schrägstrich („1/2″“).
// Inhalte dürfen beide Formen enthalten, die Anzeige folgt der Einstellung.

export type FractionStyle = 'unicode' | 'ascii'

export const FRACTION_STYLES: readonly FractionStyle[] = ['unicode', 'ascii']

/** Bruchzeichen und ihre Schreibweise mit Schrägstrich */
const GLYPHS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅐': '1/7',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
  '⅑': '1/9',
  '⅒': '1/10',
}

const BY_SLASH: Record<string, string> = Object.fromEntries(Object.entries(GLYPHS).map(([glyph, slash]) => [slash, glyph]))

const GLYPH_CLASS = `[${Object.keys(GLYPHS).join('')}]`
const SPACE = '[ \\u00a0]'

/** Ganze Zahl davor (Leerzeichen optional) und Bruchzeichen, z. B. „1 ¼“, „2½“ oder „¾“ */
const GLYPH_PATTERN = new RegExp(`(\\d)?(${SPACE}?)(${GLYPH_CLASS})`, 'g')

/** Bruch mit Schrägstrich, optional mit ganzer Zahl davor, z. B. „1/2“ oder „1 1/4“ */
const SLASH = `(?:(\\d+)(${SPACE}))?(\\d+)\\/(\\d+)`
/** Zoll-Zeichen dahinter, auch am Ende eines Bereichs wie „1/4–3/4″“ */
const INCH_AFTER = `(?=(?:${SPACE}?[–-]${SPACE}?(?:\\d+${SPACE})?\\d+\\/\\d+)*${SPACE}?(?:″|"|”|Zoll|zoll))`
/** Gewinde davor, z. B. „R 1/2“, „Rp 3/4“ oder „G 1 1/4“ */
const THREAD_BEFORE = `(?<=\\b(?:R|Rp|Rc|G)${SPACE})`

const SLASH_PATTERN = new RegExp(
  `(?<![\\d/.,])(?:${SLASH}${INCH_AFTER}|${THREAD_BEFORE}${SLASH}(?![\\d/]))`,
  'g',
)

const MAY_CONTAIN_FRACTION = new RegExp(`\\/|${GLYPH_CLASS}`)

/** „1 ¼“ → „1 1/4“, „2½“ → „2 1/2“. Wandelt jedes Bruchzeichen um. */
export function fractionsToAscii(text: string): string {
  return text.replace(GLYPH_PATTERN, (_match, whole: string | undefined, space: string, glyph: string) =>
    whole ? `${whole}${space || ' '}${GLYPHS[glyph]}` : `${space}${GLYPHS[glyph]}`,
  )
}

/**
 * „1/2″“ → „½″“, „1 1/4″“ → „1 ¼″“, „Rp 3/4“ → „Rp ¾“. Nur Maße mit Zoll-Zeichen oder Gewinde,
 * damit Angaben wie „75/65/20 °C“, „Kontakt 3/14“ oder „4/3 · π“ unverändert bleiben.
 * Brüche ohne eigenes Bruchzeichen (z. B. 5/16) bleiben mit Schrägstrich.
 */
export function fractionsToUnicode(text: string): string {
  return text.replace(
    SLASH_PATTERN,
    (match, ...groups: (string | undefined)[]) => {
      // Gruppen 1–4: Zoll-Maß, Gruppen 5–8: Gewinde
      const [whole, space, num, den] = groups[2] !== undefined ? groups.slice(0, 4) : groups.slice(4, 8)
      const glyph = BY_SLASH[`${num}/${den}`]
      if (!glyph) return match
      return whole ? `${whole}${space}${glyph}` : glyph
    },
  )
}

/** Text in der gewählten Schreibweise */
export function formatFractions(text: string, style: FractionStyle): string {
  if (!MAY_CONTAIN_FRACTION.test(text)) return text
  return style === 'ascii' ? fractionsToAscii(text) : fractionsToUnicode(text)
}
