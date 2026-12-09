import { type ReactNode } from 'react'
import { useScopedState } from '../../lib/sessionState'
import { Link } from 'react-router'
import { RichText } from '../../components/RichText'
import { listCard } from '../../components/surfaces'
import { SelectionBar } from './ChoiceLookup'
import type { ToolEntry } from './schema'
import { toolEntries, toolPath } from './tools'
import {
  activeQuestions,
  collectRules,
  componentsFor,
  conditionLabel,
  inspectedComponents,
  LPG_RULE_LEVELS,
  occasionsFor,
  refText,
  visibleRules,
  type LpgAnswers,
  type LpgComponent,
  type LpgInspectionTool,
  type LpgRuleLevel,
  type LpgSelection,
  type LpgVisibleRule,
} from './lpgInspectionTool'

const LEVEL_STYLES: Record<LpgRuleLevel, string> = {
  forbidden: 'bg-warn text-warn-ink border-2 border-warn-ink',
  required: 'bg-accent text-accent-ink',
  exception: 'border-2 border-line bg-raised text-ink',
  note: 'border-2 border-line bg-surface text-ink',
}

const LEGACY_BADGE = 'Bestandsschutz'

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`rounded-md px-2 py-0.5 text-sm font-bold ${className}`}>{children}</span>
}

const LevelBadge = ({ level }: { level: LpgRuleLevel }) => <Badge className={LEVEL_STYLES[level]}>{LPG_RULE_LEVELS[level].label}</Badge>
const LegacyBadge = () => <Badge className="border-2 border-accent bg-surface text-ink">{LEGACY_BADGE}</Badge>

/** „Gilt bei …“, solange eine Frage zur Angabe offen ist */
function OpenCondition({ item }: { item: LpgVisibleRule }) {
  return <span className="mt-1 block text-sm font-semibold">Gilt bei: {conditionLabel(item.component, item.rule.when)}</span>
}

/** Vorgabe oder Bestandsschutz als Karte mit Etikett und Fundstelle */
function RuleItem({ tool, item, showComponent = false }: { tool: LpgInspectionTool; item: LpgVisibleRule; showComponent?: boolean }) {
  return (
    <li className="rounded-xl border-2 border-line bg-surface p-3">
      {item.rule.topic === 'legacy' ? <LegacyBadge /> : <LevelBadge level={item.rule.level} />}
      {item.open && <OpenCondition item={item} />}
      <div className="mt-1 text-base">
        <RichText text={item.rule.text} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {showComponent && `${item.component.label} · `}Quelle: {refText(tool, item.rule.ref)}
      </p>
    </li>
  )
}

/** Ein Bauteil, aufklappbar: Vorgaben und Bestandsschutz, passende Tools */
function ComponentCard({
  tool,
  component,
  selection,
  answers,
  open,
  entries,
}: {
  tool: LpgInspectionTool
  component: LpgComponent
  selection: LpgSelection
  answers: Readonly<Record<string, string>>
  open: boolean
  entries: readonly ToolEntry[]
}) {
  const rules = [...visibleRules(component, 'rule', selection, answers), ...visibleRules(component, 'legacy', selection, answers)]
  const tasks = visibleRules(component, 'task', selection, answers)
  const links = component.related.flatMap((id) => entries.find((entry) => entry.id === id) ?? [])
  return (
    <details open={open} className="rounded-2xl border-2 border-line bg-surface px-4">
      <summary className="min-h-14 cursor-pointer py-3">
        <span className="text-lg font-bold">{component.label}</span>
        {component.todo && (
          <span className="ml-2 rounded-md border-2 border-warn-ink bg-warn px-2 text-sm font-bold text-warn-ink">unvollständig</span>
        )}
        {component.note && <span className="block text-base text-muted">{component.note}</span>}
      </summary>
      <div className="pb-4">
        {component.todo && <p className="rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink">{component.todo}</p>}
        {rules.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {rules.map((item) => (
              <RuleItem key={item.id} tool={tool} item={item} />
            ))}
          </ul>
        ) : (
          !component.todo && <p className="text-base text-muted">Keine weiteren Vorgaben hinterlegt.</p>
        )}
        {tasks.length > 0 && <p className="mt-3 text-sm text-muted">Die Prüfschritte zu diesem Bauteil stehen im Prüfablauf oben.</p>}
        {links.length > 0 && (
          <>
            <h4 className="mt-4 font-bold">Mehr dazu</h4>
            <ul className="mt-1 space-y-1">
              {links.map((entry) => (
                <li key={entry.id}>
                  <Link to={toolPath(entry.id)} className="inline-flex min-h-12 items-center font-semibold underline">
                    {entry.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  )
}

/** Eine Frage: Offen und die Optionen als Knöpfe nebeneinander */
function QuestionButtons({
  component,
  question,
  answer,
  onAnswer,
}: {
  component: LpgComponent
  question: LpgComponent['questions'][number]
  answer: string | undefined
  onAnswer: (value: string | undefined) => void
}) {
  const choices = [{ key: undefined, label: 'Offen' }, ...question.options]
  return (
    <fieldset className="mt-4">
      <legend className="font-semibold">
        {question.text}
        <span className="block text-sm font-normal text-muted">{component.label}</span>
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {choices.map((choice) => {
          const active = choice.key === answer
          return (
            <button
              key={choice.key ?? ''}
              type="button"
              aria-pressed={active}
              onClick={() => onAnswer(choice.key)}
              className={`min-h-12 rounded-xl border-2 px-4 py-2 text-left font-semibold ${
                active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink'
              }`}
            >
              <span aria-hidden="true">{active ? '✓ ' : ''}</span>
              {choice.label}
            </button>
          )
        })}
      </div>
      {question.note && <p className="mt-1 text-sm text-muted">{question.note}</p>}
    </fieldset>
  )
}

/** Flüssiggasprüfung: Regelwerk, Anlass und Bauteile wählen; Prüfablauf, Bestandsschutz und Vorgaben je Bauteil */
export function LpgInspection({
  tool,
  entries = toolEntries,
  initialRegime,
  initialOccasion,
  initialComponents = [],
  initialAnswers = {},
}: {
  tool: LpgInspectionTool
  /** Für Tests überschreibbar */
  entries?: readonly ToolEntry[]
  /** Vorauswahlen (Tests) */
  initialRegime?: string
  initialOccasion?: string
  initialComponents?: string[]
  initialAnswers?: LpgAnswers
}) {
  const [regimeKey, setRegimeKey] = useScopedState('regime', initialRegime ?? tool.regimes[0]!.key)
  const regime = tool.regimes.find((candidate) => candidate.key === regimeKey) ?? tool.regimes[0]!
  const occasions = occasionsFor(tool, regime.key)
  const [occasionKey, setOccasionKey] = useScopedState('occasion', initialOccasion ?? occasions[0]!.key)
  // Kennt das neue Regelwerk den Anlass nicht, gilt der erste passende
  const occasion = occasions.find((candidate) => candidate.key === occasionKey) ?? occasions[0]!
  const [selected, setSelected] = useScopedState<string[]>('components', initialComponents)
  const [answers, setAnswers] = useScopedState<LpgAnswers>('answers', initialAnswers)
  const [checked, setChecked] = useScopedState<ReadonlySet<string>>('checked', new Set())

  const selection: LpgSelection = { regime: regime.key, occasion: occasion.key }
  const available = componentsFor(tool, regime.key)
  const components = inspectedComponents(tool, regime.key, selected)
  const tasks = collectRules(components, 'task', selection, answers)
  const legacy = collectRules(components, 'legacy', selection, answers)
  const done = tasks.filter((item) => checked.has(item.id)).length
  const questions = components.flatMap((component) => activeQuestions(component, selection).map((question) => ({ component, question })))
  const chosenCount = components.filter((component) => !component.always).length

  const toggle = (componentKey: string) =>
    setSelected((current) => (current.includes(componentKey) ? current.filter((value) => value !== componentKey) : [...current, componentKey]))
  const answer = (componentKey: string, questionKey: string, value: string | undefined) =>
    setAnswers((current) => {
      const next = { ...(current[componentKey] ?? {}) }
      if (value === undefined) delete next[questionKey]
      else next[questionKey] = value
      return { ...current, [componentKey]: next }
    })
  const check = (id: string, value: boolean) =>
    setChecked((current) => {
      const next = new Set(current)
      if (value) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <section>
      <SelectionBar
        bar={{
          key: 'regime',
          name: 'Regelwerk',
          options: tool.regimes.map((candidate) => ({ key: candidate.key, label: candidate.label, note: candidate.edition })),
        }}
        selected={regime.key}
        onSelect={(key) => {
          setRegimeKey(key)
          setChecked(new Set())
        }}
      />
      <p className="mt-2 text-base text-muted">{regime.note}</p>
      <ul className={`mt-3 ${listCard}`}>
        {regime.facts.map((fact) => (
          <li key={fact.label} className="px-4 py-3">
            <span className="block font-bold">{fact.label}</span>
            <span className="block text-base">{fact.text}</span>
            <span className="block text-sm text-muted">Quelle: {refText(tool, fact.ref)}</span>
          </li>
        ))}
      </ul>

      <SelectionBar
        bar={{ key: 'occasion', name: 'Prüfanlass', options: occasions.map(({ key, label }) => ({ key, label, note: '' })) }}
        selected={occasion.key}
        onSelect={(key) => {
          setOccasionKey(key)
          setChecked(new Set())
        }}
        wrap={occasions.length > 3}
      />

      <h2 className="mt-6 text-xl font-bold">Was ist eingebaut?</h2>
      {tool.groups.map((group) => {
        const choices = available.filter((component) => component.group === group.key && !component.always)
        if (choices.length === 0) return null
        return (
          <div key={group.key} className="mt-3">
            <h3 className="font-bold">{group.label}</h3>
            <div role="group" aria-label={group.label} className="mt-2 grid gap-2 sm:grid-cols-2">
              {choices.map((component) => {
                const active = selected.includes(component.key)
                return (
                  <button
                    key={component.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(component.key)}
                    className={`min-h-14 rounded-xl border-2 px-3 py-2 text-left ${
                      active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink'
                    }`}
                  >
                    <span className="block font-semibold">
                      {/* Häkchen, damit der Zustand nicht nur an der Farbe hängt */}
                      <span aria-hidden="true">{active ? '✓ ' : ''}</span>
                      {component.label}
                    </span>
                    {component.note && <span className={`block text-sm ${active ? '' : 'text-muted'}`}>{component.note}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {selected.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setSelected([])
            setAnswers({})
            setChecked(new Set())
          }}
          className="mt-3 min-h-12 rounded-xl border-2 border-line bg-surface px-4 font-semibold"
        >
          Auswahl löschen
        </button>
      )}

      <div aria-live="polite">
        {chosenCount === 0 && <p className="mt-6 text-base text-muted">Bauteile antippen – mehrere sind möglich. Die Prüfschritte für die gesamte Anlage stehen schon unten.</p>}

        {questions.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-bold">Angaben zur Anlage</h2>
            <p className="text-base text-muted">Solange eine Frage offen ist, stehen die betroffenen Angaben mit „Gilt bei …“ da.</p>
            {questions.map(({ component, question }) => (
              <QuestionButtons
                key={`${component.key}-${question.key}`}
                component={component}
                question={question}
                answer={answers[component.key]?.[question.key]}
                onAnswer={(value) => answer(component.key, question.key, value)}
              />
            ))}
          </section>
        )}

        {tasks.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-bold">Prüfablauf</h2>
            <p className="text-base">
              {done} von {tasks.length} erledigt
            </p>
            <ul className={`mt-2 ${listCard}`}>
              {tasks.map((item) => {
                const isDone = checked.has(item.id)
                return (
                  <li key={item.id}>
                    <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3">
                      <input type="checkbox" className="check mt-0.5" checked={isDone} onChange={(event) => check(item.id, event.target.checked)} />
                      <span>
                        <span className={`block text-base ${isDone ? 'done-text' : ''}`}>
                          <RichText text={item.rule.text} />
                        </span>
                        {item.open && <OpenCondition item={item} />}
                        <span className="block text-sm text-muted">
                          {item.component.label} · Quelle: {refText(tool, item.rule.ref)}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section className="mt-8">
          <h2 className="text-xl font-bold">Bestandsschutz</h2>
          <p className="text-base text-muted">{regime.legacyNote}</p>
          {legacy.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {legacy.map((item) => (
                <RuleItem key={item.id} tool={tool} item={item} showComponent />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-base">
              {chosenCount === 0
                ? 'Bauteile wählen, um abweichende Bestimmungen für Altanlagen zu sehen.'
                : 'Für die gewählten Bauteile ist hier keine abweichende Bestimmung für Altanlagen hinterlegt.'}
            </p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Vorgaben je Bauteil</h2>
          <div className="mt-2 space-y-3">
            {components.map((component) => (
              <ComponentCard
                key={component.key}
                tool={tool}
                component={component}
                selection={selection}
                answers={answers[component.key] ?? {}}
                open={false}
                entries={entries}
              />
            ))}
          </div>
        </section>
      </div>

      <div className="mt-8 text-base">
        <RichText text={tool.closingNote} />
      </div>
    </section>
  )
}
