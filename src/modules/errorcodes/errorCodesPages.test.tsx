import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ID_PATTERN } from '../../content/schema/base'
import { FavoritesList } from '../../favorites/FavoritesPage'
import { getContentIndex } from '../../search/sources'
import { ErrorCodeListPage } from './ErrorCodeListPage'
import { ErrorCodePage } from './ErrorCodePage'
import { errorCodeId, errorCodePath, errorCodeSets, filterCodes, isErrorCodeId, searchErrorCodes } from './errorCodes'
import { errorCodeDocumentsById } from './errorCodeSearch'
import { loadErrorCodes } from './load'
import type { ErrorCodeSetEntry } from './schema'
import { summarizeErrorCodeSet } from './summary'

// Vorab laden: das Einlesen aller Codes braucht unter Last länger als die Zeitgrenze eines Tests
const all = await loadErrorCodes()

function testSet(slug: string, manufacturer: string, series: string, codes: Partial<ErrorCodeSetEntry['codes'][number]>[]): ErrorCodeSetEntry {
  return {
    id: `error-codes.${slug}`,
    visibility: 'internal',
    status: 'draft',
    source: 'Testquelle',
    verifiedBy: '',
    verifiedAt: '',
    manufacturer,
    deviceType: 'Testgerät',
    series: [series],
    controller: 'Testregler',
    validity: 'Nur für Tests',
    documents: [{ title: 'Testanleitung', number: '123', edition: '1/2020', url: 'https://example.org/a.pdf', pages: '5' }],
    codes: codes.map((code) => ({ code: 'X', meaning: 'Test', causes: [], remedies: [], ...code })),
  }
}

const sets = [
  testSet('alpha', 'Alpha', 'Modell A', [
    { code: 'F.22', meaning: 'Wasserdruck zu niedrig', behavior: 'Testverhalten', causes: [{ text: 'Erste Ursache', remedy: 'Abhilfe eins' }, { text: 'Zweite Ursache' }], remedies: ['Allgemeine Maßnahme'], page: '7' },
    { code: 'F.28', meaning: 'Keine Zündung' },
    { code: '=H', meaning: 'Testbetrieb' },
  ]),
  testSet('beta', 'Beta', 'Modell B', [
    { code: 'A01', subCode: '816', meaning: 'Keine Verbindung' },
    { code: 'E', subCode: '242–287', meaning: 'Elektronik defekt' },
    { code: 'F22', meaning: 'Andere Bedeutung' },
  ]),
]
const codes = (list: { code: string }[]) => list.map((item) => item.code)

const renderPage = (path: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/fehlercodes" element={<ErrorCodeListPage sets={sets.map(summarizeErrorCodeSet)} loadedSets={sets} />} />
        <Route path="/fehlercodes/:slug" element={<ErrorCodePage sets={sets} />} />
      </Routes>
    </MemoryRouter>,
  )

describe('Fehlerfinder: Suche nach Codes', () => {
  const [alpha, beta] = sets as [ErrorCodeSetEntry, ErrorCodeSetEntry]

  it('ist unabhängig von Punkt, Leerzeichen und Groß-/Kleinschreibung', () => {
    for (const query of ['F.22', 'f22', 'F 22', 'f.22']) expect(codes(filterCodes(alpha.codes, query)), query).toEqual(['F.22'])
    expect(codes(filterCodes(alpha.codes, 'F.2'))).toEqual(['F.22', 'F.28'])
    expect(codes(filterCodes(alpha.codes, '=H'))).toEqual(['=H'])
  })

  it('findet Zusatzcodes, auch zusammen mit dem Code und in Bereichen', () => {
    for (const query of ['816', 'A01 816', 'A01 / 816']) expect(codes(filterCodes(beta.codes, query)), query).toEqual(['A01'])
    expect(codes(filterCodes(beta.codes, '250'))).toEqual(['E'])
    expect(filterCodes(beta.codes, '300')).toEqual([])
  })

  it('findet über die Bedeutung, leere Suche zeigt alles', () => {
    expect(codes(filterCodes(alpha.codes, 'wasserdruck'))).toEqual(['F.22'])
    expect(filterCodes(alpha.codes, ' ')).toHaveLength(3)
  })

  it('sucht über alle Geräte und lässt sich mit dem Gerät eingrenzen', () => {
    expect(searchErrorCodes(sets, 'F22').map((hit) => hit.set.id)).toEqual(['error-codes.alpha', 'error-codes.beta'])
    expect(searchErrorCodes(sets, 'F22 Beta').map((hit) => hit.set.id)).toEqual(['error-codes.beta'])
    // Nur das Gerät genannt: kein Code ist gemeint
    expect(searchErrorCodes(sets, 'Beta')).toEqual([])
  })
})

describe('Fehlerfinder: Seiten', () => {
  it('führt vom Hersteller über das Gerät zum Codesatz', () => {
    const start = renderPage('/fehlercodes')
    expect(start).toContain('href="/fehlercodes?hersteller=Alpha"')
    expect(start).not.toContain('Modell A')
    const devices = renderPage('/fehlercodes?hersteller=Alpha')
    expect(devices).toContain('href="/fehlercodes/alpha"')
    expect(devices).toContain('Anleitung 1/2020')
    expect(devices).toContain('Ungeprüft')
    expect(devices).not.toContain('Modell B')
  })

  it('nennt bei Codetreffern immer das Gerät', () => {
    const html = renderPage('/fehlercodes?q=F22')
    expect(html).toContain('Alpha Modell A')
    expect(html).toContain('Beta Modell B')
    expect(html).toContain('2 Codes gefunden')
  })

  it('zeigt den verlinkten Code aufgeklappt mit Ursachen in Reihenfolge, Maßnahmen, Seite und Quelle', () => {
    const html = renderPage(errorCodePath(sets[0]!.id, sets[0]!.codes[0]!))
    expect(html).toContain('1 von 3 Codes')
    const order = ['Testverhalten', 'Erste Ursache', 'Abhilfe eins', 'Zweite Ursache', 'Allgemeine Maßnahme', 'Anleitung S. 7', 'Testanleitung', 'Testquelle']
    const positions = order.map((text) => html.indexOf(text))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(html).toContain('noch nicht fachlich freigegeben')
  })

  it('zeigt in der Liste alle Codes zugeklappt und meldet unbekannte Geräte', () => {
    const html = renderPage('/fehlercodes/alpha')
    expect(html).toContain('3 von 3 Codes')
    expect(html).not.toContain('Erste Ursache')
    expect(renderPage('/fehlercodes/gibt-es-nicht')).toContain('Gerät nicht gefunden')
  })
})

describe('Fehlerfinder: Favoriten und Inhalte', () => {
  it('hat für jeden echten Code eine gültige, eindeutige id', () => {
    const ids = all.flatMap((set) => set.codes.map((code) => errorCodeId(set.id, code)))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((id) => !ID_PATTERN.test(id) || !isErrorCodeId(id))).toEqual([])
    expect(all.some((set) => isErrorCodeId(set.id))).toBe(false)
  })

  it('hat Kurzangaben zu jedem Satz im gemeinsamen Verzeichnis', () => {
    expect(errorCodeSets).toHaveLength(all.length)
    expect(all.every((set) => getContentIndex().has(set.id))).toBe(true)
  })

  it('listet gemerkte Codes und meldet noch nicht geladene nicht als fehlend', () => {
    const code = sets[0]!.codes[0]!
    const id = errorCodeId(sets[0]!.id, code)
    const favorites = [{ id, addedAt: '2026-01-01T00:00:00.000Z' }]
    const render = (index: ReadonlyMap<string, never> | Parameters<typeof FavoritesList>[0]['index'], isPending?: (id: string) => boolean) =>
      renderToStaticMarkup(
        <MemoryRouter>
          <FavoritesList favorites={favorites} index={index} isPending={isPending} />
        </MemoryRouter>,
      )
    const documents = errorCodeDocumentsById(sets, new Set([id]))
    expect(render(new Map(documents.map((document) => [document.id, document])))).toContain('F.22: Wasserdruck zu niedrig')
    expect(render(new Map(), isErrorCodeId)).not.toContain('Aufräumen')
    expect(render(new Map())).toContain('Aufräumen')
  })
})
