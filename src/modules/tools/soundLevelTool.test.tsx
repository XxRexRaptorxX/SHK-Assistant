import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { isSoundLevelTool } from './schema'
import { levelColor, SoundLevelLookup } from './SoundLevelLookup'
import {
  checkSoundLevelTool,
  referenceUnitOf,
  compareLevel,
  sortedReferences,
  soundLevelToolSchema,
  type SoundLevelTool,
} from './soundLevelTool'
import { filterTools, toolEntries, toolSearchDocuments } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.laermpegel')
if (!entry || !isSoundLevelTool(entry)) throw new Error('Lautstärke-Tool erwartet')
const tool: SoundLevelTool = entry

// Testdaten, keine Fachinhalte
const sample = soundLevelToolSchema.parse({
  id: 'tool.test',
  visibility: 'internal',
  status: 'draft',
  source: 'Test',
  verifiedBy: '',
  verifiedAt: '',
  kind: 'soundLevel',
  title: 'Test',
  summary: 'Test',
  description: 'Test',
  tags: ['heizung'],
  input: { label: 'Pegel', unit: 'dB' },
  referenceUnit: 'dB',
  references: [
    { key: 'leise', label: 'Leise', level: 10, source: 'Q' },
    { key: 'mittelA', label: 'Mittel A', level: 50, range: { min: 40, max: 60 }, distance: '1 m', source: 'Q' },
    { key: 'mittelB', label: 'Mittel B', level: 50, source: 'Q' },
    { key: 'laut', label: 'Laut', level: 90, source: 'Q' },
  ],
  categories: [
    {
      key: 'alpha',
      title: 'Betrieb Testgerät',
      regulation: 'Testregel',
      edition: 'Stand 01.01.2020',
      keywords: ['Außengerät'],
      quantity: 'Testgröße',
      columns: [
        { label: 'tags', unit: 'dB(A)' },
        { label: 'nachts', unit: 'dB(A)' },
      ],
      rows: [{ label: 'Gebiet X', values: [55, 40] }],
      source: 'Q',
    },
    { key: 'beta', title: 'Offen', regulation: 'Norm', columns: [{ label: 'Wert', unit: 'dB(A)' }], todo: 'TODO: Inhalt fehlt. Test' },
  ],
  closingNote: 'Testhinweis',
})

describe('Lautstärke einordnen und Lärm-Höchstwerte', () => {
  it('Inhalt ist fehlerfrei und in Suche und Tool-Filter', () => {
    expect(checkSoundLevelTool(tool)).toEqual([])
    const doc = toolSearchDocuments().find((candidate) => candidate.id === 'tool.laermpegel')
    expect(doc?.keywords).toContain('Normale Unterhaltung')
    expect(doc?.keywords).toContain('Luftwärmepumpe')
    for (const query of ['Lärm', 'Gehörschutz', 'Luftwärmepumpe', 'Unterhaltung']) {
      expect(filterTools(toolEntries, query).map((candidate) => candidate.id)).toContain('tool.laermpegel')
    }
  })

  it('rechnet die BEG-Spalte als Ökodesign außen minus 10 dB', () => {
    const category = tool.categories.find((candidate) => candidate.key === 'waermepumpeGeraet')!
    expect(category.columns.map((column) => `${column.label} ${column.note}`)).toEqual(['Ökodesign innen', 'Ökodesign außen', 'BEG außen ab 2026'])
    expect(category.rows.length).toBe(4)
    for (const row of category.rows) expect(row.values[2]).toBe(row.values[1]! - 10)
  })

  it('ordnet einen Pegel zwischen den Vergleichswerten ein', () => {
    const result = compareLevel(sample, 45)
    expect(result.nearest.map((reference) => reference.key)).toEqual(['mittelA', 'mittelB'])
    expect(result.quieter?.key).toBe('leise')
    expect(result.louder?.key).toBe('mittelA')
    // Gleich laut zählt weder als leiser noch als lauter
    const exact = compareLevel(sample, 50)
    expect(exact.quieter?.key).toBe('leise')
    expect(exact.louder?.key).toBe('laut')
    expect(compareLevel(sample, 5).quieter).toBeUndefined()
    expect(compareLevel(sample, 200).louder).toBeUndefined()
    expect(compareLevel(sample, 95).nearest.map((reference) => reference.key)).toEqual(['laut'])
  })

  it('sortiert die Lärmskala vom leisesten zum lautesten Geräusch', () => {
    const levels = sortedReferences(tool).map((reference) => reference.level)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
  })

  it('zeigt im Vergleich das ähnlichste Geräusch und nur die Nachbarn, die nicht schon genannt sind', () => {
    const card = (level: string) => {
      const html = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialLevel={level} />)
      return html.slice(html.indexOf('aria-label="Vergleich"'), html.indexOf('</article>'))
    }
    const between = card('45')
    expect(between).toContain('>45<')
    expect(between).toContain('Mittel A oder Mittel B')
    // Zwei ähnlichste: kein „Ihr Wert … lauter“, nur der leisere Nachbar
    expect(between).not.toContain('Ihr Wert')
    expect(between).toContain('35 dB lauter als')
    expect(between).not.toContain('leiser als')
    const above = card('95')
    expect(above).toContain('Laut')
    expect(above).toContain('Ihr Wert 5 dB lauter')
    expect(above).toContain('Lauter als alle Vergleichswerte')
    const exact = card('50')
    expect(exact).not.toContain('Ihr Wert')
    expect(exact).toContain('40 dB leiser als')
    expect(exact).toContain('40 dB lauter als')
  })

  it('meldet fehlerhafte Inhalte', () => {
    expect(checkSoundLevelTool(sample)).toEqual([])
    const broken = soundLevelToolSchema.parse({
      ...sample,
      status: 'verified',
      verifiedBy: 'T',
      verifiedAt: '2026-01-01',
      references: [
        ...sample.references,
        { key: 'leise', label: 'Doppelt', level: 31, range: { min: 20, max: 40 }, source: 'Q' },
      ],
      categories: [
        {
          ...sample.categories[0],
          edition: undefined,
          rows: [
            { label: 'Zu wenig', values: [1] },
            { label: 'Ohne Grund', values: [null, 2] },
          ],
        },
        { ...sample.categories[1], todo: 'Fehlt' },
        { key: 'gamma', title: 'Leer', regulation: 'R', columns: [{ label: 'W', unit: 'dB' }] },
      ],
    })
    expect(checkSoundLevelTool(broken)).toEqual([
      'references: key "leise" doppelt vergeben',
      'references (Doppelt): level muss der gerundete Mittelwert von range sein',
      'categories (Betrieb Testgerät): edition fehlt',
      'categories (Betrieb Testgerät), Zu wenig: 1 Werte, aber 2 Spalten',
      'categories (Betrieb Testgerät), Ohne Grund: Wert fehlt ohne note',
      'categories (Offen): todo beginnt nicht mit "TODO: Inhalt fehlt"',
      'categories (Offen): Inhalt fehlt, aber Eintrag ist verified',
      'categories (Leer): rows leer und kein todo',
    ])
  })

  it('zeigt Vergleich, eigenen Wert in der Skala und feste Einheit', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialLevel="62" />)
    expect(html).toContain('aria-label="Vergleich"')
    expect(html).toContain('etwa so laut wie')
    expect(html).toContain('Fernseher auf Zimmerlautstärke')
    expect(html).toContain('60 dB, 1 m · Ihr Wert 2 dB lauter')
    expect(html).toContain('8 dB leiser als')
    expect(html).toContain('Ihr Wert</span>')
    // dB ist keine umrechenbare Einheit: fest neben dem Feld, ohne Auswahlliste
    expect(html).not.toContain('<select')
    expect(html).toMatch(/min-w-24[^"]*">dB</)
    expect(html).toContain('Mittelwert aus Bereich 40–60 dB')
  })

  it('zeigt bei ungültiger Eingabe einen Hinweis und keinen Vergleich', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialLevel="laut" />)
    expect(html).toContain('Bitte eine Zahl eingeben.')
    expect(html).not.toContain('aria-label="Vergleich"')
    expect(html).not.toContain('Ihr Wert')
  })

  it('teilt das Tool oben nach Funktion: Vergleich oder Höchstwerte', () => {
    const compare = renderToStaticMarkup(<SoundLevelLookup tool={sample} />)
    expect(compare).toContain('Was suchen Sie?')
    expect(compare).toMatch(/aria-pressed="true"[^>]*><span[^>]*>Lautstärke vergleichen/)
    expect(compare).toContain('id="noise-scale"')
    expect(compare).not.toContain('<select')
    expect(compare).toContain('Testhinweis')
    const limits = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialMode="limits" />)
    expect(limits).toMatch(/aria-pressed="true"[^>]*><span[^>]*>Höchstwerte/)
    expect(limits).toContain('<select')
    expect(limits).not.toContain('type="search"')
    expect(limits).not.toContain('id="noise-scale"')
    expect(limits).not.toContain('Faustregeln</h3>')
    expect(limits).toContain('Testhinweis')
  })

  it('färbt die Lärmskala je Pegel von Grün nach Rot', () => {
    expect(levelColor(0, 150)).toBe('hsl(120 80% 45%)')
    expect(levelColor(75, 150)).toBe('hsl(60 80% 45%)')
    expect(levelColor(150, 150)).toBe('hsl(0 80% 45%)')
    // Außerhalb der Skala bleibt die Randfarbe
    expect(levelColor(-10, 150)).toBe('hsl(120 80% 45%)')
    expect(levelColor(200, 150)).toBe('hsl(0 80% 45%)')
    const html = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialLevel="90" />)
    // Lautester Vergleichswert (90) und eingegebener Wert 90 rot, leisester (10) fast grün
    expect(html).toContain('border-left-color:hsl(0 80% 45%)')
    expect(html).toContain('border-left-color:hsl(107 80% 45%)')
    expect(html).not.toContain('keine Bewertung')
  })

  it('wählt die Anwendung im Dropdown, zeigt nur eine mit Regelwerk, Fassung und Werten', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialMode="limits" />)
    expect(html).toMatch(/<select[^>]*>.*<option value="alpha" selected="">Betrieb Testgerät<\/option><option value="beta">Offen<\/option><\/select>/)
    expect(html).toContain('Testregel<span class="block">Stand 01.01.2020</span>')
    expect(html).toContain('>55<')
    // Nur die gewählte Anwendung, keine Knöpfe mehr
    expect(html).not.toContain('TODO: Inhalt fehlt. Test')
    expect(html).not.toContain('aria-label="Anwendungen"')
    expect(html).toContain('Testhinweis')
    const open = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialMode="limits" initialCategory="beta" />)
    expect(open).toContain('<option value="beta" selected="">Offen</option>')
    expect(open).toContain('TODO: Inhalt fehlt. Test')
    expect(open).not.toContain('>55<')
  })

  it('zeigt Haushaltsgeräte mit eigener Einheit dB(A) in Skala und Vergleich', () => {
    const kuehlschrank = tool.references.find((reference) => reference.key === 'kuehlschrank')!
    expect(referenceUnitOf(tool, kuehlschrank)).toBe('dB(A)')
    expect(referenceUnitOf(tool, tool.references.find((reference) => reference.key === 'pkw')!)).toBe('dB')
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialLevel="42" />)
    const card = html.slice(html.indexOf('aria-label="Vergleich"'), html.indexOf('</article>'))
    expect(card).toContain('Kühlschrank')
    expect(card).toContain('40 dB(A), 1 m · Ihr Wert 2 dB lauter')
    expect(html).toContain('Mittelwert aus Bereich 35–45 dB(A)')
  })

  it('setzt die Uhrzeit im Spaltenkopf in eine eigene Zeile, die nicht umbricht', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialMode="limits" initialCategory="waermepumpeNachbar" />)
    expect(html).toContain('>tags</span><span class="block whitespace-nowrap">6–22 Uhr</span>')
    expect(html).toContain('>nachts</span><span class="block whitespace-nowrap">22–6 Uhr</span>')
    expect(html).not.toContain('Ein Wert für Tag und Nacht')
  })

  it('klappt die Hinweise zu einer Anwendung ein', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialMode="limits" initialCategory="gehoerschutz" />)
    expect(html).toMatch(/<details[^>]*><summary[^>]*>Hinweise \(2\)<\/summary>/)
    expect(html).not.toMatch(/<details[^>]* open/)
  })

  it('setzt die Quelle der Anwendung in den eingeklappten Bereich', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} initialMode="limits" initialCategory="gehoerschutz" />)
    const details = html.slice(html.indexOf('<details'), html.indexOf('</details>'))
    expect(details).toContain('Quelle: Lärm- und Vibrations-Arbeitsschutzverordnung')
    expect(html.match(/Quelle: Lärm- und Vibrations/g)).toHaveLength(1)
    // Ohne Hinweise heißt der Bereich nur „Quelle“
    const sampleHtml = renderToStaticMarkup(<SoundLevelLookup tool={sample} initialMode="limits" />)
    expect(sampleHtml).toMatch(/<details[^>]*><summary[^>]*>Quelle<\/summary><p class="pb-2 text-xs text-muted">Quelle: Q<\/p><\/details>/)
  })

  it('zeigt keinen Eingabehinweis zur Herkunft des Messwerts und keine Notiz unter der Skala', () => {
    const html = renderToStaticMarkup(<SoundLevelLookup tool={tool} />)
    expect(html).not.toContain('Messwert vom Schallpegelmesser')
    expect(html).not.toContain('Die Vergleichswerte sind unbewertete')
    expect(html).toContain('Nicht den Schallleistungspegel eingeben.')
  })
})
