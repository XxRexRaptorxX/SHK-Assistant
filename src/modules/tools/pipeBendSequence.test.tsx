import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PipeBend } from './PipeBend'
import { presetState, PipeBendSequence, sequencePoints } from './PipeBendSequence'
import { offsetLeg, sequenceAngles, sequenceResult, tangentLength, type SequenceBend } from './pipeBendSequenceCalc'
import { methodOf, rowKey, type BendAngle, type PipeBendMethod, type PipeBendRow, type PipeBendTool } from './pipeBendTool'
import { isPipeBendTool } from './schema'
import { toolEntries } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.rohrbiegen')
if (!entry || !isPipeBendTool(entry)) throw new Error('Biege-Tool erwartet')
const tool: PipeBendTool = entry
const robend = tool.devices.find((device) => device.key === 'robendHw')!
const pull = methodOf(tool, robend)
const r12 = robend.rows.find((row) => rowKey(row) === '12')!

describe('Biegefolge: Rechnung', () => {
  it('rechnet einen U-Bogen mit ROBEND 12 mm wie von Hand', () => {
    // LR90 40, LM90 20: Anzeichnung 1 = 500 − 40, Schnittpunkt 2 = 500 + 200 − 20, Zuschnitt = 680 + 300 − 20
    const result = sequenceResult(pull, r12, 500, [
      { angle: '90', turn: 'same', leg: 200 },
      { angle: '90', turn: 'same', leg: 300 },
    ])
    expect(result.steps.map((step) => step.mark)).toEqual([460, 640])
    expect(result.total).toBe(960)
    expect(result.problems).toEqual([])
  })

  it('rechnet einen Etagenbogen 45° aus dem Versatz (Mindermaß 45° laut Quelle ohne Abzug)', () => {
    const middle = offsetLeg(100, '45')
    expect(middle).toBeCloseTo(141.42, 2)
    const result = sequenceResult(pull, r12, 500, [
      { angle: '45', turn: 'same', leg: middle },
      { angle: '45', turn: 'opposite' },
    ])
    // LR45 15: 500 − 15 und 500 + 141,42 − 15
    expect(result.steps[0]!.mark).toBe(485)
    expect(result.steps[1]!.mark).toBeCloseTo(626.42, 2)
    expect(result.total).toBeUndefined()
  })

  it('der erste Bogen rechnet wie der einzelne Bogen', () => {
    const result = sequenceResult(pull, r12, 1170, [{ angle: '90', turn: 'same' }])
    expect(result.steps[0]!.mark).toBe(1130)
  })

  it('Gegenprobe Geometrie: mit geometrischem Rück- und Mindermaß trifft jede Anzeichnung den Bogenanfang', () => {
    // Rückmaß = R · tan(θ/2) (Marke am Bogenanfang), Mindermaß = 2 · R · tan(θ/2) − R · θ
    const R = 50
    const angles: BendAngle[] = ['30', '45', '60', '90']
    const geometric = (angle: BendAngle) => 2 * tangentLength(R, angle) - (R * Number(angle) * Math.PI) / 180
    const method = { ...pull, total: Object.fromEntries(angles.map((angle) => [angle, 'minusReduction'])) } as PipeBendMethod
    const row: PipeBendRow = {
      ...r12,
      radius: R,
      setback: Object.fromEntries(angles.map((angle) => [angle, tangentLength(R, angle)])),
      reduction: Object.fromEntries(angles.map((angle) => [angle, geometric(angle)])),
    }
    const bends: SequenceBend[] = [
      { angle: '90', turn: 'same', leg: 400 },
      { angle: '45', turn: 'opposite', leg: 300 },
      { angle: '60', turn: 'same', leg: 250 },
      { angle: '30', turn: 'opposite', leg: 200 },
    ]
    const result = sequenceResult(method, row, 600, bends)
    // Unabhängig: abgewickelte Länge Stück für Stück (gerade Stücke zwischen den Tangentenpunkten plus Bogenlängen)
    let developed = 600 - tangentLength(R, bends[0]!.angle)
    const starts = [developed]
    for (let i = 0; i < bends.length - 1; i++) {
      const arc = (R * Number(bends[i]!.angle) * Math.PI) / 180
      const straight = bends[i]!.leg! - tangentLength(R, bends[i]!.angle) - tangentLength(R, bends[i + 1]!.angle)
      developed += arc + straight
      starts.push(developed)
    }
    result.steps.forEach((step, index) => expect(step.mark).toBeCloseTo(starts[index]!, 9))
    // Zuschnitt: letzter Bogen und letzter Schenkel
    const lastArc = (R * 30 * Math.PI) / 180
    expect(result.total).toBeCloseTo(starts.at(-1)! + lastArc + 200 - tangentLength(R, '30'), 9)
  })

  it('Gegenprobe Etagenbogen: der Versatz zwischen erstem und letztem Schenkel entspricht der Eingabe', () => {
    for (const angle of ['30', '45', '60', '90'] as BendAngle[]) {
      const { points } = sequencePoints(500, [
        { angle, turn: 'same', leg: offsetLeg(120, angle) },
        { angle, turn: 'opposite', leg: 300 },
      ], 0)
      // Erster Schenkel läuft bei x = 0, letzter parallel dazu: Abstand = Versatz
      expect(Math.abs(points.at(-1)!.x - points[0]!.x)).toBeCloseTo(120, 9)
      expect(Math.abs(points.at(-1)!.x - points.at(-2)!.x)).toBeCloseTo(0, 9)
    }
  })

  it('warnt bei zu kurzem Schenkel zwischen zwei Bögen und bei fehlendem Mittelschenkel', () => {
    const tooShort = sequenceResult(pull, r12, 500, [
      { angle: '90', turn: 'same', leg: 50 },
      { angle: '90', turn: 'same' },
    ])
    expect(tooShort.problems.join(' ')).toContain('Zwischen Bogen 1 und Bogen 2 bleibt kein gerades Rohr')
    const missing = sequenceResult(pull, r12, 500, [{ angle: '90', turn: 'same' }, { angle: '90', turn: 'same' }])
    expect(missing.problems).toContain('Schenkel nach Bogen 1 fehlt.')
  })

  it('bietet nur Winkel mit Mindermaß aus der Tabelle an, ohne 180° und ohne REMS', () => {
    expect(sequenceAngles(pull, r12)).toEqual(['45', '90'])
    const swing = tool.devices.find((device) => device.key === 'remsSwing')!
    expect(sequenceAngles(methodOf(tool, swing), swing.rows[0]!)).toEqual([])
  })
})

describe('Biegefolge: Oberfläche', () => {
  it('schaltet zwischen einem Bogen und mehreren Bögen um', () => {
    const html = renderToStaticMarkup(<PipeBend tool={tool} initialMode="sequence" initialDevice="robendHw" initialSize="12" />)
    expect(html).toContain('Mehrere Bögen')
    expect(html).toContain('Etagenbogen')
    expect(html).toContain('Versatz, Mitte bis Mitte')
    expect(html).not.toContain('Gemessen bis')
  })

  it('zeigt Anleitung, Zuschnitt und Skizzen für einen U-Bogen', () => {
    const state = presetState('u', ['45', '90'])
    state.first = '500'
    state.bends[0]!.leg = '200'
    state.bends[1]!.leg = '300'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke der Biegeform" initialState={state} />)
    expect(html).toContain('960,0 mm')
    expect(html).toContain('Bogen 1: Anzeichnung bei 460,0 mm')
    expect(html).toContain('Bogen 2: Anzeichnung bei 640,0 mm')
    expect(html).toContain('der Längsstrich bleibt oben')
    expect(html).toContain('aria-label="Skizze: fertiges Teil"')
    expect(html).toContain('aria-label="Skizze: Anzeichnungen auf dem geraden Rohr"')
  })

  it('sagt beim Etagenbogen, dass das Rohr vor dem zweiten Bogen gedreht wird', () => {
    const state = presetState('offset', ['45', '90'])
    state.first = '500'
    state.offset = '100'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke" initialState={state} />)
    expect(html).toContain('141,4 mm')
    expect(html).toContain('um 180° um die eigene Achse drehen')
  })

  it('meldet Geräte ohne Mindermaß', () => {
    const swing = tool.devices.find((device) => device.key === 'remsSwing')!
    const html = renderToStaticMarkup(<PipeBendSequence method={methodOf(tool, swing)} row={swing.rows[0]!} markLabel="x" />)
    expect(html).toContain('kein Mindermaß')
  })
})
