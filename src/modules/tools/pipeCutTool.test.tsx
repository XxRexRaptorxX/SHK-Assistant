import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { lengthText, mmText, PipeCut, readLength } from './PipeCut'
import {
  checkPipeCutTool,
  contourFor,
  elbowPick,
  endChoices,
  extraFittings,
  insertionDepth,
  isThread,
  pipeCutLength,
  offsetCutLength,
  minPipeLength,
  directConnections,
  resolvePipeCutTool,
  secondSizes,
  socketDepths,
  systemSizes,
  teeLegOptions,
  teePicks,
  teesFrom,
  teesWith,
  TEE_BRANCH,
  type PipeCutSystem,
  type PipeCutTool,
} from './pipeCutTool'
import { isPipeCutTool } from './schema'
import { filterTools, toolEntries } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.rohrzuschnitt')
if (!entry || !isPipeCutTool(entry)) throw new Error('Zuschnitt-Tool erwartet')
const tool: PipeCutTool = resolvePipeCutTool(entry)
const system = (key: string): PipeCutSystem => {
  const found = tool.systems.find((candidate) => candidate.key === key)
  if (!found) throw new Error(`System ${key} fehlt`)
  return found
}
const profipress = system('viegaProfipress')

describe('Rohrzuschnitt mit Z-Maßen', () => {
  it('ist fehlerfrei, öffentlich und noch ungeprüft', () => {
    expect(checkPipeCutTool(entry)).toEqual([])
    expect(tool.status).toBe('draft')
    expect(tool.visibility).toBe('public')
  })

  it('meldet unbekannte Quellen, doppelte Abmessungen und falsche Anzahl Werte', () => {
    const fitting = profipress.fittings[0]!
    const broken: PipeCutTool = {
      ...tool,
      sources: [...tool.sources, { key: 'extra', name: 'Extra', source: 'x' }],
      systems: [
        {
          ...profipress,
          fittings: [
            { ...fitting, ref: { source: 'fehlt', where: 'S. 1' }, rows: [...fitting.rows, fitting.rows[0]!, { d: ['15'], z: [1, 2] }] },
          ],
        },
      ],
      todos: ['Inhalt fehlt'],
    }
    const issues = checkPipeCutTool(broken)
    expect(issues).toContain(`systems (viegaProfipress), ${fitting.key}: unbekannte Quelle "fehlt"`)
    expect(issues).toContain(`systems (viegaProfipress), ${fitting.key}: Abmessung 12 doppelt`)
    expect(issues).toContain(`systems (viegaProfipress), ${fitting.key}, rows[${fitting.rows.length + 1}] (15): 1 Werte für d und 1 für z erwartet`)
    expect(issues).toContain('sources (extra): wird nirgends zitiert')
    expect(issues).toContain('todos[0]: muss mit „TODO: Inhalt fehlt“ beginnen')
  })

  it('übernimmt die Z-Maße aus den Herstellertabellen', () => {
    // Viega Profipress-Bogen 90° Modell 2416, d 22: Z 26 mm, Vorgängerversion Z* 19 mm
    const elbow = elbowPick(profipress, '22', 90)!
    expect(elbow.row.z).toEqual([26])
    expect(elbow.row.zPrevious).toEqual([19])
    // Viega Profipress-T-Stück Modell 2418, 22 × 22 × 22: Z1 19, Z2 15, Z3 19
    expect(teePicks(profipress, '22', 'teeRun')[0]!.row.z).toEqual([19, 15, 19])
    // Geberit Mapress Edelstahl Bogen 90° d22 (30104): Z 2,6 cm
    expect(elbowPick(system('geberitMapressEdelstahl'), '22', 90)!.row).toMatchObject({ z: [26], article: '30104' })
    // Uponor S-Press PLUS Winkel 90° 20-20 (1070524): z1 16 mm, l1 37,3 mm
    expect(elbowPick(system('uponorSPressPlus'), '20', 90)!.row).toMatchObject({ z: [16], l: [37.3], article: '1070524' })
    // VSH XPress Edelstahl Bogen 90° R2708, d 22 (6190228): z 30 mm, l 51 mm; Kupfer 7002A, d 22: z 26 mm, l 47 mm
    expect(elbowPick(system('vshEdelstahl'), '22', 90)!.row).toMatchObject({ z: [30], l: [51], article: '6190228' })
    expect(elbowPick(system('vshKupfer'), '22', 90)!.row).toMatchObject({ z: [26], l: [47] })
    // Pipetec PFW2020: Z 18, L 41; Rehau PX 90° 20: z 26, a 43; Conel CCCB22: Z 27, L 50
    expect(elbowPick(system('pipetec'), '20', 90)!.row).toMatchObject({ z: [18], l: [41] })
    expect(elbowPick(system('rehauRautitan'), '20', 90)!.row).toMatchObject({ z: [26], l: [43] })
    expect(elbowPick(system('conelCopper'), '22', 90)!.row).toMatchObject({ z: [27], l: [50] })
    expect(elbowPick(system('conexBPress'), '22', 90)!.row).toMatchObject({ z: [19], l: [42] })
    // Geberit Mepla Winkel 90° d20: Z 2,2 cm, L 5,1 cm; Conex >B< Press XL P5002, 108: L 205,5, Z 145; Gas mit eigener Artikelnummer
    expect(elbowPick(system('geberitMepla'), '20', 90)!.row).toMatchObject({ z: [22], l: [51] })
    expect(elbowPick(system('conexBPress'), '108', 90)!.row).toMatchObject({ z: [145], l: [205.5] })
    // SANHA-Press Bogen 90° 16002A22: H 50, z 27; Gas mit eigener Nummer 110002A22; NiroTherm 22: neu z 26 (H 49), alt z 28
    expect(elbowPick(system('sanhaPress'), '22', 90)!.row).toMatchObject({ z: [27], l: [50], article: '16002A22' })
    expect(elbowPick(system('sanhaPressGas'), '22', 90)!.row).toMatchObject({ z: [27], l: [50], article: '110002A22' })
    expect(elbowPick(system('sanhaNiroTherm'), '22', 90)!.row).toMatchObject({ z: [26], l: [49], zPrevious: [28] })
    // SANHA-Press T-Stück egal 22 (S. 5, nur als Bild im PDF): Durchgang L 39 / z 15, Abzweig H 37 / z 13
    expect(teePicks(system('sanhaPress'), '22', 'teeRun')[0]!.row).toMatchObject({ z: [15, 13, 15], l: [39, 37, 39] })
    const gas = elbowPick(system('geberitMapressEdelstahlGas'), '28', 90)!.row
    expect(gas.article).toBeTruthy()
    expect(gas.article).not.toBe(elbowPick(system('geberitMapressEdelstahl'), '28', 90)!.row.article)
  })

  it('setzt mitgenutzte Zeilen mit eigener Artikelnummer ein und meldet falsche Verweise', () => {
    const own = profipress.fittings[0]!
    const copy = (over: object): PipeCutTool => ({
      ...tool,
      systems: [
        profipress,
        { ...profipress, key: 'kopie', fittings: [{ ...own, rows: [], sameAs: { system: 'viegaProfipress', fitting: own.key, articles: { '22': 'X 1' }, ...over } }] },
      ],
    })
    expect(resolvePipeCutTool(copy({})).systems[1]!.fittings[0]!.rows).toEqual([{ ...own.rows.find((row) => row.d[0] === '22')!, article: 'X 1' }])
    expect(checkPipeCutTool(copy({ articles: { '23': '' } }))).toContain(`systems (kopie), ${own.key}: sameAs: Abmessung 23 fehlt beim Ziel`)
    expect(checkPipeCutTool(copy({ fitting: 'fehlt' }))).toContain(`systems (kopie), ${own.key}: sameAs: "viegaProfipress/fehlt" gibt es nicht`)
  })

  it('nennt die Presskontur mit Quelle, bei Schiebehülsen keine', () => {
    expect(system('geberitMapressEdelstahl').contour).toBe('M')
    expect(system('conelCopper').contour).toBe('V')
    expect(system('rehauRautitan').contour).toBeUndefined()
    // Nur beim Nachschlagen, in der Überschrift über der Legende
    const html = (mode: 'lookup' | 'calculate') =>
      renderToStaticMarkup(<PipeCut tool={tool} initialMode={mode} initialSystem="conelCopper" initialSize="22" />)
    expect(html('lookup')).toContain('Presskontur <strong class="text-accent">V</strong>')
    expect(html('lookup')).toContain('Quelle Presskontur: Conel')
    expect(html('calculate')).not.toContain('Presskontur <strong')
    // XL-Größen können eine andere Kontur haben
    expect(contourFor(profipress, '54')).toBe('V')
    expect(contourFor(profipress, '76,1')).toBe('VF')
  })

  it('rechnet Mittenmaß minus Z-Maße und Wandabstände', () => {
    const elbow = elbowPick(profipress, '22', 90)!
    const tee = teePicks(profipress, '22', 'teeRun')[0]!
    expect(pipeCutLength(1000, [{ pick: elbow, wall: 0 }, { pick: tee, wall: 0 }])).toEqual({ length: 955, previousLength: 962 })
    expect(pipeCutLength(1000, [{ pick: elbow, wall: 40 }, { wall: 0 }]).length).toBe(934)
    expect(pipeCutLength(1000, [{ wall: 0 }, { wall: 0 }])).toEqual({ length: 1000 })
  })

  it('bietet je Abmessung nur vorhandene Fittings an, gleiche T-Stücke zuerst', () => {
    expect(endChoices(profipress, '22').map((choice) => choice.key)).toEqual(['elbow:90', 'elbow:45', 'teeRun', 'teeBranch', 'none'])
    const branch = teePicks(profipress, '15', 'teeBranch')
    expect(branch[0]!.label).toBe('15 × 15 × 15')
    expect(branch.every((pick) => pick.leg === TEE_BRANCH && pick.row.d[TEE_BRANCH] === '15')).toBe(true)
    expect(systemSizes(profipress)).toEqual(['12', '15', '18', '22', '28', '35', '42', '54', '64', '76,1', '88,9', '108'])
    expect(systemSizes(system('viegaMegapress'))).toEqual(['⅜', '½', '¾', '1', '1 ¼', '1 ½', '2'])
  })

  it('rechnet Eingaben in anderen Längeneinheiten in mm um', () => {
    expect(readLength('1', 'm')).toEqual({ mm: 1000, error: false })
    expect(readLength('95,5', 'cm')).toEqual({ mm: 955, error: false })
    expect(readLength('-3', 'mm').error).toBe(true)
    expect(mmText(49.5)).toBe('49,5 mm')
  })

  const calculate = (initialCalc: Parameters<typeof PipeCut>[0]['initialCalc']) =>
    renderToStaticMarkup(
      <PipeCut
        tool={tool}
        initialMode="calculate"
        initialSystem="viegaProfipress"
        initialSize="22"
        initialCalc={{ unit: 'mm', wallUnit: 'mm', ...initialCalc }}
      />,
    )

  const lookup = (props: Partial<Parameters<typeof PipeCut>[0]> = {}) =>
    renderToStaticMarkup(<PipeCut tool={tool} initialMode="lookup" initialSystem="viegaProfipress" initialSize="22" {...props} />)

  it('zeigt Z-Maß und Einschubtiefe in jeder Kachel, unten alle Maße des Fittings', () => {
    const z = lookup()
    expect(z).not.toContain('Welches Maß?')
    for (const value of ['Z = 26', 'Z = 11']) expect(z).toContain(value)
    // Einschubtiefe zusätzlich in jeder Kachel, Anschlüsse einzeln benannt statt „29 / 16“
    for (const value of ['e = 23', '>Z1 = 29<', '>Z2 = 16<', '>e1 = 23<']) expect(z).toContain(value)
    expect(z).not.toMatch(/\d+ \/ \d+/)
    // Erst alle Einstellungen, dann nur noch Kacheln
    expect(z.indexOf('>Größe 3<')).toBeLessThan(z.indexOf('aria-label="Bögen und T-Stücke"'))
    // Feld „Alle Maße“ mit dem ersten Fitting (Bogen 90°): Z 26, L 49, e 23, Vorgängerversion Z* 19
    expect(z).toContain('Alle Maße: Bogen 90°')
    for (const value of ['Z = 26', 'e = 23', 'L = 49', 'Vorgängerversion: Z* = 19', 'Art.-Nr. 291 518']) expect(z).toContain(value)
    // Länge, Schlüsselweite und Höhen klein dazu, soweit angegeben; Legende erklärt die Buchstaben
    for (const text of ['>L = 49<', '>L1 = 42<', 'SW1 = ', 'H1 = ']) expect(z).toContain(text)
    for (const text of ['Z-Maß', 'Einschubtiefe', 'Baulänge', 'Schlüsselweite', 'Höhe']) expect(z).toContain(`${text}</dd>`)
    expect(z).not.toContain('<table')
    expect(z).not.toContain('Rohr ablängen auf')
  })

  it('zeigt beim T-Stück alle drei Anschlüsse, Abzweig und zweiten Durchgang frei wählbar', () => {
    // Durchgang d1 = 22: Abzweige und zweite Durchgänge aus der Herstellertabelle
    const tees = teesFrom(profipress, '22')
    expect(new Set(tees.map((tee) => tee.row.d[1]).filter((d) => !isThread(d!)))).toEqual(new Set(['12', '15', '18', '22', '28']))
    // Gewindeabgang, z. B. 22 × Rp ½ × 22 (Modell 2217.2)
    expect(tees.map((tee) => tee.row.d.join(' × '))).toContain('22 × Rp ½ × 22')
    expect(lookup({ initialFitting: 'tee', initialTee: ['Rp ½', '22'] })).toContain('Alle Maße: T-Stück 22 × Rp ½ × 22')
    // Vorauswahl: gleiches T-Stück 22 × 22 × 22 (Z 19 / 15 / 19, L 42 / 38 / 42)
    const equal = lookup({ initialFitting: 'tee' })
    expect(equal).toContain('Alle Maße: T-Stück 22 × 22 × 22')
    for (const value of ['>Z1 = 19<', '>Z2 = 15<', '>Z3 = 19<']) expect(equal).toContain(value)
    for (const value of ['Z = 19', 'Z = 15', 'e = 23', 'L = 42', 'L = 38']) expect(equal).toContain(value)
    // Profipress-T-Stück 2418, 22 × 15 × 18: Z 17 / 15 / 22, L 41 / 37 / 44
    const reduced = lookup({ initialFitting: 'tee', initialTee: ['15', '18'] })
    expect(reduced).toContain('Alle Maße: T-Stück 22 × 15 × 18')
    for (const value of ['Z = 17', 'Z = 22', 'e = 24', 'e = 22', 'Art.-Nr. 315 078']) expect(reduced).toContain(value)
    // Ungültige Kombination fällt auf den ersten passenden Durchgang zurück
    expect(renderToStaticMarkup(<PipeCut tool={tool} initialMode="lookup" initialSystem="viegaProfipress" initialSize="22" initialTee={['28', '15']} />)).toContain(
      'T-Stück 22 × 28 × 22',
    )
  })

  it('zeigt weitere Fittings unter Z-Maß, nach Gruppen, mit Feld für alle Maße', () => {
    const html = lookup({ initialFitting: 'extra:Übergangsstück mit Außengewinde' })
    for (const group of ['Übergänge auf Gewinde', 'Muffen und Reduzierungen', 'Verschraubungen', 'Wandscheiben und Winkel', 'Überbögen']) {
      expect(html).toContain(`aria-label="${group}"`)
    }
    expect(html).toContain('Alle Maße: Übergangsstück mit Außengewinde')
    expect(html).toContain('Rohranschlag bis Ende des Außengewindes')
  })

  it('nennt die Mindestrohrlänge aus Einschubtiefen und Pressabstand und warnt, wenn das Rohr zu kurz ist', () => {
    const elbow90 = (key: string) => elbowPick(system(key), '22', 90)
    // VSH Handbuch S. 28: 22 mm Kupfer es 21, dmin 10 → Mindestrohrlänge 52 (Herstellertabelle)
    expect(minPipeLength(system('vshKupfer'), '22', [elbow90('vshKupfer'), elbow90('vshKupfer')])?.min).toBe(52)
    // Conel Tabelle 8: 22 mm E 23, A 20 → Mindestrohrlänge 66 (Herstellertabelle)
    expect(minPipeLength(system('conelCopper'), '22', [elbow90('conelCopper'), elbow90('conelCopper')])?.min).toBe(66)
    // Viega Profipress 22: e 23, amin 0 (Pressbacke) → 46; 64 mm Pressring: amin 15
    const profi = minPipeLength(profipress, '22', [elbow90('viegaProfipress'), elbow90('viegaProfipress')])!
    expect(profi.min).toBe(46)
    expect(profi.gap?.tool).toBe('Pressbacke')
    // Ohne Herstellerangabe zum Pressabstand: nur beide Einschubtiefen
    expect(minPipeLength(system('geberitMapressEdelstahl'), '22', [elbowPick(system('geberitMapressEdelstahl'), '22', 90), elbowPick(system('geberitMapressEdelstahl'), '22', 90)])?.gap).toBeUndefined()
    // Mitte Bogen bis Mitte Bogen 70 mm: 70 − 2 × 26 = 18 mm < 46 mm
    const html = calculate({ measure: '70' })
    expect(html).toContain('Rohr zu kurz: Mindestrohrlänge <strong>46 mm</strong>')
    // Zu kurzes Ergebnis ausgegraut und durchgestrichen, gültiges in Akzentfarbe
    expect(html).toContain('text-4xl font-bold text-muted line-through decoration-2')
    expect(html).toContain('(zu kurz)')
    expect(calculate({ measure: '200' })).toContain('text-4xl font-bold text-accent')
    expect(calculate({ measure: '200' })).toContain('Mindestrohrlänge <strong>46 mm</strong>')
    expect(calculate({ measure: '200' })).not.toContain('Rohr zu kurz')
  })

  it('schlägt im Versprung einen Bogen mit Einsteckende direkt im Bogen i/i vor, wenn der Versatz passt', () => {
    // Conel 45° 22: Einsteckende CCCB2245A 36 + Z Bogen i/i CCCB2245 11 = 47 Mittenmaß → Versatz 47 × sin 45° = 33,2
    const [direct] = directConnections(system('conelCopper'), '22', 45)
    expect(direct?.center).toBe(47)
    expect(direct?.offset).toBeCloseTo(33.23, 2)
    const html = renderToStaticMarkup(
      <PipeCut tool={tool} initialMode="calculate" initialSystem="conelCopper" initialSize="22" initialCalc={{ unit: 'mm', layout: 'offset', offsetAngle: 45, measure: '33' }} />,
    )
    expect(html).toContain('Passt ohne Rohrstück:')
    expect(html).toContain('CCCB2245A')
    // Großer Versatz: kein Vorschlag
    expect(
      renderToStaticMarkup(
        <PipeCut tool={tool} initialMode="calculate" initialSystem="conelCopper" initialSize="22" initialCalc={{ unit: 'mm', layout: 'offset', offsetAngle: 45, measure: '300' }} />,
      ),
    ).not.toContain('ohne Rohrstück')
    // Nachschlagen zeigt Bögen mit Einsteckende weiterhin nur, wenn die Pressseite abweicht
    expect(extraFittings(system('conelCopper'), '22').some((extra) => extra.label.startsWith('Bogen 45° mit Einsteckende'))).toBe(false)
  })

  it('rechnet den Versprung mit zwei Bögen (45° oder 90°), wahlweise ab Wand gemessen', () => {
    const pick = elbowPick(profipress, '22', 45)!
    // Profipress-Bogen 45° d22: Z = 11; Versatz 200 → Schräge 200 × √2 = 282,84, Rohr 282,84 − 2 × 11
    const plain = offsetCutLength(200, 0, 45, [pick, pick])
    expect(plain.diagonal).toBeCloseTo(282.84, 2)
    expect(plain.length).toBeCloseTo(260.84, 2)
    // Ab Wand: 500 bis zur vorhandenen Leitung, neue Leitung 300 von der Wand → gleicher Versatz
    expect(offsetCutLength(500, 300, 45, [pick, pick]).length).toBeCloseTo(plain.length, 6)
    const html = calculate({ layout: 'offset', measure: '500', atWall: true, wall: '300' })
    expect(html).toContain('>Versprung<')
    expect(html).toContain('V × 1,414')
    // Skizze mit Wand: L (Wand bis vorhandene Leitung), a und V
    for (const letter of ['L', 'a', 'V']) expect(html).toContain('>' + letter + '</text>')
    expect(calculate({ layout: 'offset', measure: '200' })).not.toContain('>L</text>')
    expect(html).toContain('Wandabstand (a)')
    expect(html).toContain('260,8 mm')
    expect(calculate({ layout: 'offset', measure: '10' })).toContain('Der Versatz ist zu klein')
    // 90°: Mittenmaß = Versatz; Profipress-Bogen 90° d22: Z = 26 → 200 − 2 × 26 = 148
    const elbow90 = elbowPick(profipress, '22', 90)!
    expect(offsetCutLength(200, 0, 90, [elbow90, elbow90]).length).toBeCloseTo(148, 6)
    const html90 = calculate({ layout: 'offset', offsetAngle: 90, measure: '200' })
    expect(html90).toContain('Mitte bis Mitte (= V)')
    expect(html90).toContain('148 mm')
  })

  it('nennt in der Systemauswahl den Hersteller nur beim gewählten Eintrag', () => {
    const html = lookup({ initialSystem: 'viegaSanpress' })
    expect(html).toContain('<optgroup label="Viega">')
    expect(html).toMatch(/<option value="viegaSanpress" selected="">Viega Sanpress<\/option>/)
    expect(html).toContain('<option value="viegaProfipress">Profipress</option>')
  })

  it('nennt nachgetragene Presskonturen nur mit Quelle', () => {
    // REMS-Übersicht S. 39: Temponox V 15–54, VFz ab 76,1; Sanfix Fosta VP
    expect(contourFor(system('viegaTemponox'), '22')).toBe('V')
    expect(contourFor(system('viegaTemponox'), '76,1')).toBe('VF')
    expect(system('viegaSanfixFosta').contour).toBe('VP')
    expect(system('geberitMapressTherm').contourRef?.source).toBe('geberitThermFlyer')
    expect(system('viegaGeopress').contour).toBeUndefined()
    // Festlegung des Inhabers: alle Sanpress- bzw. Megapress-Varianten mit derselben Kontur
    for (const [variant, base] of [
      ['viegaSanpressLF', 'viegaSanpress'],
      ['viegaSanpressInoxLF', 'viegaSanpressInox'],
      ['viegaSanpressInoxG', 'viegaSanpressInox'],
      ['viegaMegapressG', 'viegaMegapress'],
      ['viegaMegapressS', 'viegaMegapress'],
    ] as const) {
      for (const size of ['22', '76,1', '½']) expect(contourFor(system(variant), size)).toBe(contourFor(system(base), size))
    }
  })

  it('zeigt die Werkstoffe einheitlich unter dem Systemnamen, mit Quelle', () => {
    // Viega Temponox: Verbinder Edelstahl 1.4301, Rohre Edelstahl 1.4520 (Systemseite, „Werkstoffe“)
    expect(system('viegaTemponox').material).toEqual({ fitting: ['X5CrNi18-10 (1.4301)'], pipe: ['X2CrTi17 (1.4520)'] })
    for (const s of tool.systems) expect(Boolean(s.material) === Boolean(s.materialRef)).toBe(true)
    const html = lookup({ initialSystem: 'viegaTemponox', initialSize: '22' })
    expect(html).toContain('aria-label="Werkstoffe"')
    expect(html).toContain('<dt class="font-semibold">Rohr</dt><dd><span><span class="whitespace-nowrap">X2CrTi17 (1.4520)</span></span></dd>')
    expect(html).toContain('Quelle Werkstoffe:')
  })

  it('übernimmt die Viega-Systeme aus den Submittal Packages', () => {
    // Viega Lötfittings Bogen 90° Modell 95002A, d15: Z 18, L 29 (Art. 100 018)
    expect(elbowPick(system('viegaLoetfittings'), '15', 90)?.row).toMatchObject({ z: [18], l: [29], article: '100 018' })
    // Viega Seapress-Bogen 90° Modell 0316, d22: Z 26, L 49 (Art. 453 176)
    expect(elbowPick(system('viegaSeapress'), '22', 90)?.row).toMatchObject({ z: [26], l: [49], article: '453 176' })
    for (const key of ['viegaSanpressLF', 'viegaSanpressInoxLF', 'viegaPrestaboLF', 'viegaSanfixFosta', 'viegaMaxiplex', 'viegaGeopress', 'viegaGeopressK', 'viegaGeopressKGas']) {
      expect(system(key).description).toBeTruthy()
    }
  })

  it('zeigt Bögen mit Einsteckende nur, wo die Pressseite vom Bogen abweicht', () => {
    // Geberit Mapress C-Stahl Bogen 90° mit Einschubende d15 (20302): Z 18, L 38, H 48; Bogen 90° d15: Z 29, L 49
    const cStahl = system('geberitMapressCStahl')
    const pick = extraFittings(cStahl, '15').find((extra) => extra.label === 'Bogen 90° mit Einsteckende')?.picks[0]
    expect(pick?.row).toMatchObject({ z: [18, 48], l: [38, 48], article: '20302' })
    expect(elbowPick(cStahl, '15', 90)?.row).toMatchObject({ z: [29], l: [49] })
    // Viega Sanpress 2216.1 d15: gleiche Pressseite wie 2216, darum keine Kachel
    expect(extraFittings(system('viegaSanpress'), '15').some((extra) => extra.label.startsWith('Bogen'))).toBe(false)
    expect(extraFittings(system('viegaSanpress'), '22').find((extra) => extra.label === 'Bogen 90° mit Einsteckende')?.picks[0]?.row).toMatchObject({
      z: [24, 47],
      l: [48, 47],
    })
    const html = lookup({ initialSystem: 'geberitMapressCStahl', initialSize: '15', initialFitting: 'extra:Bogen 90° mit Einsteckende' })
    expect(html).toContain('aria-label="Bögen mit Einsteckende (i/a)"')
    expect(html).toContain('Alle Maße: Bogen 90° mit Einsteckende')
    expect(html).toContain('Mitte bis Ende des Einsteckendes')
    const broken = structuredClone(entry)
    broken.systems.find((candidate) => candidate.key === 'geberitMapressCStahl')!.fittings.find((f) => f.key.startsWith('spigotElbow'))!.rows[0]!.l = [38, 50]
    expect(checkPipeCutTool(broken).some((issue) => issue.endsWith('am Einsteckende muss Z = L sein'))).toBe(true)
  })

  it('filtert mit Größe 2 alle Fittings: Reduzierung, Gewinde und Mitte des T-Stücks', () => {
    const { pipes, inner, outer } = secondSizes(profipress, '22')
    expect(pipes).toEqual(['12', '14', '15', '16', '18', '22', '28', '35', '42', '54'].filter((d) => pipes.includes(d)))
    expect(pipes).toEqual(expect.arrayContaining(['15', '22', '28']))
    expect(inner).toContain('Rp ½')
    expect(outer).toContain('R ¾')
    // 22 → 15: Reduzierungen und T-Stück, keine Gewindeteile, Bögen bleiben
    const reduced = lookup({ initialTee: ['15', '22'] })
    for (const text of ['>Bogen 90°', 'T-Stück 22 × 15 × 22', 'Reduziermuffe', 'Reduzierstück']) expect(reduced).toContain(text)
    for (const group of ['Übergänge auf Gewinde', 'Wandscheiben und Winkel']) expect(reduced).not.toContain(`aria-label="${group}"`)
    // Innengewinde ½
    const thread = lookup({ initialTee: ['Rp ½', '22'] })
    expect(thread).toContain('Wandscheibe')
    expect(thread).not.toContain('Übergangsstück mit Außengewinde')
    expect(thread).not.toContain('aria-label="Muffen und Reduzierungen"')
  })

  it('bestimmt die Einschubtiefe weiterer Fittings aus L − Z, sonst gekennzeichnet vom Bogen', () => {
    const depths = (label: string, size: string, name: string) => {
      const pick = extraFittings(profipress, size)
        .find((extra) => extra.label === label)!
        .picks.find(({ row }) => row.d.join(' × ') === name)!
      return socketDepths(profipress, pick.fitting, pick.row)
    }
    // Außengewinde: L − Z ist genau die Einschubtiefe
    expect(depths('Übergangsstück mit Außengewinde', '12', '12 × R ⅜')).toEqual([{ d: '12', depth: 17, approximate: false }])
    // Wandscheibe: L1 50 − Z1 27
    expect(depths('Wandscheibe', '22', '22 × Rp ½')).toEqual([{ d: '22', depth: 23, approximate: false }])
    // Innengewinde: L − Z enthält die Gewindelänge, daher vom Bogen
    expect(depths('Übergangsstück mit Innengewinde', '22', '22 × Rp ½')).toEqual([{ d: '22', depth: 23, approximate: true }])
    // Verschraubung: L − Z = 47 mm ist gerundet, 23,5 mm je Seite wäre falsch genau
    expect(depths('Verschraubung', '22', '22 × 22')).toEqual([{ d: '22', depth: 23, approximate: true }])
    // Reduziermuffe mit zwei Größen
    expect(depths('Reduziermuffe', '22', '22 × 15').map(({ d, approximate }) => [d, approximate])).toEqual([
      ['22', true],
      ['15', true],
    ])
  })

  it('deutet Z der geraden Fittings richtig: L − Z ist die Summe der Einschubtiefen', () => {
    // Gilt für jede Zeile der Pressanschlüsse; so fiel auf, dass der Überbogen 2427 ein Einsteckende hat
    for (const key of ['viegaSanpress', 'viegaPrestabo', 'viegaMegapress', 'viegaRaxofix']) {
      const current = system(key)
      for (const size of systemSizes(current)) {
        const elbow = elbowPick(current, size, 90)
        if (!elbow) continue
        for (const { picks } of extraFittings(current, size)) {
          for (const { fitting, row } of picks) {
            if (fitting.type !== 'inline' || !row.l || row.d.some((d) => !isThread(d) && d !== size)) continue
            if (fitting.ends![1] === 'female') continue
            const sockets = fitting.ends!.filter((end) => end === 'press').length
            expect(Math.abs(row.l[0]! - row.z[0]! - sockets * insertionDepth(elbow)!), `${fitting.key} ${row.d.join('×')}`).toBeLessThanOrEqual(2)
          }
        }
      }
    }
    const crossovers = profipress.fittings.filter((fitting) => fitting.crossover)
    expect(crossovers.map((fitting) => [fitting.model, fitting.ends![0]])).toEqual([
      ['Modell 2427', 'spigot'],
      ['Modell 2428', 'press'],
    ])
  })

  it('zeigt im Rechner Anfangs- und Endelement mit den nötigen Parametern', () => {
    const elbows = calculate({})
    for (const option of ['Bogen', 'T-Stück', 'Anschlag', 'Mitte', 'Vorderkante']) {
      expect(elbows.match(new RegExp(`>${option}</button>`, 'g'))?.length, option).toBe(2)
    }
    expect(elbows.match(/aria-label="Gradzahl"/g)?.length).toBe(2)
    expect(elbows.match(/>Größe</g)?.length).toBe(1)
    expect(elbows).not.toContain('Genutzter Abgang')
    // Umschalter oben ohne sichtbare Überschrift, Name nur für Screenreader
    expect(elbows).toContain('aria-label="Ansicht"')
    expect(elbows).not.toContain('>Ansicht<')
    // Rohrlänge berechnen steht vorn und ist vorausgewählt
    expect(elbows.indexOf('Rohrlänge berechnen')).toBeLessThan(elbows.indexOf('Maße nachschlagen'))
    expect(renderToStaticMarkup(<PipeCut tool={tool} />)).toContain('aria-label="Anfangselement"')
    // Länge und Wandabstand stehen zusammen zwischen Anfangs- und Endelement
    expect([...elbows.matchAll(/<section role="group" aria-label="([^"]+)"/g)].map((match) => match[1])).toEqual(['Anfangselement', 'Zwischenelement', 'Endelement'])
    const between = elbows.slice(elbows.indexOf('Zwischenelement'), elbows.indexOf('>Endelement</h3>'))
    expect(between).toContain('Gemessene Länge (L)')
    expect(between).toContain('Zur Wand gemessen?')
    // Anschlag braucht außer der Größe nichts
    const stops = calculate({ start: { kind: 'stop', angle: 90 }, end: { kind: 'stop', angle: 90 }, measure: '500' })
    expect(stops).not.toContain('>Gradzahl<')
    expect(stops).not.toContain('>Vorderkante<')
    expect(stops).toContain('>500 mm</p>')
  })

  it('fragt beim T-Stück erst nach der Größe, dann immer nach Mitte oder Durchgang', () => {
    const legs = (key: string, label: string, front = false, size?: string) => {
      const current = system(key)
      return teeLegOptions(current, teesWith(current).find((option) => option.label === label)!, front, size)
    }
    const both = [
      { leg: 0, label: 'Durchgang' },
      { leg: 1, label: 'Mitte' },
    ]
    expect(legs('viegaProfipress', '22 × 22 × 22')).toEqual(both)
    // Auch bei gleichem Maß (Vorderkante überall 23 mm, Mapress Kupfer Z überall gleich) bleibt die Wahl sichtbar
    expect(legs('viegaProfipress', '22 × 22 × 22', true)).toEqual(both)
    expect(legs('geberitMapressKupfer', '22 × 22 × 22')).toEqual(both)
    // Reduziert: Größe je Anschluss, mit Rohrgröße nur die passenden
    expect(legs('viegaProfipress', '28 × 22 × 28')).toEqual([
      { leg: 0, label: 'Durchgang (28 mm)' },
      { leg: 1, label: 'Mitte (22 mm)' },
    ])
    expect(legs('viegaProfipress', '28 × 22 × 28', false, '22')).toEqual([{ leg: 1, label: 'Mitte (22 mm)' }])
    expect(legs('viegaProfipress', '22 × 15 × 18').map(({ label }) => label)).toEqual(['Durchgang (22 mm)', 'Mitte (15 mm)', 'Durchgang (18 mm)'])
    // In einen Gewindeabgang passt kein Pressrohr
    expect(legs('viegaProfipress', '22 × Rp ½ × 22').map(({ leg }) => leg)).toEqual([0])

    // Anfang: alle T-Stücke, keine eigene Rohrgröße; Ende: nur T-Stücke mit 22 mm
    const start = calculate({ start: { kind: 'teeCenter', angle: 90 } })
    expect(start).toContain('Genutzter Abgang')
    expect(start).not.toContain('>Größe<')
    expect(start).toContain('>54 × 54 × 54</option>')
    const end = calculate({ end: { kind: 'teeCenter', angle: 90 } })
    expect(end).toContain('>28 × 22 × 28</option>')
    expect(end).not.toContain('>54 × 54 × 54</option>')
  })

  it('rechnet von Element zu Element, mit Vorgängerversion und Quelle', () => {
    // 1 m, Mitte Bogen 90° (Z 26) bis Mitte T-Stück, Durchgang (Z 19)
    const html = calculate({ end: { kind: 'teeCenter', angle: 90 }, measure: '1', unit: 'm' })
    expect(html).toContain('0,955 m')
    expect(html).toContain('= 955 mm')
    expect(html).toContain('962 mm')
    expect(html).not.toContain('x = L')
    expect(html).toContain('Viega Online-Katalog, Profipress-Bogen 90° - Modell 2416')
    // Rohr im Abgang: Z 15
    expect(calculate({ end: { kind: 'teeCenter', angle: 90, leg: TEE_BRANCH }, measure: '1000' })).toContain('>959 mm</p>')
    // Beide Enden mit eigener Gradzahl: 1000 − 26 (90°) − 11 (45°)
    expect(calculate({ end: { kind: 'elbowCenter', angle: 45 }, measure: '1000' })).toContain('>963 mm</p>')
    // Anschlag bis Mitte Bogen
    expect(calculate({ start: { kind: 'stop', angle: 90 }, measure: '1000' })).toContain('>974 mm</p>')
  })

  it('addiert an der Vorderkante die Einschubtiefe L − Z und zieht den Wandabstand ab', () => {
    // Profipress-Bogen 90° d22: L 49, Z 26 → Einschubtiefe 23 mm
    expect(insertionDepth(elbowPick(profipress, '22', 90)!)).toBe(23)
    const front = calculate({ start: { kind: 'elbowFront', angle: 90 }, measure: '1000' })
    expect(front).toContain('>997 mm</p>')
    // Vorderkante bis Vorderkante
    expect(
      calculate({ start: { kind: 'elbowFront', angle: 90 }, end: { kind: 'teeFront', angle: 90 }, measure: '1000' }),
    ).toContain('>1.046 mm</p>')
    // Bis Wand gemessen, Wandabstand 4 cm
    const wall = calculate({ start: { kind: 'elbowFront', angle: 90 }, end: { kind: 'teeCenter', angle: 90 }, measure: '1000', atWall: true, wall: '4', wallUnit: 'cm' })
    expect(wall).toContain('>964 mm</p>')
    // Ein früher eingetragener Wandabstand zählt ohne „Ja“ nicht mit
    expect(calculate({ measure: '1000', atWall: false, wall: '40' })).toContain('>948 mm</p>')
  })

  it('passt die Skizze an die Auswahl an und zeigt Werte in cm', () => {
    expect(lengthText(955, 'cm')).toBe('95,5 cm')
    expect(lengthText(949.5, 'cm')).toBe('94,95 cm')
    expect(lengthText(1000, 'm')).toBe('1 m')
    const render = (initialCalc: Parameters<typeof PipeCut>[0]['initialCalc']) =>
      renderToStaticMarkup(
        <PipeCut tool={tool} initialMode="calculate" initialSystem="viegaProfipress" initialSize="22" initialCalc={initialCalc} />,
      )
    // Vorbelegung cm: 100 cm − 4 cm − 26 mm − 26 mm
    const html = render({ measure: '100', atWall: true, wall: '4' })
    // Skizze nur mit Buchstaben, die Werte stehen in der Legende direkt darunter, das Ergebnis danach im eigenen Block
    for (const letter of ['L', 'x', 'a', 'Z1', 'Z2', '90°']) expect(html).toContain(`>${letter}</text>`)
    // Größe je Fitting: beide Bögen bzw. alle drei Anschlüsse des T-Stücks
    expect(html.match(/>22 mm<\/text>/g)).toHaveLength(2)
    const reduced = render({ start: { kind: 'stop', angle: 90 }, end: { kind: 'teeCenter', angle: 90, tee: teesWith(profipress, '22').find((tee) => tee.label === '22 × 15 × 18')!.key } })
    for (const text of ['22 mm', '15 mm', '18 mm']) expect(reduced).toContain(`>${text}</text>`)
    const legend = html.slice(html.indexOf('aria-label="Legende"'), html.indexOf('aria-label="Ergebnis"'))
    for (const text of ['100 cm', '4 cm', 'Z-Maß Bogen 90°', '26 mm', '90,8 cm']) expect(legend).toContain(text)
    expect(html.indexOf('aria-label="Skizze')).toBeLessThan(html.indexOf('aria-label="Legende"'))
    expect(html.slice(html.indexOf('aria-label="Ergebnis"'))).toContain('Art.-Nr. 291 518')
    // Ohne Eingabe nur die Buchstaben, kein Ergebnis
    const empty = render({ end: { kind: 'teeFront', angle: 90, tee: teesWith(profipress, '22').find((tee) => tee.label === '22 × Rp ½ × 22')!.key } })
    for (const text of ['>L</text>', '>x</text>', '>e2</text>', '>Rp ½</text>']) expect(empty).toContain(text)
    expect(empty).not.toContain('>a</text>')
    expect(empty).toContain('Bitte die gemessene Länge eintragen.')
  })

  it('warnt, wenn das Maß kleiner als die Abzüge ist', () => {
    expect(calculate({ measure: '40' })).toContain('Das Maß ist zu klein')
  })

  it('wird über System, Hersteller und Begriff gefunden', () => {
    for (const query of ['Z-Maß', 'Mapress', 'Profipress', 'Zuschnitt']) {
      expect(filterTools(toolEntries, query).map((candidate) => candidate.id)).toContain('tool.rohrzuschnitt')
    }
  })
})
