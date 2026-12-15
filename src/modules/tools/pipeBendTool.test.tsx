import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnglePicker, bendLengthText, deviceRange, PipeBend, readBendLength } from './PipeBend'
import {
  anglesFor,
  checkPipeBendTool,
  methodOf,
  pipeBendResult,
  referencesFor,
  rowKey,
  rowLabel,
  type PipeBendDevice,
  type PipeBendTool,
} from './pipeBendTool'
import { customDeviceErrors, customToBendDevice, parseCustomDevices, type CustomBendDevice } from './pipeBendDevices'
import { effectiveMethod, fitSetback, geometricReduction, reductionRadius, shapeValue, withDerived } from './pipeBendDerive'
import { sequenceAngles } from './pipeBendSequenceCalc'
import { isPipeBendTool } from './schema'
import { filterTools, toolEntries } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.rohrbiegen')
if (!entry || !isPipeBendTool(entry)) throw new Error('Biege-Tool erwartet')
const tool: PipeBendTool = entry

const deviceOf = (key: string): PipeBendDevice => tool.devices.find((device) => device.key === key)!
const rowOf = (device: PipeBendDevice, key: string) => device.rows.find((row) => rowKey(row) === key)!
const referenceOf = (key: string) => tool.references.find((reference) => reference.key === key)!

describe('Rohrbiegen: Anlegemaß', () => {
  it('ist fehlerfrei, öffentlich und noch ungeprüft', () => {
    expect(checkPipeBendTool(tool)).toEqual([])
    expect(tool.status).toBe('draft')
    expect(tool.visibility).toBe('public')
  })

  it('meldet unbekannte Verfahren, Winkel ohne Verfahren, ungenutzte Quellen und TODO ohne Präfix', () => {
    const robend = deviceOf('robendHw')
    const tube = deviceOf('tubeBender')
    const broken: PipeBendTool = {
      ...tool,
      sources: [...tool.sources, { key: 'extra', name: 'Extra', source: 'x' }],
      devices: [
        { ...robend, method: 'gibtsNicht' },
        { ...tube, rows: [{ ...tube.rows[1]!, setback: { ...tube.rows[1]!.setback, 180: 5 } }] },
      ],
      todos: ['Inhalt fehlt'],
    }
    const issues = checkPipeBendTool(broken)
    expect(issues).toContain('devices (robendHw): unbekanntes Verfahren "gibtsNicht"')
    expect(issues).toContain('devices (tubeBender), 6 mm: 180° gibt es beim Verfahren "push" nicht')
    expect(issues).toContain('sources (extra): wird nirgends zitiert')
    expect(issues).toContain('todos[0]: muss mit „TODO: Inhalt fehlt“ beginnen')
  })

  it('rechnet das Ziehbiege-Beispiel der Quelle: ROBEND, 12 mm, 90°, LW 1200, AW 30 → a = 1130 mm', () => {
    const device = deviceOf('robendHw')
    const result = pipeBendResult(methodOf(tool, device), rowOf(device, '12'), '90', referenceOf('wall'), {
      measure: 1200,
      wallOffset: 30,
    })!
    expect(result.legLength).toBe(1170)
    expect(result.setback).toBe(40)
    expect(result.mark).toBe(1130)
  })

  it('rechnet das Stoßbiege-Beispiel der Quelle: TUBE BENDER MAXI, 12 mm, 90°, L1 1170 → b = 1162,5 mm', () => {
    const device = deviceOf('tubeBenderMaxi')
    const result = pipeBendResult(methodOf(tool, device), rowOf(device, '12'), '90', referenceOf('center'), { measure: 1170 })!
    expect(result.mark).toBe(1162.5)
  })

  it('rechnet Außen- und Innenkante mit dem halben Außendurchmesser auf Rohrmitte um', () => {
    const device = deviceOf('robendHw')
    const method = methodOf(tool, device)
    const row = rowOf(device, '22')
    const outside = pipeBendResult(method, row, '90', referenceOf('outside'), { measure: 311 })!
    const inside = pipeBendResult(method, row, '90', referenceOf('inside'), { measure: 289 })!
    expect(outside.legLength).toBe(300)
    expect(inside.legLength).toBe(300)
    expect(outside.mark).toBe(300 - 85)
  })

  it('rechnet die Gesamtlänge je Verfahren und Winkel wie die Skizzen der Quelle', () => {
    const robend = deviceOf('robendHw')
    const pull = methodOf(tool, robend)
    const row = rowOf(robend, '12')
    // 90°: L = L1 + L2 − LM (LM 20)
    expect(pipeBendResult(pull, row, '90', referenceOf('center'), { measure: 300, secondLeg: 200 })!.total).toBe(480)
    // 180°: L = L1 + L2 + LM (LM 39)
    expect(pipeBendResult(pull, row, '180', referenceOf('center'), { measure: 300, secondLeg: 200 })!.total).toBe(539)
    // 45°: L = L1 + L2
    expect(pipeBendResult(pull, row, '45', referenceOf('center'), { measure: 300, secondLeg: 200 })!.total).toBe(500)
    // Stoßbiegen 45°: L = L1 + L2 − LM (TUBE BENDER MAXI 12 mm: LM 10)
    const maxi = deviceOf('tubeBenderMaxi')
    expect(
      pipeBendResult(methodOf(tool, maxi), rowOf(maxi, '12'), '45', referenceOf('center'), { measure: 300, secondLeg: 200 })!.total,
    ).toBe(490)
    // ohne L2 keine Gesamtlänge
    expect(pipeBendResult(pull, row, '90', referenceOf('center'), { measure: 300 })!.total).toBeUndefined()
  })

  it('bietet nur Winkel mit Tabellenwert und Kantenmaße nur mit Außendurchmesser an', () => {
    const tube = deviceOf('tubeBender')
    expect(anglesFor(methodOf(tool, tube), tube.rows[0]!)).toEqual(['45', '90'])
    expect(anglesFor(methodOf(tool, deviceOf('robendHw')), deviceOf('robendHw').rows[0]!)).toEqual(['45', '90', '180'])
    // 4,75/5 mm: kein eindeutiger Außendurchmesser
    expect(referencesFor(tool, rowOf(tube, '4,75/5'), '90').map((reference) => reference.key)).toEqual(['center', 'wall'])
    // Zoll: kein Außendurchmesser in der Quelle
    const robull = deviceOf('robullStandard')
    expect(referencesFor(tool, rowOf(robull, '1/2″'), '90').map((reference) => reference.key)).toEqual(['center', 'wall'])
    expect(referencesFor(tool, rowOf(deviceOf('robendHw'), '15'), '90').map((reference) => reference.key)).toEqual([
      'center',
      'outside',
      'inside',
      'wall',
    ])
    expect(referencesFor(tool, rowOf(deviceOf('robendHw'), '15'), '45').map((reference) => reference.key)).toEqual(['center'])
  })

  it('liest Längen in anderen Einheiten und zeigt Bereiche der Geräte', () => {
    expect(readBendLength('1,17', 'm')).toEqual({ mm: 1170, error: false })
    expect(readBendLength('abc', 'mm')).toEqual({ mm: undefined, error: true })
    expect(readBendLength('', 'mm')).toEqual({ mm: undefined, error: false })
    expect(bendLengthText(1130)).toBe('1.130,0 mm')
    expect(deviceRange(deviceOf('robendHw'))).toBe('Ø 8–28 mm und 5/16–1 1/8″')
    expect(deviceRange(deviceOf('robullLong'))).toBe('Ø 3/8–2″')
    expect(deviceRange(deviceOf('remsSwing'))).toBe('Ø 10–32 mm und 3/8–7/8″')
  })

  it('schreibt Zollmaße mit Leerzeichen statt Punkt und ummantelte Rohre ausgeschrieben', () => {
    const labels = tool.devices.flatMap((device) => device.rows.map(rowLabel))
    expect(labels).toContain('1 1/2″')
    expect(labels.some((label) => /\d\.\d\/\d/.test(label))).toBe(false)
    expect(rowLabel(rowOf(deviceOf('remsSwing'), '12 U@153170'))).toBe('12 mm ummantelt · R 50')
  })

  it('REMS: Maßstrich ohne Rückmaß bis Rohrachse, nur 90°, ohne Gesamtlänge', () => {
    const swing = deviceOf('remsSwing')
    const method = methodOf(tool, swing)
    expect(method.usesSetback).toBe(false)
    const row = rowOf(swing, '22@153200')
    expect(row.radius).toBe(86)
    expect(anglesFor(method, row)).toEqual(['90'])
    const result = pipeBendResult(method, row, '90', referenceOf('center'), { measure: 400, secondLeg: 300 })!
    expect(result.mark).toBe(400)
    expect(result.setback).toBe(0)
    expect(result.total).toBeUndefined()
    // Außenkante: 22 mm Rohr, halber Durchmesser 11 mm
    expect(pipeBendResult(method, row, '90', referenceOf('outside'), { measure: 411 })!.mark).toBe(400)
    // Ummantelt: kein Außendurchmesser in der Quelle
    expect(referencesFor(tool, rowOf(swing, '18 U@153200'), '90').map((reference) => reference.key)).toEqual(['center', 'wall'])
  })

  it('REMS Python: Stahlrohr mit Radius der Innenseite, Verbundrohr mit beiden Radien', () => {
    const python = deviceOf('remsPython')
    expect(rowOf(python, '1 1/4″@590055').innerRadius).toBe(150)
    expect(rowOf(python, '1 1/4″@590055').radius).toBeUndefined()
    expect(rowOf(python, '63@590060')).toMatchObject({ od: 63, innerRadius: 220, radius: 252 })
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="remsPython" initialSize="1 1/4″@590055" initialReference="center" initialMeasure="500" />,
    )
    expect(html).toContain('500,0 mm')
    expect(html).toContain('Biegeradius innen')
    expect(html).not.toContain('Rückmaß LR')
    expect(html).toContain('keine Gesamtlänge')
  })

  it('REMS Curvo: rechnet das Beispiel der Anleitung, 22 mm mit R 77, L 400 mm → Maßstrich bei 319 mm', () => {
    const curvo = deviceOf('remsCurvo')
    const method = methodOf(tool, curvo)
    expect(method.setbackLabel).toBe('Korrekturmaß X')
    const row = rowOf(curvo, '22@581460')
    expect(row).toMatchObject({ radius: 77, setback: { 90: 81, 45: 36 }, od: 22 })
    expect(rowLabel(row)).toBe('22 mm · R 77')
    expect(anglesFor(method, row)).toEqual(['45', '90'])
    const result = pipeBendResult(method, row, '90', referenceOf('center'), { measure: 400, secondLeg: 200 })!
    expect(result.mark).toBe(319)
    expect(result.total).toBeUndefined()
  })

  it('REMS: jedes Gerät bekommt nur die Segmente seiner Spalte, Curvo 50 mit Hinweis zum Mitnehmer', () => {
    const keys = (key: string) => deviceOf(key).rows.map(rowKey)
    // 21,3 mm Sphäroguss nur am Curvo 50
    expect(keys('remsCurvo50')).toContain('21,3@581480')
    expect(keys('remsCurvo')).not.toContain('21,3@581480')
    // 22 mm R 88 nicht am Sinus, R 77 schon
    expect(keys('remsSinus')).toContain('22@581460')
    expect(keys('remsSinus')).not.toContain('22@581470')
    const large = rowOf(deviceOf('remsCurvo50'), '50@581540')
    expect(large.notes.join(' ')).toContain('582110')
    expect(rowOf(deviceOf('remsCurvo'), '50@581540')).toBeUndefined()
  })

  it('zeigt das passende Biegesegment mit Art.-Nr. unter dem Rohr-Ø und im Ergebnis', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="remsSwing" initialSize="22@153200" initialReference="center" initialMeasure="400" />,
    )
    expect(html).toContain('Biegesegment 22, 18 U, 7/8″ (Art.-Nr. 153200)')
    expect(html).toContain('<dt class="font-semibold">Biegesegment</dt><dd>22, 18 U, 7/8″ (Art.-Nr. 153200)</dd>')
  })

  it('zeichnet oben L2 nur bei Verfahren mit Gesamtlänge, sonst das weiterlaufende Rohr mit Bruchwelle', () => {
    const withTotal = renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialAngle="90" />)
    expect(withTotal).toContain('>L2</text>')
    expect(withTotal).not.toContain('data-testid="pipe-continues"')
    expect(withTotal).toContain('refX="8"')
    // REMS Python, Stahlrohr: nur Radius der Innenseite, daher kein Mindermaß und keine Gesamtlänge
    const withoutTotal = renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} initialDevice="remsPython" initialSize="1 1/4″@590055" />)
    expect(withoutTotal).not.toContain('>L2</text>')
    expect(withoutTotal).toContain('data-testid="pipe-continues"')
  })

  it('zeigt im Ergebnis die Anlege-Skizze mit Anzeichnung, L1, Abzug, Marke und Biegeradius', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference="wall" initialMeasure="1200" initialWallOffset="30" />,
    )
    expect(html).toContain('So wird angelegt')
    expect(html).toContain('a = 1.130,0 mm</text>')
    expect(html).toContain('L1 = 1.170,0 mm</text>')
    expect(html).toContain('LR = 40,0 mm</text>')
    expect(html).toMatch(/Anzeichnung an: (<!-- -->)?0°-Marke der Biegeform<\/text>/)
    expect(html).toContain('R 38,5 mm</text>')
    // Curvo: Korrekturmaß X statt LR
    const curvo = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="remsCurvo" initialSize="22@581460" initialReference="center" initialMeasure="400" />,
    )
    expect(curvo).toContain('L − X = 319,0 mm</text>')
    expect(curvo).toContain('X = 81,0 mm</text>')
  })

  it('zeigt Biegegeräte und Durchmesser als Dropdown mit Herstellergruppen und Eintrag für eigene Geräte', () => {
    const html = renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} />)
    expect(html).toContain('<optgroup label="Rothenberger">')
    expect(html).toContain('<optgroup label="REMS">')
    expect(html).toContain('+ Eigenes Gerät anlegen …')
    expect(html).not.toContain('Eigene Geräte')
    expect(html).toMatch(/<select[^>]*id="[^"]*-size"/)
  })
})

describe('Hergeleitete Biegewinkel (doppelt geprüft)', () => {
  /**
   * Unabhängige numerische Konstruktion: Rohrende im Ursprung, gerades Stück s nach oben, dann Bogen mit Radius R um θ
   * nach rechts als Polylinie. Gemessen werden L1 (Rohrende bis Schnittpunkt der Achsen) und die abgewickelte Länge bis
   * Bogenanfang und Bogenmitte.
   */
  function construct(R: number, degrees: number, s = 100) {
    const steps = 200000
    const theta = (degrees * Math.PI) / 180
    let x = 0
    let y = s
    let length = s
    let middle = 0
    let lastX = 0
    let lastY = s
    for (let i = 1; i <= steps; i++) {
      const phi = (theta * i) / steps
      const nx = R - R * Math.cos(phi)
      const ny = s + R * Math.sin(phi)
      lastX = x
      lastY = y
      length += Math.hypot(nx - x, ny - y)
      x = nx
      y = ny
      if (i === steps / 2) middle = length
    }
    // Richtung des letzten Stücks, Schnitt mit der Achse des ersten Schenkels (x = 0)
    const dx = x - lastX
    const dy = y - lastY
    const legLength = y - (x * dy) / dx
    return { legLength, start: s, middle }
  }

  it('Formfunktionen stimmen mit der numerischen Konstruktion überein', () => {
    for (const degrees of [15, 30, 45, 60, 90, 135]) {
      for (const R of [30, 77, 128]) {
        const { legLength, start, middle } = construct(R, degrees)
        // Polylinie mit 200 000 Schritten: Abweichung durch die Diskretisierung unter 0,01 mm
        expect(Math.abs(legLength - start - R * shapeValue('start', degrees))).toBeLessThan(0.01)
        expect(Math.abs(legLength - middle - R * shapeValue('middle', degrees))).toBeLessThan(0.01)
      }
    }
  })

  const derivingDevices = tool.devices.filter((device) => methodOf(tool, device).derive)

  it('die Kalibrierung trifft die Tabellenwerte für 45° und 90° und ändert sie nicht', () => {
    for (const device of derivingDevices) {
      const method = methodOf(tool, device)
      for (const row of device.rows) {
        const fit = fitSetback(method, row)
        if (!fit?.plausible) continue
        for (const angle of ['45', '90'] as const) {
          expect(fit.offset + fit.slope * shapeValue(method.derive!.shape, angle)).toBeCloseTo(row.setback[angle]!, 9)
          expect(withDerived(method, row).setback[angle]).toBe(row.setback[angle])
        }
      }
    }
  })

  it('sagt die 180°-Werte der Ziehbiege-Tabellen voraus, die nicht in die Kalibrierung eingehen (höchstens 0,5 mm)', () => {
    let checked = 0
    for (const device of derivingDevices.filter((candidate) => candidate.method === 'pull')) {
      const method = methodOf(tool, device)
      for (const row of device.rows) {
        const fit = fitSetback(method, row)
        if (!fit || row.setback['180'] === undefined) continue
        // Vom Bogenanfang bis zum Scheitel ist es R, also f = 1
        expect(Math.abs(fit.offset + fit.slope - row.setback['180'])).toBeLessThanOrEqual(0.5)
        checked++
      }
    }
    expect(checked).toBeGreaterThan(30)
  })

  it('rechnet die Beispiele wie von Hand nachgerechnet', () => {
    // ROBEND 12 mm: LR45 15, LR90 40 → B = 25 / (1 − tan 22,5°) = 42,68, A = −2,68
    const robend = deviceOf('robendHw')
    const pull = methodOf(tool, robend)
    const r12 = withDerived(pull, rowOf(robend, '12'))
    expect(r12.derived).toEqual(['15', '30', '60', '135'])
    expect(r12.setback).toMatchObject({ 15: 3, 30: 9, 60: 22, 135: 100.5 })
    // REMS Curvo 22 mm R 77: X45 36, X90 81 → B = 76,82, A = 4,18
    const curvo = deviceOf('remsCurvo')
    const c22 = withDerived(methodOf(tool, curvo), rowOf(curvo, '22@581460'))
    expect(c22.setback).toMatchObject({ 15: 14.5, 30: 25, 60: 48.5 })
    // ROBULL 1/2″ (Marke in Bogenmitte): LR45 1,0, LR90 10,5, R 49 → B = 49,2 ≈ R
    const robull = deviceOf('robullStandard')
    const fit = fitSetback(methodOf(tool, robull), rowOf(robull, '1/2″'))!
    expect(fit.radiusRatio).toBeCloseTo(1.004, 2)
    expect(withDerived(methodOf(tool, robull), rowOf(robull, '1/2″')).setback['60']).toBe(2.5)
  })

  it('leitet nichts her, wenn die Tabelle nicht zum Modell passt oder Werte fehlen', () => {
    // TUBE BENDER: gleiches Rückmaß bei 45° und 90°, passt zu keinem Modell
    const tube = deviceOf('tubeBender')
    expect(tube.rows.every((row) => withDerived(methodOf(tool, tube), row).derived.length === 0)).toBe(true)
    // REMS Swing: nur 90°, nichts zum Kalibrieren
    expect(methodOf(tool, deviceOf('remsSwing')).derive).toBeUndefined()
    // Hergeleitete Winkel sind monoton steigend
    const robend = deviceOf('robendHw')
    const row = withDerived(methodOf(tool, robend), rowOf(robend, '22'))
    const values = (['15', '30', '45', '60', '90', '135'] as const).map((angle) => row.setback[angle]!)
    expect([...values].sort((a, b) => a - b)).toEqual(values)
  })

  it('zeigt 45°, 90° und 180° als Knöpfe und die übrigen Winkel hinter „Weitere“', () => {
    const all = ['15', '30', '45', '60', '90', '135', '180'] as const
    const closed = renderToStaticMarkup(<AnglePicker angles={[...all]} derived={['15', '30', '60', '135']} selected="90" onSelect={() => {}} />)
    expect(closed.match(/<button/g)).toHaveLength(4)
    expect(closed).toContain('>Weitere</span>')
    expect(closed).toContain('aria-expanded="false"')
    expect(closed).not.toContain('>60°</span>')
    const open = renderToStaticMarkup(<AnglePicker angles={[...all]} derived={['15', '30', '60', '135']} selected="90" onSelect={() => {}} initialOpen />)
    expect(open).toContain('aria-label="Weitere Biegewinkel"')
    for (const angle of ['15', '30', '60', '135']) expect(open).toContain(`>${angle}°</span>`)
    // Ein weiterer Winkel ist gewählt: der Knopf zeigt ihn an
    const chosen = renderToStaticMarkup(<AnglePicker angles={[...all]} derived={[]} selected="60" onSelect={() => {}} />)
    expect(chosen).toContain('>60°</span>')
    expect(chosen).not.toContain('>Weitere</span>')
    // Nur Tabellenwinkel: kein Knopf „Weitere“
    const table = renderToStaticMarkup(<AnglePicker angles={['45', '90']} derived={[]} selected="90" onSelect={() => {}} />)
    expect(table).not.toContain('Weitere')
  })

  it('setzt „Eigenes Gerät anlegen“ im Dropdown fett', () => {
    expect(renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} />)).toContain('<option value="__new__" style="font-weight:bold">')
  })

  it('zeigt hergeleitete Winkel mit Hinweis und hergeleitetem Mindermaß', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="60" initialReference="center" initialMeasure="1170" />,
    )
    expect(html).toContain('hergeleitet')
    expect(html).toContain('1.148,0 mm') // 1170 − 22
    expect(html).toContain('eigene Rechnung, nicht vom Hersteller')
    // Mindermaß 60° hergeleitet: Zweiter Schenkel wird abgefragt
    expect(html).toContain('Zweiter Schenkel L2')
  })
})

describe('Hergeleitetes Mindermaß (geprüft)', () => {
  it('Formel stimmt mit der Konstruktion: zwei Tangentenlängen minus Bogenlänge', () => {
    // 90°, r 40: 2 · 40 − 40 · π/2
    expect(geometricReduction(40, 90)).toBeCloseTo(80 - 20 * Math.PI, 9)
    expect(geometricReduction(40, 45)).toBeCloseTo(80 * Math.tan(Math.PI / 8) - 10 * Math.PI, 9)
  })

  it('trifft die Mindermaße der Ziehbiege- und ROBULL-Tabellen bei 90° auf 4 mm, wo die Sperre greift nicht', () => {
    // MINIBEND fällt schon an der Rückmaß-Sperre heraus (B/R 0,79 bis 1,67)
    for (const key of ['robendHw', 'standard', 'multibend', 'robullStandard', 'robullLong']) {
      const device = deviceOf(key)
      const method = methodOf(tool, device)
      let passed = 0
      for (const row of device.rows) {
        const radius = reductionRadius(method, row)
        if (radius === undefined) continue
        expect(Math.abs(geometricReduction(radius, 90) - row.reduction['90']!)).toBeLessThanOrEqual(4)
        passed++
      }
      expect(passed, key).toBeGreaterThan(0)
    }
  })

  it('leitet beim TUBE BENDER MAXI nichts her, weil seine Tabelle nicht zur Geometrie passt', () => {
    const maxi = deviceOf('tubeBenderMaxi')
    expect(maxi.rows.every((row) => reductionRadius(methodOf(tool, maxi), row) === undefined)).toBe(true)
  })

  it('rechnet die Beispiele wie von Hand nachgerechnet', () => {
    // ROBEND 12 mm, 60°: r = B = 42,68, LM = 2 · 42,68 · tan 30° − 42,68 · π/3 = 4,59 → 4,5
    const robend = deviceOf('robendHw')
    const r12 = withDerived(methodOf(tool, robend), rowOf(robend, '12'))
    expect(r12.reduction['60']).toBe(4.5)
    expect(r12.derivedReduction).toContain('60')
    expect(r12.reduction['90']).toBe(20) // Tabellenwert bleibt
    // REMS Swing 22 mm, R 86: LM90 = 86 · (2 − π/2) = 36,9 → 37
    const swing = deviceOf('remsSwing')
    expect(withDerived(methodOf(tool, swing), rowOf(swing, '22@153200')).reduction['90']).toBe(37)
    // REMS Curvo 22 mm: r = B = 76,82, LM90 = 32,97 → 33
    const curvo = deviceOf('remsCurvo')
    expect(withDerived(methodOf(tool, curvo), rowOf(curvo, '22@581460')).reduction['90']).toBe(33)
  })

  it('gibt REMS Swing damit Gesamtlänge und Biegefolge', () => {
    const swing = deviceOf('remsSwing')
    const method = effectiveMethod(methodOf(tool, swing))
    const row = withDerived(methodOf(tool, swing), rowOf(swing, '22@153200'))
    const result = pipeBendResult(method, row, '90', referenceOf('center'), { measure: 400, secondLeg: 300 })!
    expect(result.total).toBe(663)
    expect(sequenceAngles(method, row)).toEqual(['90'])
  })
})

describe('Eigene Biegegeräte', () => {
  const pull = tool.methods.find((method) => method.key === 'pull')!
  const own: CustomBendDevice = {
    id: 'abc',
    name: 'Werkstattbieger',
    method: 'pull',
    unit: 'cm',
    rows: [
      { id: 'r1', d: '1,8', radius: '6', setback: { 90: '5' }, reduction: { 90: '2' } },
      { id: 'r2', d: '1,5', radius: '', setback: { 45: '2', 90: '4,5' }, reduction: {} },
    ],
  }

  it('rechnet die Eingaben in mm um und sortiert nach Durchmesser', () => {
    const device = customToBendDevice(own, pull)
    expect(device.key).toBe('custom:abc')
    expect(device.custom).toBe(true)
    expect(device.rows.map((row) => row.d)).toEqual(['15', '18'])
    expect(device.rows[1]).toMatchObject({ od: 18, radius: 60, setback: { 90: 50 }, reduction: { 90: 20 } })
    expect(device.rows[0]!.radius).toBeUndefined()
    const result = pipeBendResult(pull, device.rows[1]!, '90', referenceOf('center'), { measure: 300, secondLeg: 200 })!
    expect(result.mark).toBe(250)
    expect(result.total).toBe(480)
  })

  it('meldet fehlenden Namen, fehlenden Durchmesser, ungültige Zahlen und doppelte Durchmesser', () => {
    expect(customDeviceErrors(own, pull)).toEqual([])
    const broken: CustomBendDevice = {
      ...own,
      name: ' ',
      rows: [
        { id: 'a', d: '', radius: 'x', setback: {}, reduction: { 90: '1' } },
        { id: 'b', d: '1,8', radius: '', setback: { 90: '5' }, reduction: {} },
        { id: 'c', d: '1,8', radius: '', setback: { 90: '5' }, reduction: {} },
      ],
    }
    const errors = customDeviceErrors(broken, pull)
    expect(errors).toContain('Bitte einen Namen eingeben.')
    expect(errors).toContain('Durchmesser 1: Rohr-Ø fehlt.')
    expect(errors).toContain('Durchmesser 1: Biegeradius ist keine gültige Zahl.')
    expect(errors).toContain('Durchmesser 1: Mindermaß bei 90° ohne Rückmaß.')
    expect(errors).toContain('Ein Rohr-Ø kommt doppelt vor.')
  })

  it('liest gespeicherte Geräte robust', () => {
    expect(parseCustomDevices(null)).toEqual([])
    expect(parseCustomDevices('kaputt')).toEqual([])
    expect(parseCustomDevices(JSON.stringify([own, { id: 3 }]))).toEqual([own])
  })

  it('zeigt eigene Geräte im Dropdown und rechnet damit', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} customDevices={[own]} initialDevice="custom:abc" initialSize="18" initialMeasure="300" />,
    )
    expect(html).toContain('<optgroup label="Eigene Geräte">')
    expect(html).toContain('Werkstattbieger')
    expect(html).toContain('250,0 mm')
    expect(html).toContain('eigene Werte aus der Geräteanleitung')
    expect(html).toContain('Bearbeiten')
    expect(html).toContain('Löschen')
  })
})

describe('Rohrbiegen: Anzeige', () => {
  it('zeigt Ergebnis, Anleitung, Gesamtlänge und Quelle', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference="wall" initialMeasure="1200" initialWallOffset="30" initialSecondLeg="200" />,
    )
    expect(html).toContain('1.130,0 mm')
    expect(html).toContain('0°-Marke')
    expect(html).toContain('Gesamtlänge')
    expect(html).toContain('1.350,0 mm') // 1170 + 200 − 20
    expect(html).toContain('PDF-S. 6')
    expect(html).toContain('Alle Eingaben löschen')
  })

  it('rechnet Eingaben in cm um und zeigt das Ergebnis zusätzlich in cm', () => {
    const html = renderToStaticMarkup(
      <PipeBend tool={tool} initialDevice="tubeBenderMaxi" initialSize="12" initialAngle="90" initialReference="center" initialMeasure="117" initialUnit="cm" />,
    )
    expect(html).toContain('1.162,5 mm')
    expect(html).toContain('116,25')
  })

  it('warnt, wenn der Schenkel kürzer als das Rückmaß ist', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference="center" initialMeasure="30" />,
    )
    expect(html).toContain('kürzer als das Rückmaß')
  })

  it('ist über die Suche zu finden', () => {
    expect(filterTools(toolEntries, 'Anlegemaß').map((candidate) => candidate.id)).toContain('tool.rohrbiegen')
    expect(filterTools(toolEntries, 'Robend').map((candidate) => candidate.id)).toContain('tool.rohrbiegen')
  })
})
