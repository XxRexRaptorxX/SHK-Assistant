import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { LexiconEntry } from '../lexicon/schema'
import { lexiconEntries } from '../lexicon/lexicon'
import { formulaEntries } from '../formulas/formulas'
import { toolEntries } from '../tools/tools'
import ConverterPage from './ConverterPage'
import { converterEntries } from './converter'
import { RELATED_LIMITS, relatedLinks } from './relatedLinks'
import type { ConverterEntry } from './schema'

const meta = {
  visibility: 'public' as const,
  status: 'verified' as const,
  source: 'Test',
  verifiedBy: 'TS',
  verifiedAt: '2026-01-01',
}

const converter = (id: string, overrides: Partial<ConverterEntry> = {}): ConverterEntry => ({
  ...meta,
  id,
  title: id,
  category: '',
  description: '',
  kind: 'units',
  approximate: true,
  units: ['bar', 'Pa'],
  factors: [],
  from: 'bar',
  to: 'Pa',
  rare: [],
  names: { bar: 'Bar', Pa: 'Pascal' },
  columns: [],
  rows: [],
  converters: [],
  formulas: [],
  tools: [],
  ...overrides,
})

const term = (id: string, overrides: Partial<LexiconEntry> = {}): LexiconEntry => ({
  ...meta,
  id,
  term: id,
  synonyms: [],
  categories: ['physik'],
  tags: ['allgemein'],
  definition: 'Test',
  related: [],
  formulas: [],
  tools: [],
  converters: [],
  ...overrides,
} as LexiconEntry)

const ids = (entries: readonly { id: string }[]) => entries.map((entry) => entry.id)
const plain = (id: string) => ({ ...meta, id })

describe('Verwandte Umrechner, Formeln und Tools', () => {
  const a = converter('converter.a')
  const converters = ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => converter(`converter.${key}`))
  const formulas = ['f1', 'f2', 'f3'].map((key) => plain(`formula.${key}`))
  const tools = [plain('tool.t1'), plain('tool.t2')]

  it('leitet Verwandte aus dem Lexikon ab, häufig genannte zuerst', () => {
    const lexicon = [
      term('lexicon.einheit', { converters: ['converter.a'], related: ['lexicon.groesse'], formulas: ['formula.f2'] }),
      term('lexicon.groesse', { converters: ['converter.a', 'converter.c'], formulas: ['formula.f1', 'formula.f2'], tools: ['tool.t1'] }),
      term('lexicon.nachbar', { converters: ['converter.b'] }),
      term('lexicon.fremd', { converters: ['converter.d'], formulas: ['formula.f3'] }),
    ]
    lexicon[1]!.related = ['lexicon.nachbar']
    const result = relatedLinks(a, { lexicon, converters, formulas, tools })
    // c: am Begriff selbst und über „Siehe auch“ von lexicon.einheit, b: nur über „Siehe auch“
    expect(ids(result.converters)).toEqual(['converter.c', 'converter.b'])
    expect(ids(result.formulas)).toEqual(['formula.f2', 'formula.f1'])
    expect(ids(result.tools)).toEqual(['tool.t1'])
  })

  it('stellt von Hand eingetragene Verweise voran und lässt sich selbst und Unbekanntes weg', () => {
    const lexicon = [term('lexicon.x', { converters: ['converter.a', 'converter.b', 'converter.c'], tools: ['tool.weg'] })]
    const entry = converter('converter.a', { converters: ['converter.e', 'converter.gibt-es-nicht'], tools: ['tool.t2'] })
    const result = relatedLinks(entry, { lexicon, converters, formulas, tools })
    expect(ids(result.converters)).toEqual(['converter.e', 'converter.b', 'converter.c'])
    expect(ids(result.tools)).toEqual(['tool.t2'])
  })

  it('begrenzt die abgeleiteten Verweise je Abschnitt', () => {
    const lexicon = [term('lexicon.viel', { converters: converters.map((entry) => entry.id) })]
    const result = relatedLinks(a, { lexicon, converters, formulas, tools })
    expect(result.converters).toHaveLength(RELATED_LIMITS.converters)
    expect(ids(result.converters)).not.toContain('converter.a')
  })

  it('findet in den echten Inhalten passende Verwandte', () => {
    const sources = { lexicon: lexiconEntries, converters: converterEntries, formulas: formulaEntries, tools: toolEntries }
    const find = (id: string) => relatedLinks(converterEntries.find((entry) => entry.id === id)!, sources)
    expect(ids(find('converter.viskositaet-dynamisch').converters)).toContain('converter.viskositaet-kinematisch')
    expect(ids(find('converter.viskositaet-kinematisch').formulas)).toContain('formula.hydraulik.reynolds-zahl')
    expect(ids(find('converter.dichte').converters)).toContain('converter.massenstrom')
    expect(ids(find('converter.oeldurchsatz').tools)).toContain('tool.oelduese')
  })

  it('zeigt die Abschnitte unter dem Hinweis', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/umrechner/viskositaet-dynamisch']}>
        <Routes>
          <Route path="/umrechner/:slug" element={<ConverterPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(html.indexOf('Verwandte Umrechner')).toBeGreaterThan(html.indexOf('Hinweis'))
    expect(html).toContain('href="/umrechner/viskositaet-kinematisch"')
    expect(html.indexOf('Verwandte Formeln')).toBeGreaterThan(html.indexOf('Verwandte Umrechner'))
  })
})
