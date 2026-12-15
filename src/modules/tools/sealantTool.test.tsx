import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { isSealantTool } from './schema'
import { SealantFinder } from './SealantFinder'
import {
  checkSealantTool,
  criterionGroups,
  findSealants,
  rateTemperature,
  sealantToolSchema,
  temperatureText,
  type SealantTool,
} from './sealantTool'
import { filterTools, toolEntries, toolSearchDocuments } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.dichtstoffe-reca')
if (!entry || !isSealantTool(entry)) throw new Error('Dichtstoff-Tool erwartet')
const tool: SealantTool = entry

// Testdaten, keine Fachinhalte
const sample = sealantToolSchema.parse({
  id: 'tool.test',
  visibility: 'internal',
  status: 'draft',
  source: 'Test',
  verifiedBy: '',
  verifiedAt: '',
  kind: 'sealantFinder',
  title: 'Test',
  summary: 'Test',
  description: 'Test',
  tags: ['sanitaer'],
  manufacturer: 'Testfirma',
  criteria: [
    { key: 'innen', label: 'Innen', group: 'Ort' },
    { key: 'aussen', label: 'Außen', group: 'Ort' },
    { key: 'glas', label: 'Glas', group: 'Werkstoff' },
  ],
  temperature: { label: 'Temperatur' },
  products: [
    { key: 'a', designation: 'A 1', name: 'Alles', basis: 'X', yes: ['innen', 'aussen', 'glas'], temperature: { min: -40, max: 100 }, source: 'S. 1' },
    { key: 'b', designation: 'B 2', name: 'Nur innen', basis: 'X', yes: ['innen'], no: ['aussen'], source: 'S. 2' },
    {
      key: 'c',
      designation: 'C 3',
      name: 'Ohne Glasangabe',
      basis: 'X',
      yes: ['aussen'],
      conditions: { aussen: 'Nur Dach' },
      temperature: { min: -20, max: 80, peak: 120 },
      source: 'S. 3',
    },
  ],
})

const designations = (matches: { product: { designation: string } }[]) => matches.map((match) => match.product.designation)

describe('Dichtstoff- und Kleberfinder', () => {
  it('Inhalt ist gültig und vollständig verknüpft', () => {
    expect(checkSealantTool(tool)).toEqual([])
    expect(tool.products.length).toBeGreaterThan(0)
    expect(checkSealantTool(sample)).toEqual([])
  })

  it('ohne Auswahl passen alle Produkte', () => {
    const result = findSealants(sample, [])
    expect(designations(result.matches)).toEqual(['A 1', 'B 2', 'C 3'])
    expect(result.open).toEqual([])
    expect(result.excluded).toEqual([])
  })

  it('teilt in passend, offen und ungeeignet', () => {
    const result = findSealants(sample, ['aussen', 'glas'])
    expect(designations(result.matches)).toEqual(['A 1'])
    // C 3: Außen erfüllt, zu Glas keine Angabe
    expect(designations(result.open)).toEqual(['C 3'])
    expect(designations(result.excluded)).toEqual(['B 2'])
    const check = result.open[0]!.checks.find((candidate) => candidate.key === 'aussen')
    expect(check).toMatchObject({ rating: 'yes', condition: 'Nur Dach' })
    expect(result.open[0]!.checks.find((candidate) => candidate.key === 'glas')?.rating).toBe('open')
  })

  it('prüft den Temperaturbereich gegen die Beständigkeit', () => {
    const [a, b, c] = sample.products
    expect(rateTemperature(a!, { min: -30, max: 90 })).toBe('yes')
    expect(rateTemperature(a!, { max: 100 })).toBe('yes')
    expect(rateTemperature(a!, { max: 101 })).toBe('no')
    expect(rateTemperature(a!, { min: -41 })).toBe('no')
    // Kurzzeitwert zählt nicht
    expect(rateTemperature(c!, { max: 110 })).toBe('no')
    expect(rateTemperature(b!, { max: 20 })).toBe('open')
    const result = findSealants(sample, [], { min: -10, max: 90 })
    expect(designations(result.matches)).toEqual(['A 1'])
    expect(designations(result.open)).toEqual(['B 2'])
    expect(designations(result.excluded)).toEqual(['C 3'])
  })

  it('schreibt Temperaturbereiche mit Vorzeichen', () => {
    expect(temperatureText(-20, 80)).toBe('−20 bis +80 °C')
    expect(temperatureText(0, undefined)).toBe('ab 0 °C')
    expect(temperatureText(undefined, 250)).toBe('bis +250 °C')
  })

  it('gruppiert die Anforderungen in der Reihenfolge des Inhalts', () => {
    expect(criterionGroups(sample).map((group) => [group.name, group.criteria.length])).toEqual([
      ['Ort', 2],
      ['Werkstoff', 1],
    ])
  })

  it('meldet Fehler im Inhalt', () => {
    const broken = sealantToolSchema.parse({
      ...sample,
      criteria: [...sample.criteria, { key: 'innen', label: 'Unbenutzt', group: 'Ort' }],
      products: [
        ...sample.products,
        {
          key: 'a',
          designation: 'A 1',
          name: 'Kaputt',
          basis: 'X',
          yes: ['innen', 'unbekannt'],
          no: ['innen'],
          conditions: { glas: 'Ohne Wertung' },
          temperature: { min: 50, max: 20, peak: 10 },
          source: 'S. 9',
        },
      ],
    })
    const issues = checkSealantTool(broken)
    expect(issues).toEqual(
      expect.arrayContaining([
        'criteria: key "innen" doppelt vergeben',
        'products: key "a" doppelt vergeben',
        'products: Bezeichnung "A 1" doppelt vergeben',
        'products (A 1): unbekannte Anforderung "unbekannt"',
        'products (A 1): Anforderung "innen" doppelt oder in yes und no',
        'products (A 1): conditions "glas" steht weder in yes noch in no',
        'products (A 1): temperature min ist nicht kleiner als max',
        'products (A 1): temperature peak muss über max liegen',
      ]),
    )
  })

  it('findet im echten Inhalt ein Hochtemperatursilikon für 250 °C', () => {
    const result = findSealants(tool, ['abdichten'], { max: 250 })
    expect(designations(result.matches)).toEqual(['S 300'])
  })

  it('schließt Produkte mit ausdrücklichem Nein aus', () => {
    const result = findSealants(tool, ['aussen', 'ueberstreichbar'])
    // S 77 nur innen, S 17 nicht überstreichbar
    expect(designations(result.excluded)).toEqual(expect.arrayContaining(['S 17', 'S 77']))
    expect(designations(result.matches)).toEqual(expect.arrayContaining(['S 11', 'S 20', 'S 78']))
  })

  it('zeigt passende, offene und ungeeignete Produkte an', () => {
    const html = renderToStaticMarkup(<SealantFinder tool={sample} initialSelected={['aussen', 'glas']} />)
    expect(html).toContain('Passt laut Katalog (1)')
    expect(html).toContain('Nicht alles angegeben (1)')
    expect(html).toContain('Ungeeignet (1)')
    expect(html).toContain('Testfirma A 1')
    expect(html).toContain('Nur Dach')
    expect(html).not.toContain('role="note"')
    expect(html).not.toContain('keine Angabe im Katalog')
  })

  it('zeigt Gruppen aus dropdownGroups als Auswahlliste mit Chips der gewählten', () => {
    const withDropdown = sealantToolSchema.parse({ ...sample, dropdownGroups: ['Werkstoff'] })
    const html = renderToStaticMarkup(<SealantFinder tool={withDropdown} initialSelected={['glas']} />)
    expect(html).toContain('<select')
    expect(html).toContain('aria-label="Glas entfernen"')
    expect(html).toContain('Weiteren hinzufügen …')
    // Gewählter Werkstoff steht nicht mehr in der Liste, keine Schaltfläche „Glas“ zum Umschalten
    expect(html).not.toContain('<option value="glas">')
    expect(html).not.toContain('aria-pressed="true"')
    // Andere Gruppen bleiben Schaltflächen
    expect(html).toContain('aria-pressed="false"')
  })

  it('meldet unbekannte Gruppen in dropdownGroups', () => {
    const broken = sealantToolSchema.parse({ ...sample, dropdownGroups: ['Gibt es nicht'] })
    expect(checkSealantTool(broken)).toEqual(['dropdownGroups: unbekannte Gruppe "Gibt es nicht"'])
  })

  it('zeigt Festigkeit, Trocknung und Artikelnummer im Ergebnis', () => {
    const html = renderToStaticMarkup(<SealantFinder tool={tool} />)
    // Prüfnorm grau hinter dem Wert
    expect(html).toContain('2,2 N/mm² <span class="whitespace-nowrap font-normal text-muted">DIN 53504</span>')
    expect(html).not.toContain('(DIN 53504)')
    expect(html).toContain('Hautbildung')
    expect(html).not.toContain('r. F.')
    expect(html).toContain('Art.-Nr.')
    expect(html).toContain('>0898 313<')
    expect(html).not.toContain('nicht geeignet bzw. nicht vorhanden')
    expect(tool.products.every((product) => /^[0-9 ]+$/.test(product.article))).toBe(true)
    expect(html).not.toContain('testa di moro')
    expect(tool.products.every((product) => product.colors.every((color) => /^\p{Lu}/u.test(color)))).toBe(true)
  })

  it('rechnet die Temperatur aus anderen Einheiten um', () => {
    const html = renderToStaticMarkup(<SealantFinder tool={sample} initialMax="194" initialUnit="degF" />)
    // 194 °F = 90 °C
    expect(html).toContain('Umgerechnet: bis +90 °C')
    expect(html).toContain('Passt laut Katalog (1)')
  })

  it('warnt bei vertauschtem Temperaturbereich', () => {
    const html = renderToStaticMarkup(<SealantFinder tool={sample} initialMin="90" initialMax="10" />)
    expect(html).toContain('Die tiefste Temperatur liegt über der höchsten.')
  })

  it('ist über S-Bezeichnung und Produktname auffindbar', () => {
    for (const query of ['S 18', 'S18', 'Maleracryl', 'Hochtemperatursilikon']) {
      expect(filterTools(toolEntries, query).map((candidate) => candidate.id)).toContain(tool.id)
    }
    const document = toolSearchDocuments().find((candidate) => candidate.id === tool.id)
    expect(document?.keywords).toContain('S 300')
  })
})
