import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FlueClearanceLookup, readFlueTemperature } from './FlueClearanceLookup'
import {
  checkFlueClearanceTool,
  componentsFor,
  flueClearanceResult,
  type FlueClearanceTool,
} from './flueClearanceTool'
import { isFlueClearanceTool } from './schema'
import { filterTools, toolEntries } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.abstaende-abgasanlage')
if (!entry || !isFlueClearanceTool(entry)) throw new Error('Abstands-Tool erwartet')
const tool: FlueClearanceTool = entry

const values = (rules: { value: string }[]) => rules.map((rule) => rule.value)

describe('Abstände von Feuerstätten und Abgasanlagen', () => {
  it('ist fehlerfrei, öffentlich und noch ungeprüft', () => {
    expect(checkFlueClearanceTool(tool)).toEqual([])
    expect(tool.status).toBe('draft')
    expect(tool.visibility).toBe('public')
  })

  it('meldet unbekannte Schlüssel, ungenutzte Einträge und TODO ohne Präfix', () => {
    const broken: FlueClearanceTool = {
      ...tool,
      sources: [...tool.sources, { key: 'extra', name: 'Extra', label: 'Extra', edition: 'Stand 2026', source: 'x' }],
      components: [...tool.components, { key: 'unbenutzt', label: 'Unbenutzt', note: '', aliases: [] }],
      rules: [{ ...tool.rules[0]!, objects: ['gibtsNicht'], ref: { source: 'fehlt', where: 'S. 1' } }, ...tool.rules],
      todos: ['Inhalt fehlt'],
    }
    const issues = checkFlueClearanceTool(broken)
    expect(issues).toContain('rules[0] (Abstand laut Hersteller): unbekannter Einbau "gibtsNicht"')
    expect(issues).toContain('rules[0] (Abstand laut Hersteller): unbekannte Quelle "fehlt"')
    expect(issues).toContain('components (unbenutzt): kommt in keiner Regel vor')
    expect(issues).toContain('sources (extra): wird nirgends zitiert')
    expect(issues).toContain('todos[0]: muss mit „TODO: Inhalt fehlt“ beginnen')
  })

  it('nennt für Feuerstätten die Herstellerangabe und sonst 40 cm (MFeuV § 4 Abs. 7)', () => {
    const result = flueClearanceResult(tool, 'mfeuv', 'feuerstaette', 'brennbar', undefined)
    expect(values(result.applicable)).toEqual(['Abstand laut Hersteller', '40 cm'])
    expect(result.notes.map((note) => note.text).join(' ')).toContain('85 °C')
  })

  it('bietet je Einbau nur Bauteile mit Regel an', () => {
    expect(componentsFor(tool, 'mfeuv', 'feuerstaette').map((component) => component.key)).toEqual([
      'brennbar',
      'fussboden',
      'nichtbrennbar',
    ])
    expect(componentsFor(tool, 'mfeuv', 'abgasleitung').map((component) => component.key)).toContain('durchfuehrung')
  })

  it('sortiert Wege für höhere Abgastemperaturen aus', () => {
    const all = flueClearanceResult(tool, 'mfeuv', 'abgasleitung', 'brennbar', undefined)
    expect(all.tooHot).toEqual([])
    // Brennwert-typisch niedrig: alle Wege gelten, auch 5 cm ohne Ummantelung (bis 160 °C)
    const cool = flueClearanceResult(tool, 'mfeuv', 'abgasleitung', 'brennbar', 80)
    expect(values(cool.applicable)).toEqual(values(all.applicable))
    // 250 °C: 5 cm ohne Ummantelung (bis 160 °C) entfällt, 20 cm (bis 300 °C) bleibt
    const warm = flueClearanceResult(tool, 'mfeuv', 'abgasleitung', 'brennbar', 250)
    expect(warm.tooHot.map((rule) => rule.maxFlueTemperature)).toEqual([160])
    expect(values(warm.applicable)).toContain('20 cm')
    // Über 400 °C bleibt nur die Kennzeichnung der Abgasanlage
    const hot = flueClearanceResult(tool, 'mfeuv', 'abgasleitung', 'brennbar', 450)
    expect(values(hot.applicable)).toEqual(['Abstand laut Kennzeichnung'])
  })

  it('zeigt bei Durchführungen Schutzrohr, Ummantelung und 5 cm bis 160 °C', () => {
    const result = flueClearanceResult(tool, 'mfeuv', 'verbindungsstueck', 'durchfuehrung', 120)
    expect(values(result.applicable)).toEqual([
      'Abstand laut Kennzeichnung',
      'Schutzrohr mit 20 cm Abstand',
      'Ummantelung 20 cm dick',
      '5 cm statt 20 cm',
    ])
  })

  it('enthält keine offenen TODOs und deckt MFeuV und Bayern ab', () => {
    expect(tool.todos).toEqual([])
    expect(tool.sources.map((source) => source.key)).toEqual(['mfeuv', 'bayfeuv'])
  })

  it('übernimmt in Bayern die Werte aus § 4 der BayFeuV', () => {
    const result = flueClearanceResult(tool, 'bayfeuv', 'offenerKamin', 'brennbar', undefined)
    expect(values(result.applicable)).toEqual(['80 cm', '40 cm'])
    expect(result.applicable[0]!.ref).toEqual({ source: 'bayfeuv', where: '§ 4 Abs. 9 Satz 1' })
  })

  it('kennt in Bayern keine Schacht-Regel (MFeuV § 8 Abs. 2 Satz 1 Nr. 4) und nennt das', () => {
    const bavaria = flueClearanceResult(tool, 'bayfeuv', 'abgasleitungSchacht', 'brennbar', 100)
    expect(values(bavaria.applicable)).toEqual(['Abstand laut Kennzeichnung', '5 cm', '40 cm'])
    expect(bavaria.notes.map((note) => note.text).join(' ')).toContain('enthält die BayFeuV nicht')
    const model = flueClearanceResult(tool, 'mfeuv', 'abgasleitungSchacht', 'brennbar', 100)
    expect(values(model.applicable)).toContain('Schacht genügt')
  })

  it('beschränkt in Bayern die 10-cm-Regel auf Verbindungsstücke zu Schornsteinen', () => {
    const rule = flueClearanceResult(tool, 'bayfeuv', 'verbindungsstueck', 'brennbar', undefined).applicable.find(
      (candidate) => candidate.value === '10 cm',
    )
    expect(rule?.condition).toContain('Verbindungsstücke zu Schornsteinen')
  })

  it('meldet ein Regelwerk, das einen Einbau nicht abdeckt', () => {
    const issues = checkFlueClearanceTool({
      ...tool,
      rules: tool.rules.filter((rule) => !(rule.ref.source === 'bayfeuv' && rule.objects.includes('offenerKamin'))),
    })
    expect(issues).toContain('sources (bayfeuv): keine Regel für Einbau "offenerKamin"')
  })

  it('zeigt in Bayern die Fundstellen der BayFeuV', () => {
    const html = renderToStaticMarkup(
      <FlueClearanceLookup tool={tool} initialRegulation="bayfeuv" initialObject="verbindungsstueck" initialComponent="durchfuehrung" />,
    )
    expect(html).toContain('BayFeuV, § 8 Abs. 3 Satz 1 Nr. 1')
    expect(html).not.toContain('MFeuV (Stand 2017), §')
  })

  it('rechnet die Abgastemperatur aus °F und K in °C um', () => {
    expect(readFlueTemperature('', 'degC')).toEqual({ celsius: undefined, error: false })
    expect(readFlueTemperature('abc', 'degC').error).toBe(true)
    expect(readFlueTemperature('320', 'degF').celsius).toBeCloseTo(160, 6)
    expect(readFlueTemperature('433,15', 'K').celsius).toBeCloseTo(160, 6)
  })

  it('zeigt Ergebnis, Quelle, Einheiten-Auswahl und ausgegraute Wege', () => {
    const html = renderToStaticMarkup(
      <FlueClearanceLookup tool={tool} initialObject="abgasleitung" initialComponent="brennbar" initialTemperature="482" initialUnit="degF" />,
    )
    expect(html).toContain('Abstand zu: Bauteil aus brennbaren Baustoffen')
    expect(html).toContain('Einer dieser Wege genügt')
    expect(html).toContain('Abgastemperatur umgerechnet: 250 °C')
    expect(html).toContain('Gilt nicht bei dieser Abgastemperatur')
    expect(html).toContain('MFeuV (Stand 2017), § 8 Abs. 2 Satz 3 Nr. 1, S. 9')
    expect(html).toContain('<option value="K"')
    expect(html).toContain('Bayern')
    expect(html).not.toContain('TODO')
  })

  it('wird in der Tool-Liste über Suchbegriffe gefunden', () => {
    const ids = (query: string) => filterTools(toolEntries, query).map((candidate) => candidate.id)
    expect(ids('Rauchrohr')).toContain(tool.id)
    expect(ids('Holzbalken')).toContain(tool.id)
  })
})
