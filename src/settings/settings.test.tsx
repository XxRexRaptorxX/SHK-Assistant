import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createStoredState } from '../lib/storedState'
import { detectBrowser, detectGuide, detectPlatform } from './install'
import { INSTALL_GUIDES } from './InstallGuide'
import { parseSettings, DEFAULT_SETTINGS } from './settings'
import { SettingsPage, Switch } from './SettingsPage'
import { BottomNavSettings } from './BottomNavSettings'
import { DEFAULT_BOTTOM_NAV } from '../app/bottomNav'

describe('Einstellungen', () => {
  it('nutzt Standardwerte bei fehlenden oder kaputten Daten', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{kaputt')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{"hideRareUnits":"ja"}')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{"hideRareUnits":true}')).toEqual({ ...DEFAULT_SETTINGS, hideRareUnits: true })
    expect(parseSettings('{"showUnitNames":false}')).toEqual({ ...DEFAULT_SETTINGS, showUnitNames: false })
    expect(parseSettings('{"shakeToReport":false}')).toEqual({ ...DEFAULT_SETTINGS, shakeToReport: false })
    expect(parseSettings('{"fractionStyle":"ascii"}')).toEqual({ ...DEFAULT_SETTINGS, fractionStyle: 'ascii' })
    expect(parseSettings('{"fractionStyle":"quer"}')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{"bottomNav":"tools"}')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{"bottomNav":["tools",3,"start","tools"]}')).toEqual({ ...DEFAULT_SETTINGS, bottomNav: ['tools', 'start'] })
  })

  it('schreibt Brüche standardmäßig mit Bruchzeichen und bietet beide Schreibweisen an', () => {
    expect(DEFAULT_SETTINGS.fractionStyle).toBe('unicode')
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    )
    expect(html).toContain('aria-label="Bruchdarstellung"')
    expect(html).toContain('data-keep-fractions')
    expect(html).toContain('½″')
    expect(html).toContain('1/2″')
  })

  it('blendet unübliche Einheiten standardmäßig nicht aus und zeigt Einheitennamen', () => {
    expect(DEFAULT_SETTINGS.hideRareUnits).toBe(false)
    expect(DEFAULT_SETTINGS.showUnitNames).toBe(true)
    expect(DEFAULT_SETTINGS.shakeToReport).toBe(true)
    expect(DEFAULT_SETTINGS.linearFormulas).toBe(false)
  })

  it('teilt einen gespeicherten Wert zwischen allen Lesern', () => {
    let stored = 'a'
    const state = createStoredState({ key: 'test', read: () => stored, write: (v) => (stored = v), fallback: 'x' })
    expect(state.get()).toBe('a')
    state.set('b')
    expect(state.get()).toBe('b')
    expect(stored).toBe('b')
  })
})

describe('Installation', () => {
  it('erkennt die Plattform für die passende Anleitung', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('ios')
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios') // iPadOS
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('desktop')
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android')
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('desktop')
  })

  // Echte Kennungen der Browser (gekürzt auf die entscheidenden Teile)
  const UA = {
    iosSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    iosChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
    iosFirefox: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15',
    iosEdge: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.0.2592.56 Mobile/15E148 Safari/605.1.15',
    androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.71 Mobile Safari/537.36',
    androidSamsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
    androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0',
    androidEdge: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.2592.80',
    androidOpera: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 OPR/83.0.0.0',
    winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.2592.68',
    winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
    macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  }

  it('erkennt den Browser, auch wenn er sich zusätzlich als Chrome oder Safari ausgibt', () => {
    expect(detectBrowser(UA.iosSafari)).toBe('safari')
    expect(detectBrowser(UA.iosChrome)).toBe('chrome')
    expect(detectBrowser(UA.androidSamsung)).toBe('samsung')
    expect(detectBrowser(UA.androidEdge)).toBe('edge')
    expect(detectBrowser(UA.winEdge)).toBe('edge')
    expect(detectBrowser(UA.androidOpera)).toBe('other')
    expect(detectBrowser(UA.winFirefox)).toBe('firefox')
    expect(detectBrowser(UA.iosFirefox)).toBe('firefox')
  })

  it('wählt die passende Anleitung für Gerät und Browser', () => {
    expect(detectGuide(UA.iosSafari)).toBe('ios-safari')
    expect(detectGuide(UA.iosChrome)).toBe('ios-chrome')
    expect(detectGuide(UA.iosFirefox)).toBe('ios-other')
    expect(detectGuide(UA.iosEdge)).toBe('ios-other')
    expect(detectGuide(UA.macSafari, 5)).toBe('ios-safari') // iPad meldet sich als Mac
    expect(detectGuide(UA.androidChrome)).toBe('android-chrome')
    expect(detectGuide(UA.androidSamsung)).toBe('android-samsung')
    expect(detectGuide(UA.androidFirefox)).toBe('android-firefox')
    expect(detectGuide(UA.androidEdge)).toBe('android-other')
    expect(detectGuide(UA.androidOpera)).toBe('android-other')
    expect(detectGuide(UA.winChrome)).toBe('desktop-chrome')
    expect(detectGuide(UA.macChrome)).toBe('desktop-chrome')
    expect(detectGuide(UA.winEdge)).toBe('desktop-edge')
    expect(detectGuide(UA.macSafari)).toBe('desktop-safari')
    expect(detectGuide(UA.winFirefox)).toBe('desktop-other')
  })

  it('hat für jede Anleitung Gerät, Browser und Schritte', () => {
    for (const [id, guide] of Object.entries(INSTALL_GUIDES)) {
      expect(guide.title, id).not.toBe('')
      expect(guide.browser, id).not.toBe('')
      expect(guide.steps.length, id).toBeGreaterThan(0)
    }
  })
})

describe('Einstellungen-Seite', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  )

  it('zeigt Grundeinstellungen, Design, Installation und Infos', () => {
    for (const heading of ['Grundeinstellungen', 'Design', 'App auf den Startbildschirm', 'Fehler melden', 'Über die App', 'Rechtliches']) {
      expect(html).toContain(`>${heading}</h2>`)
    }
  })

  it('hat die Schalter für unübliche Einheiten (aus) und ausgeschriebene Einheiten (an)', () => {
    expect(html).toContain('role="switch" aria-checked="false" aria-label="Unübliche Einheiten ausblenden"')
    expect(html).toContain('role="switch" aria-checked="true" aria-label="Einheitennamen anzeigen"')
  })

  it('bietet System, Hell und Dunkel zur Auswahl', () => {
    const themeChoice = html.split('aria-label="Darstellung"')[1]!.split('</div>')[0]!
    expect(themeChoice.match(/role="radio"/g)).toHaveLength(3)
    expect(themeChoice).toMatch(/role="radio" aria-checked="true"[^>]*>(?:(?!<\/button>).)*System<\/button>/) // System ist vorgewählt
  })

  it('wählt bei den Brüchen das Bruchzeichen vor', () => {
    const fractionChoice = html.split('aria-label="Bruchdarstellung"')[1]!.split('</div>')[0]!
    expect(fractionChoice.match(/role="radio"/g)).toHaveLength(2)
    expect(fractionChoice).toMatch(/role="radio" aria-checked="true"[^>]*>(?:(?!<\/button>).)*Bruchzeichen<\/button>/)
  })

  it('erklärt die Installation und nennt die Version', () => {
    expect(html).toContain('Anleitung für andere Geräte')
    expect(html).toContain('Zum Home-Bildschirm')
    expect(html).toContain(__APP_VERSION__)
  })

  it('verlinkt „Fehler melden“ auf ein neues GitHub-Issue und bietet Schütteln (an)', () => {
    expect(html).toMatch(/href="https:\/\/github\.com\/XxRexRaptorxX\/SHK-Assistant\/issues\/new\?[^"]*" target="_blank"/)
    expect(html).toContain('role="switch" aria-checked="true" aria-label="Schütteln zum Melden"')
  })

  it('bietet Kontakt per E-Mail über dem Ko-fi-Knopf an', () => {
    expect(html).toContain('href="mailto:biebl.simon@web.de?subject=SHK-Assistant"')
    expect(html.indexOf('>Kontakt<')).toBeLessThan(html.indexOf('Entwicklung unterstützen'))
  })

  it('zeigt das Firmenlogo mit Link zur Firmenwebseite unter dem Slogan', () => {
    const logo = html.indexOf('<a href="https://www.biebl-haustechnik.de" target="_blank" rel="noopener noreferrer"')
    expect(logo).toBeGreaterThan(html.indexOf('Heizungsbauern!'))
    expect(logo).toBeLessThan(html.indexOf('>Version<'))
  })

  it('verlinkt die Ko-fi-Seite zum Unterstützen', () => {
    expect(html).toContain('href="https://ko-fi.com/xxrexraptorxx" target="_blank" rel="noopener noreferrer"')
    expect(html).toContain('aria-label="Entwicklung unterstützen auf Ko-fi"')
    expect(html).not.toContain('(Ko-fi)')
  })

  it('bietet die Formelschreibweise wie die Brüche als Auswahl an (Bruch vorgewählt)', () => {
    const formulaChoice = html.split('aria-label="Formeldarstellung"')[1]!.split('</div>')[0]!
    expect(formulaChoice.match(/role="radio"/g)).toHaveLength(2)
    expect(formulaChoice).toMatch(/role="radio" aria-checked="true"[^>]*>(?:(?!<\/button>).)*Bruch<\/button>/)
  })

  it('verlinkt Impressum und Datenschutzerklärung', () => {
    expect(html).toMatch(/href="\/impressum"[^>]*>Impressum</)
    expect(html).toMatch(/href="\/datenschutz"[^>]*>Datenschutzerklärung</)
  })

  it('bietet die Fußleiste mit Standardauswahl zum Sortieren an', () => {
    expect(html).toContain('>Fußleiste</h2>')
    const inBar = html.split('aria-label="In der Fußleiste"')[1]!.split('</ol>')[0]!
    expect(inBar.match(/<li/g)).toHaveLength(DEFAULT_BOTTOM_NAV.length)
    // Ganz oben geht es nicht weiter hoch, ganz unten nicht weiter runter
    expect(inBar).toMatch(/aria-label="Start nach oben" disabled=""/)
    expect(inBar).toMatch(/aria-label="Favoriten nach unten" disabled=""/)
    expect(inBar).toContain('Erscheint erst, wenn etwas gemerkt ist.')
    const others = html.split('aria-label="Nicht in der Fußleiste"')[1]!.split('</ul>')[0]!
    expect(others).toContain('aria-label="Checklisten zur Leiste hinzufügen" disabled=""')
    expect(html).toMatch(/disabled="">Standard wiederherstellen/)
  })

  it('zeigt eine eigene Auswahl in ihrer Reihenfolge und erlaubt Ergänzen', () => {
    const custom = renderToStaticMarkup(<BottomNavSettings stored={['lexicon', 'start']} onChange={() => {}} />)
    const inBar = custom.split('aria-label="In der Fußleiste"')[1]!.split('</ol>')[0]!
    expect(inBar.indexOf('Lexikon')).toBeLessThan(inBar.indexOf('Start'))
    expect(custom).toMatch(/aria-label="Checklisten zur Leiste hinzufügen" class=/)
    expect(custom).not.toMatch(/disabled="">Standard wiederherstellen/)
    // Der letzte Bereich lässt sich nicht herausnehmen
    const single = renderToStaticMarkup(<BottomNavSettings stored={['tools']} onChange={() => {}} />)
    expect(single).toContain('aria-label="Tools aus der Leiste nehmen" disabled=""')
  })

  it('zeigt den Schalter eingeschaltet an', () => {
    expect(renderToStaticMarkup(<Switch label="X" checked onChange={() => {}} />)).toContain('aria-checked="true"')
  })
})
