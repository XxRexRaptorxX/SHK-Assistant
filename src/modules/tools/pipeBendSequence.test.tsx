import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PipeBend } from './PipeBend'
import { CENTER_LINE_DASH } from './PipeBendSketch'
import { angleLabelAt, placeLabels, AXIS_COLORS, bestView, DEFAULT_LENGTH_UNIT, crossDirections, isoGrid, nearestNode, offsetTriangles, presetState, PipeBendSequence, sequencePoints, sequencePoints3d, snapCorners, viewScore } from './PipeBendSequence'
import { lowerSides, offsetLeg, sequenceAngles, sequenceResult, tangentLength, type SequenceBend } from './pipeBendSequenceCalc'
import { methodOf, rowKey, type BendAngle, type PipeBendMethod, type PipeBendRow, type PipeBendTool } from './pipeBendTool'

/** Vorlage mit mm in allen Längenfeldern: die Referenzwerte der Tests sind in mm */
const mmState = (...args: Parameters<typeof presetState>) => {
  const state = presetState(...args)
  return { ...state, firstUnit: 'mm', offsetUnit: 'mm', bends: state.bends.map((item) => ({ ...item, unit: 'mm' })) }
}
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
    const html = renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} initialMode="sequence" initialDevice="robendHw" initialSize="12" />)
    expect(html).toContain('Mehrere Bögen')
    expect(html).toContain('Etagenbogen')
    expect(html).toContain('Mitte bis Mitte quer zur Rohrrichtung')
    expect(html).not.toContain('Gemessen bis')
  })

  it('zeigt Anleitung, Zuschnitt und Skizzen für einen U-Bogen', () => {
    const state = mmState('u', ['45', '90'])
    state.first = '500'
    state.bends[0]!.leg = '200'
    state.bends[1]!.leg = '300'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke der Biegeform" initialState={state} />)
    expect(html).toContain('96,0 cm')
    expect(html).toContain('Bogen 1: Markierung bei 46,0 cm')
    expect(html).toContain('Bogen 2: Markierung bei 64,0 cm')
    expect(html).toContain('Rohr nicht drehen')
    expect(html).toContain('aria-label="Skizze: fertiges Teil"')
    expect(html).toContain('aria-label="Skizze: Markierungen auf dem geraden Rohr"')
  })

  it('sagt beim Etagenbogen, dass das Rohr vor dem zweiten Bogen gedreht wird', () => {
    const state = mmState('offset', ['45', '90'])
    state.first = '500'
    state.offset = '100'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke" initialState={state} />)
    expect(html).toContain('14,1 cm')
    expect(html).toContain('Rohr vorher um 180° drehen')
  })

  it('meldet Geräte ohne Mindermaß', () => {
    const swing = tool.devices.find((device) => device.key === 'remsSwing')!
    const html = renderToStaticMarkup(<PipeBendSequence method={methodOf(tool, swing)} row={swing.rows[0]!} markLabel="x" />)
    expect(html).toContain('kein Mindermaß')
  })
})

describe('Biegefolge räumlich (Phase 2)', () => {
  const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

  it('ergibt für ebene Folgen genau die 2D-Geometrie', () => {
    const bends: SequenceBend[] = [
      { angle: '45', turn: 'same', leg: 300 },
      { angle: '90', turn: 'opposite', leg: 200 },
      { angle: '60', turn: 'same', leg: 150 },
    ]
    const flat = sequencePoints(500, bends, 0).points
    const space = sequencePoints3d(500, bends, 0, 40).corners
    space.forEach((point, index) => {
      expect(point.x).toBeCloseTo(flat[index]!.x, 9)
      expect(point.y).toBeCloseTo(-flat[index]!.y, 9)
      expect(point.z).toBeCloseTo(0, 9)
    })
  })

  it('räumlich gedreht: Schenkellängen bleiben, Schenkel stehen senkrecht aufeinander, rechts und links spiegeln sich', () => {
    const make = (turn: 'right' | 'left') =>
      sequencePoints3d(500, [
        { angle: '90', turn: 'same', leg: 300 },
        { angle: '90', turn, leg: 200 },
      ], 0, 40).corners
    const right = make('right')
    expect(dist(right[0]!, right[1]!)).toBeCloseTo(500, 9)
    expect(dist(right[1]!, right[2]!)).toBeCloseTo(300, 9)
    expect(dist(right[2]!, right[3]!)).toBeCloseTo(200, 9)
    const leg = (a: number) => ({ x: right[a + 1]!.x - right[a]!.x, y: right[a + 1]!.y - right[a]!.y, z: right[a + 1]!.z - right[a]!.z })
    const dot = (a: ReturnType<typeof leg>, b: ReturnType<typeof leg>) => a.x * b.x + a.y * b.y + a.z * b.z
    expect(dot(leg(0), leg(2))).toBeCloseTo(0, 9)
    expect(dot(leg(1), leg(2))).toBeCloseTo(0, 9)
    expect(Math.abs(right[3]!.z)).toBeCloseTo(200, 9)
    // links herum: dritter Schenkel zeigt in die Gegenrichtung
    expect(make('left')[3]!.z).toBeCloseTo(-right[3]!.z, 9)
  })

  it('die Anzeichnungen hängen nicht von der Drehung ab', () => {
    const base = (turn: 'same' | 'right' | 'opposite' | 'left') =>
      sequenceResult(pull, r12, 500, [
        { angle: '90', turn: 'same', leg: 300 },
        { angle: '90', turn, leg: 200 },
      ])
    const same = base('same')
    for (const turn of ['right', 'opposite', 'left'] as const) {
      expect(base(turn).steps.map((step) => step.mark)).toEqual(same.steps.map((step) => step.mark))
      expect(base(turn).total).toBe(same.total)
    }
  })

  it('zeigt bei räumlicher Drehung das Schrägbild und die Anleitung zum Drehen', () => {
    const state = mmState('free', ['45', '90'])
    state.first = '500'
    state.bends = [
      { angle: '90', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '90', turn: 'right', leg: '200', unit: 'mm' },
    ]
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke" initialState={state} />)
    expect(html).toContain('aria-label="Skizze: fertiges Teil im Schrägbild"')
    expect(html).toContain('um 90° im Uhrzeigersinn drehen, Blick vom noch geraden Rohrende')
    expect(html).toContain('>Rechts herum<')
  })
})

describe('Skizzen: Rahmen, Raster, Hilfsskizzen', () => {
  it('rahmt alle Rohrskizzen ein wie die Abbildungen der anderen Tools', () => {
    const html = renderToStaticMarkup(
      <PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference="center" initialMeasure="1170" />,
    )
    const frames = html.match(/<figure class="relative mt-4 rounded-2xl border-2 border-line bg-surface break-inside-avoid p-3">/g) ?? []
    // So wird gemessen und So wird angelegt
    expect(frames).toHaveLength(2)
  })

  it('legt im Schrägbild ein isometrisches Raster randlos in den Rahmen, mit Knopf zum Ausblenden', () => {
    const state = mmState('free', ['45', '90'])
    state.first = '500'
    state.bends = [
      { angle: '90', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '90', turn: 'right', leg: '200', unit: 'mm' },
    ]
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke" initialState={state} />)
    expect(html).toContain('data-testid="iso-grid"')
    // Kein Satz zur Kästchengröße, die Skizze ist nicht maßstäblich
    expect(html).not.toContain('Isometrisches Raster, ein Kästchen')
    // Randlos: Rahmen ohne Innenabstand, Raster standardmäßig an
    expect(html).toContain('<figure class="relative mt-4 rounded-2xl border-2 border-line bg-surface break-inside-avoid overflow-hidden">')
    expect(html).toContain('aria-pressed="true"')
    // Knopf mit Symbol statt Text, für Screenreader beschriftet
    expect(html).toContain('aria-label="Raster ausblenden"')
    expect(html).not.toContain('Raster aus<')
  })

  it('Raster: drei Richtungen, Linienabstand Kästchen · sin 60°, eine Linie je Richtung durch den Ursprung', () => {
    const origin = { x: 100, y: 120 }
    const grid = isoGrid(origin, 0.2, 280, 220)
    // 0,2 Einheiten je mm: kleinste runde Länge mit mindestens 14 Einheiten ist 100 mm
    expect(grid.cellMm).toBe(100)
    const through = grid.lines.filter((line) => {
      const cross = (line.x2 - line.x1) * (origin.y - line.y1) - (line.y2 - line.y1) * (origin.x - line.x1)
      return Math.abs(cross / Math.hypot(line.x2 - line.x1, line.y2 - line.y1)) < 1e-9
    })
    expect(through).toHaveLength(3)
  })

  it('zeigt an jedem Maßfeld eine Hilfsskizze', () => {
    const single = renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference="wall" />)
    // LW, AW und L2
    expect(single.split('class="h-[4.5rem] w-24 shrink-0"').length - 1).toBe(3)
    const offset = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={mmState('offset', ['45', '90'])} />)
    // L1, Versatz, letzter Schenkel
    expect(offset.split('class="h-[4.5rem] w-24 shrink-0"').length - 1).toBe(3)
  })
})

describe('Skizze: Messpunkt an der Kante, Linienarten', () => {
  const sketch = (reference: string) =>
    renderToStaticMarkup(<PipeBend initialUnit="mm" tool={tool} initialDevice="robendHw" initialSize="12" initialAngle="90" initialReference={reference} />)

  it('setzt den Messpunkt bei Außen- und Innenkante auf die Kante des zweiten Schenkels, nicht auf die Achse', () => {
    // Achsen bei x = 96 und y = 86, Rohr 12 dick: Schnitt der Außenkanten (90 | 80), der Innenkanten (102 | 92)
    expect(sketch('center')).toMatch(/<circle cx="96" cy="86" r="2"/)
    expect(sketch('outside')).toMatch(/<circle cx="90" cy="80" r="2"/)
    expect(sketch('inside')).toMatch(/<circle cx="102" cy="92" r="2"/)
  })

  it('zeichnet Mittellinien Strich-Punkt und keine gestrichelten Hilfslinien mehr', () => {
    const html = sketch('outside')
    expect(html).toContain(`stroke-dasharray="${CENTER_LINE_DASH}"`)
    expect(html).not.toContain('stroke-dasharray="2 2"')
    expect(html).not.toContain('stroke-dasharray="6 3"')
  })

  it('hat keine offenen Todos mehr', () => {
    expect(tool.todos).toEqual([])
  })
})

describe('Schrägbild: Ansicht und Kompass', () => {
  // Konfiguration aus dem Fehlerbild: 45°, dann 45° um 90° links herum gedreht
  const bends: SequenceBend[] = [
    { angle: '45', turn: 'same', leg: 300 },
    { angle: '45', turn: 'left', leg: 574 },
  ]

  it('erkennt, dass die Grundansicht den dritten Schenkel auf den zweiten legt, und wählt eine andere', () => {
    const { corners } = sequencePoints3d(500, bends, 0, 40)
    // Grundansicht: L3 liegt im Bild auf der Linie von L2 (Winkel im Bild 0)
    expect(viewScore(corners, 0)).toBeLessThan(0.05)
    const best = bestView(corners)
    expect(best).not.toBe(0)
    expect(viewScore(corners, best)).toBeGreaterThan(0.3)
  })

  it('lässt ebene und gut sichtbare Folgen in der Grundansicht', () => {
    const { corners } = sequencePoints3d(500, [{ angle: '90', turn: 'same', leg: 300 }, { angle: '90', turn: 'right', leg: 200 }], 0, 40)
    expect(bestView(corners)).toBe(0)
  })

  it('zeigt ein Dimensionskreuz mit den Orientierungen L, R, V, H, O, U', () => {
    const state = mmState('free', ['45', '90'])
    state.first = '500'
    state.bends = [
      { angle: '45', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '45', turn: 'left', leg: '574', unit: 'mm' },
    ]
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={state} />)
    expect(html).toContain('data-testid="dimension-cross"')
    for (const label of ['>L<', '>R<', '>V<', '>H<', '>O<', '>U<']) expect(html).toContain(label)
    expect(html).not.toContain('<ellipse')
  })
})

describe('Schrägbild: Einrasten und Rasterknoten', () => {
  it('rastet die Ecken auf Vielfache der Kästchengröße ein, ohne zwei Ecken zusammenfallen zu lassen', () => {
    const corners = sequencePoints3d(487, [
      { angle: '90', turn: 'same', leg: 30 },
      { angle: '90', turn: 'right', leg: 212 },
    ], 0, 40).corners
    const snapped = snapCorners(corners, 100)
    for (const point of snapped) {
      for (const value of [point.x, point.y, point.z]) expect(Math.abs(value / 100 - Math.round(value / 100))).toBeLessThan(1e-9)
    }
    // Der kurze Schenkel (30 mm) fällt nicht auf null, er bleibt ein Kästchen lang
    for (let i = 1; i < snapped.length; i++) {
      const a = snapped[i - 1]!
      const b = snapped[i]!
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeGreaterThan(0)
    }
  })

  it('legt Schenkel entlang der Achsen nach dem Einrasten auf Rasterlinien', () => {
    const snapped = snapCorners(sequencePoints3d(500, [{ angle: '90', turn: 'same', leg: 300 }], 0, 40).corners, 100)
    // erster Schenkel senkrecht, zweiter waagerecht: je nur eine Koordinate ändert sich
    const changes = (a: (typeof snapped)[number], b: (typeof snapped)[number]) => [a.x !== b.x, a.y !== b.y, a.z !== b.z].filter(Boolean).length
    expect(changes(snapped[0]!, snapped[1]!)).toBe(1)
    expect(changes(snapped[1]!, snapped[2]!)).toBe(1)
  })

  it('setzt das Dimensionskreuz genau auf einen Rasterknoten', () => {
    const origin = { x: 120, y: 80 }
    const cell = 24
    const node = nearestNode(origin, cell, { x: 31, y: 213 })
    // Knoten = Ursprung + i · (cos 30°, ½) · Kästchen + j · (−cos 30°, ½) · Kästchen mit ganzen i, j
    const c = Math.cos(Math.PI / 6)
    const dx = (node.x - origin.x) / (cell * c)
    const dy = (2 * (node.y - origin.y)) / cell
    const i = (dx + dy) / 2
    const j = (dy - dx) / 2
    expect(Math.abs(i - Math.round(i))).toBeLessThan(1e-9)
    expect(Math.abs(j - Math.round(j))).toBeLessThan(1e-9)
  })
})

describe('Dimensionskreuz: ganz im Bild, farbig', () => {
  it('nimmt nur Rasterknoten, an denen Arm und Buchstabe ganz im Bild liegen', () => {
    const bounds = { minX: 40, minY: 40, maxX: 360, maxY: 210 }
    // Ecken weit außerhalb: der gewählte Knoten liegt trotzdem im erlaubten Bereich
    for (const spot of [{ x: 0, y: 250 }, { x: 400, y: 0 }, { x: 0, y: 0 }, { x: 400, y: 250 }]) {
      const node = nearestNode({ x: 213, y: 97 }, 23, spot, bounds)
      expect(node.x).toBeGreaterThanOrEqual(bounds.minX)
      expect(node.x).toBeLessThanOrEqual(bounds.maxX)
      expect(node.y).toBeGreaterThanOrEqual(bounds.minY)
      expect(node.y).toBeLessThanOrEqual(bounds.maxY)
    }
  })

  it('färbt jede Achse eigen: links und rechts, oben und unten, vorne und hinten', () => {
    const colors = Object.fromEntries(crossDirections(0).map((direction) => [direction.label, direction.color]))
    expect(colors.L).toBe(colors.R)
    expect(colors.O).toBe(colors.U)
    expect(colors.V).toBe(colors.H)
    expect(new Set([colors.R, colors.O, colors.V]).size).toBe(3)
  })
})

describe('Untere Seite an der Biegeform je Bogen', () => {
  it('addiert die Drehungen relativ zum Längsstrich auf der Innenseite des ersten Bogens', () => {
    expect(lowerSides(['same', 'same', 'opposite', 'right', 'right', 'left'])).toEqual([0, 0, 180, 270, 0, 270])
    // U-Bogen: beide Bögen mit dem Längsstrich unten, Etagenbogen: zweiter mit der Gegenseite unten
    expect(lowerSides(['same', 'same'])).toEqual([0, 0])
    expect(lowerSides(['same', 'opposite'])).toEqual([0, 180])
  })

  it('zeigt je Anzeichnung einen Querschnitt und nennt die untere Seite in der Anleitung', () => {
    const state = mmState('offset', ['45', '90'])
    state.first = '500'
    state.offset = '100'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="0°-Marke" initialState={state} />)
    expect(html.split('data-testid="lower-side"').length - 1).toBe(2)
    expect(html).toContain('Längsstrich auf die Seite ziehen, die bei Bogen 1 unten an')
    expect(html).toContain('Längsstrich liegt unten.')
    expect(html).toContain('Gegenseite des Längsstrichs liegt unten.')
    expect(html).toContain('Biegeform, diese Seite liegt unten</span>')
  })
})

describe('Richtungskacheln und Anzeichnungs-Skizze', () => {
  const freeState = () => {
    const state = mmState('free', ['45', '90'])
    state.first = '500'
    state.bends = [
      { angle: '90', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '90', turn: 'opposite', leg: '200', unit: 'mm' },
    ]
    return state
  }

  it('ordnet die Richtungen 2 × 2 an: gleich und gegen oben, links und rechts herum unten, je mit Hilfsgrafik', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={freeState()} />)
    const order = ['Gleiche Richtung', 'Gegenrichtung', 'Links herum', 'Rechts herum'].map((label) => html.indexOf(`>${label}<`))
    expect(order.every((index) => index > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(html).toContain('grid grid-cols-2 gap-2')
    expect(html.split('class="h-12 w-12 shrink-0"').length - 1).toBe(4)
  })

  it('zeichnet den Längsstrich blau, ohne Verbindungslinien, Querschnitte mit grauer Rohrwand, Überschrift Ergebnis', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={freeState()} />)
    expect(html).toContain('>Ergebnis</h3>')
    expect(html).not.toContain('Fertiges Teil')
    expect(html).toContain(`stroke="${AXIS_COLORS.z}" stroke-width="2"`)
    expect(html).toContain('Längsstrich</span>')
    // keine weiße Kontur mehr, keine gelbe Markierung auf dem Längsstrich am Rohr
    expect(html).not.toContain('stroke-width="1.5"/><path d="M')
    // je Querschnitt ein grauer Ring (Rohrwand)
    expect(html.split('stroke-opacity="0.4" stroke-width="5"').length - 1).toBe(2)
  })
})

describe('Anzeichnungs-Skizze: gedrehte Querschnitte und Kettenmaß', () => {
  const offset = () => {
    const state = mmState('offset', ['45', '90'])
    state.first = '500'
    state.offset = '100'
    return state
  }

  it('dreht den Querschnitt so, dass die Biegeform immer unten liegt und der Längsstrich mitwandert', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={offset()} />)
    const groups = html.split('data-testid="lower-side"').slice(1)
    const dotY = (group: string) => {
      const match = [...group.matchAll(/<circle cx="[^"]+" cy="([^"]+)" r="2.6"/g)][0]!
      return Number(match[1])
    }
    // Bogen 1: Längsstrich unten an der Biegeform, Bogen 2 (Gegenrichtung): Längsstrich oben
    expect(dotY(groups[0]!)).toBeCloseTo(116 + 9)
    expect(dotY(groups[1]!)).toBeCloseTo(116 - 9)
    // Biegeform als Schale außen unten am Ring, nicht als Teil des Rings
    for (const group of groups) expect(group).toMatch(/A 14 14 0 0 1/)
  })

  it('bemaßt die Abstände vom Rohrende und zwischen den Anzeichnungen', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={offset()} />)
    expect(html).toContain('data-testid="mark-chain"')
    // Rohrende bis 1 und 1 bis 2, ohne letzten Schenkel ist das andere Rohrende offen
    expect(html.split('data-testid="chain-segment"').length - 1).toBe(2)
  })
})

describe('Versatzdreiecke', () => {
  it('liefert kein Dreieck für achsparallele Schenkel, eins für schräg in einer Ebene, zwei für schräg im Raum', () => {
    const o = { x: 0, y: 0, z: 0 }
    expect(offsetTriangles([o, { x: 100, y: 0, z: 0 }])).toEqual([])
    expect(offsetTriangles([o, { x: 50, y: 50, z: 0 }])).toEqual([[o, { x: 50, y: 0, z: 0 }, { x: 50, y: 50, z: 0 }]])
    const space = offsetTriangles([o, { x: 30, y: 40, z: 20 }])
    expect(space).toEqual([
      [o, { x: 30, y: 0, z: 0 }, { x: 30, y: 0, z: 20 }],
      [o, { x: 30, y: 0, z: 20 }, { x: 30, y: 40, z: 20 }],
    ])
  })

  it('sind standardmäßig eingeblendet, der Knopf blendet sie aus', () => {
    const state = mmState('free', ['45', '90'])
    state.first = '500'
    state.bends = [
      { angle: '45', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '90', turn: 'right', leg: '200', unit: 'mm' },
    ]
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={state} />)
    expect(html).toContain('aria-label="Versatzdreiecke ausblenden"')
    expect(html).toContain('data-testid="offset-triangles"')
  })
})

describe('Standardeinheit', () => {
  it('stellt alle Längenfelder auf cm, intern wird in mm gerechnet', () => {
    const state = presetState('free', ['45', '90'])
    expect(state.firstUnit).toBe('cm')
    expect(state.offsetUnit).toBe('cm')
    expect(state.bends.every((item) => item.unit === 'cm')).toBe(true)
    expect(DEFAULT_LENGTH_UNIT).toBe('cm')
  })
})

describe('Gradzahlen, Zuschnitt in cm und zweizeilige Beschriftungen', () => {
  const uState = () => {
    const state = mmState('u', ['45', '90'])
    state.first = '500'
    state.bends = state.bends.map((item, index) => ({ ...item, leg: index === 0 ? '200' : '300' }))
    return state
  }

  it('legt die Gradzahl außen an den Knick, gegenüber der Winkelhalbierenden', () => {
    // Schenkel nach links und nach unten: außen liegt rechts oben
    const at = angleLabelAt({ x: -10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 10 }, 20)
    expect(at.x).toBeCloseTo(20 / Math.SQRT2)
    expect(at.y).toBeCloseTo(-20 / Math.SQRT2)
  })

  it('zeigt die Gradzahl in der Ergebnis-Skizze und in der Anzeichnungs-Skizze', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={uState()} />)
    // zwei Bögen, je in beiden Skizzen
    expect(html.split('data-testid="bend-angle"').length - 1).toBe(4)
    expect(html).toContain('90°</text>')
  })

  it('nennt den Zuschnitt nur in cm mit einer Nachkommastelle', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={uState()} />)
    expect(html).toMatch(/text-3xl font-bold">[\d.]+,\d cm<\/p>/)
    expect(html).not.toMatch(/text-3xl font-bold">[^<]+<\/p><p class="text-base text-muted">= /)
  })

  it('schreibt die Strecke als Überschrift und den Namen des Maßes klein und grau darunter', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={uState()} />)
    expect(html).toContain('<span class="block">Rohrende bis Schnittpunkt 1</span><span class="block text-sm font-normal text-muted">Schenkel L1</span>')
    expect(html).toContain('<span class="block">Mitte bis Mitte</span><span class="block text-sm font-normal text-muted">Breite L2</span>')
  })
})

describe('Schenkel in der Anzeichnungs-Skizze', () => {
  it('beschriftet L1 bis Ln mittig zwischen den Schnittpunkten auf dem geraden Rohr', () => {
    const state = mmState('offset', ['45', '90'])
    state.first = '500'
    state.offset = '100'
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={state} />)
    const labels = [...html.matchAll(/data-testid="mark-leg"[^>]*>L(\d)</g)].map((match) => match[1])
    expect(labels).toEqual(['1', '2', '3'])
  })
})

describe('Beschriftungen frei vom Rohr', () => {
  const bounds = { width: 400, height: 250 }

  it('setzt eine Beschriftung neben das Rohr statt darauf, auch gegen die bevorzugte Richtung', () => {
    // waagrechtes Rohr, ein zweites Rohrstück direkt darunter: die Beschriftung muss nach oben
    const pipe = [{ x: 50, y: 100 }, { x: 350, y: 100 }]
    const below = [{ x: 50, y: 118 }, { x: 350, y: 118 }]
    const [at] = placeLabels([{ anchor: { x: 200, y: 100 }, prefer: { x: 0, y: 1 }, width: 16, height: 12 }], [...pipe, ...below.reverse()], [], bounds)
    expect(at!.y).toBeLessThan(100 - 6 - 6)
  })

  it('lässt zwei Beschriftungen am selben Anker nicht übereinanderliegen', () => {
    const pipe = [{ x: 50, y: 100 }, { x: 350, y: 100 }]
    const request = { anchor: { x: 200, y: 100 }, prefer: { x: 0, y: -1 }, width: 20, height: 12 }
    const [a, b] = placeLabels([request, request], pipe, [], bounds)
    const overlapX = Math.abs(a!.x - b!.x) < 20
    const overlapY = Math.abs(a!.y - b!.y) < 12
    expect(overlapX && overlapY).toBe(false)
  })
})

describe('Ergebnisblock', () => {
  const state = () => {
    const value = mmState('free', ['45', '90'])
    value.first = '500'
    value.bends = [
      { angle: '45', turn: 'same', leg: '300', unit: 'mm' },
      { angle: '90', turn: 'right', leg: '200', unit: 'mm' },
    ]
    return value
  }

  it('fasst Skizze und Zuschnitt in einem Block zusammen, Knöpfe in der Titelzeile', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={state()} />)
    const block = html.slice(html.indexOf('aria-label="Ergebnis Biegefolge"'))
    expect(block.indexOf('>Ergebnis</h3>')).toBeGreaterThan(0)
    for (const label of ['Bezeichnungen ausblenden', 'Versatzdreiecke ausblenden', 'Raster ausblenden']) {
      expect(block.indexOf(`aria-label="${label}"`)).toBeLessThan(block.indexOf('Skizze: fertiges Teil im Schrägbild'))
    }
    expect(block).toContain('Skizze: Markierungen auf dem geraden Rohr')
    expect(html).toContain('So wird angezeichnet:')
    expect(html).toContain('+ Bogen hinzufügen')
    expect(html).not.toContain('Gerechnet wie die Gesamtlänge der Quelle')
  })

  it('beschriftet beide Teile der Markierungs-Skizze', () => {
    const html = renderToStaticMarkup(<PipeBendSequence method={pull} row={r12} markLabel="x" initialState={state()} />)
    expect(html.indexOf('Gerades Rohr, Blick von der Seite')).toBeLessThan(html.indexOf('Querschnitt, Blick vom gemessenen Rohrende'))
  })
})
