import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { editionSchema } from './edition'
import ToolPage from './ToolPage'

const renderTool = (slug: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/tools/${slug}`]}>
      <Routes>
        <Route path="/tools/:slug" element={<ToolPage />} />
      </Routes>
    </MemoryRouter>,
  )

/** Text der Schaltfläche in der Auswahlleiste: Beschriftung, darunter klein die Fassung */
const buttonText = (html: string, label: string) => {
  const button = [...html.matchAll(/<button[^>]*aria-pressed[^>]*>([\s\S]*?)<\/button>/g)]
    .map((match) => match[1]!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .find((text) => text.startsWith(label))
  return button ?? ''
}

describe('Fassung der Regelwerke in der Auswahl', () => {
  it('verlangt eine Fassung mit „Stand“, „Ausgabe“ oder „Fassung“', () => {
    expect(editionSchema.safeParse('Stand 27.09.2017').success).toBe(true)
    expect(editionSchema.safeParse('Ausgabe 2011-09').success).toBe(true)
    expect(editionSchema.safeParse('2017').success).toBe(false)
    expect(editionSchema.safeParse('').success).toBe(false)
  })

  it.each(['abstaende-abgasanlage', 'verbrennungsluft', 'heizraum', 'brennstofflagerung'])(
    'zeigt in %s unter MFeuV und Bayern die Fassung',
    (slug) => {
      const html = renderTool(slug)
      expect(buttonText(html, 'Muster (MFeuV)')).toBe('Muster (MFeuV) Stand 27.09.2017')
      expect(buttonText(html, 'Bayern (BayFeuV)')).toBe('Bayern (BayFeuV) Stand 01.01.2013')
    },
  )

  it('zeigt bei der Badplanung die Ausgabe von VDI 6000 und DIN 18040-2', () => {
    const html = renderTool('montagehoehen')
    expect(buttonText(html, 'Standard')).toBe('Standard VDI 6000 Blatt 1, Ausgabe 2024-07')
    expect(buttonText(html, 'Rollstuhlgerecht')).toBe('Rollstuhlgerecht DIN 18040-2 (R), Ausgabe 2011-09')
  })
})
