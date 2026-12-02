import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LpgInspection } from './LpgInspection'
import {
  activeQuestions,
  checkLpgInspectionTool,
  collectRules,
  componentsFor,
  conditionLabel,
  inspectedComponents,
  lpgInspectionToolSchema,
  occasionsFor,
  visibleRules,
  type LpgAnswers,
  type LpgInspectionTool,
} from './lpgInspectionTool'
import { isLpgInspectionTool } from './schema'
import { filterTools, toolEntries, toolSearchDocuments } from './tools'

const entry = toolEntries.find((candidate) => candidate.id === 'tool.fluessiggaspruefung')
if (!entry || !isLpgInspectionTool(entry)) throw new Error('Flüssiggasprüfung erwartet')
const tool: LpgInspectionTool = entry
const component = (key: string) => tool.components.find((candidate) => candidate.key === key)!
const g607Recurring = { regime: 'g607', occasion: 'recurring' }
const dguvRecurring = { regime: 'dguv', occasion: 'recurring' }

const render = (props: { regime?: string; occasion?: string; components?: string[]; answers?: LpgAnswers } = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LpgInspection
        tool={tool}
        initialRegime={props.regime}
        initialOccasion={props.occasion}
        initialComponents={props.components}
        initialAnswers={props.answers}
      />
    </MemoryRouter>,
  )

describe('Flüssiggasprüfung', () => {
  it('ist fehlerfrei, öffentlich und noch ungeprüft', () => {
    expect(checkLpgInspectionTool(tool)).toEqual([])
    expect(tool.status).toBe('draft')
    expect(tool.visibility).toBe('public')
  })

  it('kennt den Anlass „außergewöhnliches Ereignis“ nur bei DGUV', () => {
    expect(occasionsFor(tool, 'g607').map((occasion) => occasion.key)).toEqual(['first', 'recurring', 'change'])
    expect(occasionsFor(tool, 'dguv').map((occasion) => occasion.key)).toContain('event')
  })

  it('nimmt die gesamte Anlage immer mit und bietet die Tankflasche nur bei G 607 an', () => {
    expect(inspectedComponents(tool, 'g607', []).map((candidate) => candidate.key)).toEqual(['system'])
    expect(componentsFor(tool, 'g607').some((candidate) => candidate.key === 'tankCylinder')).toBe(true)
    expect(componentsFor(tool, 'dguv').some((candidate) => candidate.key === 'tankCylinder')).toBe(false)
  })

  it('sammelt Prüfschritte je Regelwerk mit stabilen ids', () => {
    const components = inspectedComponents(tool, 'g607', ['regulator', 'hoses'])
    const tasks = collectRules(components, 'task', g607Recurring)
    expect(tasks.some((item) => item.rule.text.includes('150 mbar: 5 Minuten Wartezeit'))).toBe(true)
    expect(tasks.every((item) => item.rule.regimes.length === 0 || item.rule.regimes.includes('g607'))).toBe(true)
    expect(new Set(tasks.map((item) => item.id)).size).toBe(tasks.length)
    const dguvTasks = collectRules(inspectedComponents(tool, 'dguv', ['hoses']), 'task', dguvRecurring)
    expect(dguvTasks.some((item) => item.rule.text.includes('1,1-fachen Betriebsdruck'))).toBe(true)
  })

  it('zeigt Erstprüfungs-Schritte nur bei der Erstprüfung', () => {
    const first = (occasion: string) =>
      visibleRules(component('system'), 'task', { regime: 'g607', occasion }).some((item) => item.rule.text.startsWith('Eigentümer in die Anlage einweisen'))
    expect(first('first')).toBe(true)
    expect(first('recurring')).toBe(false)
  })

  it('blendet den Bestandsschutz des Druckreglers nach dem Betriebsdruck ein', () => {
    const legacy = (answers: Record<string, string>) =>
      visibleRules(component('regulator'), 'legacy', g607Recurring, answers).map(({ rule, open }) => ({ text: rule.text, open }))
    expect(legacy({}).every((item) => item.open)).toBe(true)
    expect(legacy({ pressure: 'p50' })).toEqual([{ text: expect.stringContaining('50 mbar'), open: false }])
    expect(legacy({ pressure: 'p30' })).toEqual([{ text: expect.stringContaining('beim Austausch'), open: false }])
    expect(conditionLabel(component('regulator'), [{ question: 'pressure', is: ['p50'] }])).toBe('Betriebsdruck: 50 mbar')
  })

  it('stellt nur Fragen, die im gewählten Regelwerk etwas ändern', () => {
    expect(activeQuestions(component('system'), g607Recurring)).toEqual([])
    expect(activeQuestions(component('system'), dguvRecurring).map((question) => question.key)).toEqual(['whileDriving'])
    expect(activeQuestions(component('regulator'), dguvRecurring)).toEqual([])
  })

  it('zeigt Prüfablauf, Bestandsschutz und Fragen auf der Seite', () => {
    const html = render({ components: ['regulator', 'cylinderBox'], answers: { regulator: { pressure: 'p50' } } })
    expect(html).toContain('Prüfablauf')
    expect(html).toContain('Bestandsschutz')
    expect(html).toContain('DIN EN 12864 (3B/P)')
    expect(html).toContain('keine Nachrüstpflicht')
    expect(html).toContain('Fassung Auszug im DVFG-Muster 2021')
    expect(html).toContain('Mit welchem Betriebsdruck arbeitet die Anlage?')
  })

  it('nennt bei DGUV die Prüfaufzeichnung nach 310-003 und keine G-607-Schritte', () => {
    const html = render({ regime: 'dguv', occasion: 'event', components: ['hoses'] })
    expect(html).toContain('Prüfbefund (Blatt II)')
    expect(html).toContain('durch eine neue ersetzen')
    expect(html).not.toContain('Prüfplakette vergeben')
  })

  it('markiert die Tankflasche als unvollständig und erlaubt dann kein verified', () => {
    expect(component('tankCylinder').todo).toMatch(/^TODO: Inhalt fehlt/)
    expect(render({ components: ['tankCylinder'] })).toContain('unvollständig')
    const verified = lpgInspectionToolSchema.parse({ ...tool, status: 'verified', verifiedBy: 'XX', verifiedAt: '2026-12-02' })
    expect(checkLpgInspectionTool(verified)).toContain('components (tankCylinder): todo bei verified nicht erlaubt')
  })

  it('meldet Angaben für Regelwerke, in denen das Bauteil fehlt, und ungenutzte Fragen', () => {
    const broken = lpgInspectionToolSchema.parse({
      ...tool,
      components: tool.components.map((candidate) =>
        candidate.key === 'changeover'
          ? { ...candidate, rules: [...candidate.rules, { ...candidate.rules[0]!, regimes: ['dguv'] }], questions: [{ key: 'unused', text: 'Frage?', label: 'Frage' }] }
          : candidate,
      ),
    })
    const issues = checkLpgInspectionTool(broken)
    expect(issues).toContain('components (changeover), rules[2]: Bauteil gibt es im Regelwerk "dguv" nicht')
    expect(issues).toContain('components (changeover): Frage "unused" wird nirgends verwendet')
  })

  it('ist über Suche und Tool-Filter zu finden', () => {
    expect(filterTools(toolEntries, 'Wohnmobil').map((candidate) => candidate.id)).toContain(tool.id)
    expect(filterTools(toolEntries, 'Imbisswagen').map((candidate) => candidate.id)).toContain(tool.id)
    const document = toolSearchDocuments().find((candidate) => candidate.id === tool.id)!
    expect(document.keywords).toContain('Druckregler')
  })
})
