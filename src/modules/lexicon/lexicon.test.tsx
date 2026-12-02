import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { normalizeForSearch, splitParagraphs } from '../../lib/text'
import { filterLexicon, findLexiconEntry, lexiconEntries, lexiconPath, sortLexicon } from './lexicon'
import { LexiconDetailPage } from './LexiconDetailPage'
import { LexiconListPage, matchesLexiconFilter, offersCategoryFilter } from './LexiconListPage'
import { lexiconCollection, type LexiconEntry } from './schema'
import { LEXICON_CATEGORIES } from './constants'
import { buildTermIndex, lexiconPathFor, unitNameFor } from './termLinks'
import { TermLink } from './TermLink'
import { converterEntries } from '../converter/converter'
import { UnitConverter } from '../converter/UnitConverter'
import FormulaDetailPage from '../formulas/FormulaDetailPage'

function lexiconEntry(overrides: Partial<LexiconEntry>): LexiconEntry {
  return {
    id: 'lexicon.beispiel',
    visibility: 'public',
    status: 'verified',
    source: 'Testquelle',
    verifiedBy: 'TS',
    verifiedAt: '2026-01-15',
    term: 'Beispiel',
    synonyms: [],
    categories: ['heizung'],
    tags: ['heizung'],
    definition: 'Erster Absatz.\n\nZweiter Absatz.',
    related: [],
    formulas: [],
    tools: [],
    converters: [],
    ...overrides,
  }
}

const fixtures = sortLexicon([
  lexiconEntry({ id: 'lexicon.zentralheizung', term: 'Zentralheizung' }),
  lexiconEntry({ id: 'lexicon.ausdehnungsgefaess', term: 'Ausdehnungsgefäß', synonyms: ['AG'], categories: ['heizung', 'hydraulik'] }),
  lexiconEntry({
    id: 'lexicon.oelbrenner',
    term: 'Ölbrenner',
    status: 'draft',
    categories: ['gas'],
    related: ['lexicon.ausdehnungsgefaess', 'lexicon.nur-intern'],
  }),
])

describe('Text-Hilfen', () => {
  it('vereinheitlicht Umlaute, ß und Groß-/Kleinschreibung', () => {
    expect(normalizeForSearch('Ausdehnungsgefäß')).toBe('ausdehnungsgefaess')
    expect(normalizeForSearch(' ÖLBRENNER ')).toBe('oelbrenner')
  })

  it('teilt Absätze an Leerzeilen', () => {
    expect(splitParagraphs('A\nB\n\n  \nC\n')).toEqual(['A\nB', 'C'])
  })
})

describe('Lexikon-Daten', () => {
  it('sortiert alphabetisch mit deutschen Umlauten', () => {
    expect(fixtures.map((e) => e.term)).toEqual(['Ausdehnungsgefäß', 'Ölbrenner', 'Zentralheizung'])
  })

  it('filtert nach Begriff und Synonym, unabhängig von Umlaut-Schreibweise', () => {
    const terms = (query: string) => filterLexicon(fixtures, query).map((e) => e.term)
    expect(terms('gefaess')).toEqual(['Ausdehnungsgefäß'])
    expect(terms('oel')).toEqual(['Ölbrenner'])
    expect(terms('ag')).toEqual(['Ausdehnungsgefäß'])
    expect(terms('  ')).toHaveLength(3)
    expect(terms('xyz')).toEqual([])
  })

  it('bildet ids und Adressen aufeinander ab', () => {
    expect(lexiconPath('lexicon.oelbrenner')).toBe('/lexikon/oelbrenner')
    expect(findLexiconEntry(fixtures, 'oelbrenner')?.term).toBe('Ölbrenner')
    expect(findLexiconEntry(fixtures, 'gibt-es-nicht')).toBeUndefined()
    expect(findLexiconEntry(fixtures, undefined)).toBeUndefined()
  })

  it('lädt die echten Inhalte aus content/lexicon', () => {
    expect(lexiconEntries.length).toBeGreaterThan(0)
    expect(lexiconEntries.every((e) => e.id.startsWith('lexicon.'))).toBe(true)
    // Jeder Begriff steht in mindestens einer Kategorie, jede Kategorie ist belegt
    expect(lexiconEntries.every((e) => e.categories.length > 0)).toBe(true)
    for (const { key } of LEXICON_CATEGORIES) {
      expect(lexiconEntries.some((e) => (e.categories as readonly string[]).includes(key)), key).toBe(true)
    }
    expect(lexiconEntries.find((e) => e.id === 'lexicon.heizlast')?.categories).toContain('heizung')
    expect(lexiconEntries.find((e) => e.id === 'lexicon.kilowatt')?.categories).toEqual(['einheiten'])
    // Kürzel und Werkzeuge
    expect(lexiconEntries.find((e) => e.id === 'lexicon.kuerzel-vl')?.categories).toEqual(['kuerzel', 'heizung'])
    expect(lexiconEntries.find((e) => e.id === 'lexicon.pressmaschine')?.categories).toContain('werkzeuge')
    // Kürzel überdecken in der Verlinkung keine vollen Begriffe (z. B. Zuluft, kW)
    expect(lexiconPathFor(['Zuluft'])).toBe('/lexikon/zuluft')
    expect(lexiconPathFor(['kW'])).toBe('/lexikon/kilowatt')
    // Verweise auf Formeln und Tools
    expect(lexiconEntries.find((e) => e.id === 'lexicon.volumenstrom')?.formulas).toContain('formula.hydraulik.volumenstrom')
    expect(lexiconEntries.find((e) => e.id === 'lexicon.ausdehnungsgefaess')?.tools).toContain('tool.solar-mag')
  })
})

describe('Lexikon-Seiten', () => {
  function renderAt(path: string) {
    return renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lexikon" element={<LexiconListPage entries={fixtures} />} />
          <Route path="/lexikon/:slug" element={<LexiconDetailPage entries={fixtures} />} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('zeigt zuerst die Kategorien mit Anzahl, „Alles“ vorn', () => {
    const html = renderAt('/lexikon')
    expect(html).toContain('aria-label="Kategorien"')
    expect(html).toContain('href="/lexikon?kategorie=alles"')
    expect(html.indexOf('>Alles<')).toBeLessThan(html.indexOf('>Heizung<'))
    expect(html).toMatch(/>Alles<\/span><span class="text-base text-muted">3 Begriffe/)
    expect(html).toMatch(/>Hydraulik &amp; Pumpen<\/span><span class="text-base text-muted">1 Begriff</)
    expect(html).not.toContain('href="/lexikon/ausdehnungsgefaess"')
  })

  it('zeigt nach Auswahl einer Kategorie nur deren Begriffe, mehrfach zugeordnete in jeder', () => {
    const heating = renderAt('/lexikon?kategorie=heizung')
    expect(heating).toContain('Heizung</h1>')
    expect(heating).toContain('2 von 2 Begriffen')
    expect(heating).toContain('href="/lexikon/ausdehnungsgefaess"')
    expect(heating).not.toContain('href="/lexikon/oelbrenner"')
    expect(heating).toContain('Alle Kategorien')
    const hydraulics = renderAt('/lexikon?kategorie=hydraulik')
    expect(hydraulics).toContain('1 von 1 Begriffen')
    expect(hydraulics).toContain('href="/lexikon/ausdehnungsgefaess"')
  })

  it('listet unter „Alles“ alle Begriffe mit Synonymen und markiert Entwürfe', () => {
    const html = renderAt('/lexikon?kategorie=alles')
    expect(html).toContain('3 von 3 Begriffen')
    expect(html).toContain('href="/lexikon/ausdehnungsgefaess"')
    expect(html).toContain('AG')
    expect(html.match(/Ungeprüft/g)).toHaveLength(1)
  })

  it('zeigt die Detailseite mit Absätzen, Quelle und Zurück-Link', () => {
    const html = renderAt('/lexikon/ausdehnungsgefaess')
    expect(html).toContain('Ausdehnungsgefäß</h1>')
    expect(html).toContain('Erster Absatz.</p>')
    expect(html).toContain('Zweiter Absatz.</p>')
    expect(html).toContain('Testquelle')
    expect(html).toContain('href="/lexikon"')
    expect(html).not.toContain('Ungeprüft')
  })

  it('zeigt bei Entwürfen den Hinweis und nur vorhandene Verweise unter "Siehe auch"', () => {
    const html = renderAt('/lexikon/oelbrenner')
    expect(html).toContain('Ungeprüft:')
    expect(html).toContain('Siehe auch')
    expect(html).toContain('href="/lexikon/ausdehnungsgefaess"')
    expect(html).not.toContain('nur-intern')
  })

  it('verlinkt Formeln und Tools zum Begriff und lässt nicht vorhandene weg', () => {
    const entry = lexiconEntry({
      id: 'lexicon.volumenstrom',
      term: 'Volumenstrom',
      formulas: ['formula.hydraulik.volumenstrom', 'formula.nur-intern'],
      tools: ['tool.solar-mag', 'tool.nur-intern'],
      converters: ['converter.volumenstrom', 'converter.nur-intern'],
    })
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/lexikon/volumenstrom']}>
        <Routes>
          <Route path="/lexikon/:slug" element={<LexiconDetailPage entries={[entry]} />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(html).toContain('Formeln</h2>')
    expect(html).toContain('href="/formeln/hydraulik.volumenstrom"')
    expect(html).toContain('Tools</h2>')
    expect(html).toContain('href="/tools/solar-mag"')
    expect(html).toContain('Umrechner</h2>')
    expect(html).toContain('href="/umrechner/volumenstrom"')
    expect(html).not.toContain('nur-intern')
    // Tool mit status "draft" ist auch in der Liste als ungeprüft markiert
    expect(html).toContain('Ungeprüft')
  })

  it('zeigt ohne Verweise keine leeren Abschnitte', () => {
    const html = renderAt('/lexikon/ausdehnungsgefaess')
    expect(html).not.toContain('Formeln</h2>')
    expect(html).not.toContain('Tools</h2>')
    expect(html).not.toContain('Umrechner</h2>')
  })

  it('entfernt im public-Build Verweise auf Einträge außerhalb der Edition', () => {
    const entry = lexiconEntry({
      related: ['lexicon.intern', 'lexicon.oeffentlich'],
      formulas: ['formula.intern'],
      tools: ['tool.intern', 'tool.oeffentlich'],
      converters: ['converter.intern'],
    })
    const result = lexiconCollection.forEdition!(entry, (id) => !id.endsWith('.intern'))
    expect(result.related).toEqual(['lexicon.oeffentlich'])
    expect(result.formulas).toEqual([])
    expect(result.tools).toEqual(['tool.oeffentlich'])
    expect(result.converters).toEqual([])
  })

  it('meldet unbekannte Begriffe', () => {
    expect(renderAt('/lexikon/gibt-es-nicht')).toContain('Begriff nicht gefunden')
  })

  it('zeigt bei leerem Filterergebnis einen Hinweis', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LexiconListPage entries={fixtures} initialQuery="xyz" />
      </MemoryRouter>,
    )
    expect(html).toContain('Keine Begriffe gefunden.')
  })
})

describe('Filter der Lexikon-Suchleiste', () => {
  const pumpe = lexiconEntry({ id: 'lexicon.pumpe', categories: ['hydraulik', 'heizung'], tags: ['heizung'] })
  const zange = lexiconEntry({ id: 'lexicon.zange', categories: ['werkzeuge'], tags: ['allgemein'] })
  const bar = lexiconEntry({ id: 'lexicon.bar', categories: ['einheiten'], tags: ['allgemein'] })
  const ids = (filter: Parameters<typeof matchesLexiconFilter>[1]) =>
    [pumpe, zange, bar].filter((entry) => matchesLexiconFilter(entry, filter)).map((entry) => entry.id)

  it('bietet Kategorien in der Übersicht und in „Alles“ an, nicht in einer einzelnen Kategorie', () => {
    expect(offersCategoryFilter(null)).toBe(true)
    expect(offersCategoryFilter('alles')).toBe(true)
    expect(offersCategoryFilter('heizung')).toBe(false)
  })

  it('ohne Auswahl lässt er alles durch', () => {
    expect(ids({ categories: [], tags: [] })).toEqual(['lexicon.pumpe', 'lexicon.zange', 'lexicon.bar'])
  })

  it('filtert nach Kategorien; eine passende genügt', () => {
    expect(ids({ categories: ['werkzeuge'], tags: [] })).toEqual(['lexicon.zange'])
    expect(ids({ categories: ['werkzeuge', 'einheiten'], tags: [] })).toEqual(['lexicon.zange', 'lexicon.bar'])
    expect(ids({ categories: ['heizung'], tags: [] })).toEqual(['lexicon.pumpe'])
  })

  it('verknüpft Kategorien und Themen mit „und“', () => {
    expect(ids({ categories: ['werkzeuge', 'hydraulik'], tags: ['heizung'] })).toEqual(['lexicon.pumpe'])
    expect(ids({ categories: ['einheiten'], tags: ['heizung'] })).toEqual([])
  })
})

describe('Verlinkung von Einheiten und Bezeichnungen', () => {
  const index = buildTermIndex([
    lexiconEntry({ id: 'lexicon.volumenstrom', term: 'Volumenstrom', synonyms: ['Durchfluss'] }),
    lexiconEntry({ id: 'lexicon.waerme', term: 'Wärmemenge' }),
  ])

  it('findet Begriffe und Synonyme exakt, unabhängig von Groß-/Kleinschreibung und Umlauten', () => {
    expect(lexiconPathFor(['volumenstrom'], index)).toBe('/lexikon/volumenstrom')
    expect(lexiconPathFor(['DURCHFLUSS'], index)).toBe('/lexikon/volumenstrom')
    expect(lexiconPathFor(['Waermemenge'], index)).toBe('/lexikon/waerme')
    expect(lexiconPathFor(['Volumen'], index)).toBeUndefined() // nur exakte Treffer
    expect(lexiconPathFor([undefined, 'Wärmemenge'], index)).toBe('/lexikon/waerme')
  })

  it('kennt die ausgeschriebenen Namen der Einheiten aus den Umrechnern', () => {
    expect(unitNameFor('kWh')).toBe('Kilowattstunde')
    expect(unitNameFor('gibt-es-nicht')).toBeUndefined()
  })

  it('verlinkt unauffällig, ohne Ziel bleibt es Text', () => {
    const linked = renderToStaticMarkup(
      <MemoryRouter>
        <TermLink to="/lexikon/bar">bar</TermLink>
      </MemoryRouter>,
    )
    expect(linked).toBe('<a class="text-inherit no-underline" href="/lexikon/bar" data-discover="true">bar</a>')
    expect(renderToStaticMarkup(<TermLink>bar</TermLink>)).toBe('bar')
  })

  it('verlinkt im Umrechner und in Formeln, wo das Lexikon einen Eintrag hat', () => {
    const pressure = converterEntries.find((entry) => entry.id === 'converter.druck')!
    const converter = renderToStaticMarkup(
      <MemoryRouter>
        <UnitConverter entry={pressure} />
      </MemoryRouter>,
    )
    expect(converter).toContain('href="/lexikon/bar"')
    const formula = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/formeln/hydraulik.volumenstrom']}>
        <Routes>
          <Route path="/formeln/:slug" element={<FormulaDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )
    // Ergebnis „Volumenstrom“ steht jetzt in der Liste der Formelzeichen und ist verlinkt
    expect(formula).toContain('<a class="text-inherit no-underline" href="/lexikon/volumenstrom"')
  })
})
