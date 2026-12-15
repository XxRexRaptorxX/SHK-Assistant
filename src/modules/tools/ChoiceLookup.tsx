import { Fragment, useId } from 'react'
import { OptionalTag } from '../../components/OptionalTag'
import { useScopedState } from '../../lib/sessionState'
import { ClearInputsButton } from '../../components/ClearInputsButton'
import { fieldBase } from '../../components/surfaces'
import { parseDecimal } from '../../lib/number'
import { shiftFloorHeight } from './floorOffset'
import { FigureView } from '../figures/FigureView'
import {
  activeBarSelection,
  defaultBarSelection,
  sectionVisible,
  visibleBars,
  type ChoiceSection,
  type ChoiceTool,
} from './schema'
import { withUnit } from './TableLookup'

type ChoiceColumn = ChoiceSection['columns'][number]
type ChoiceOption = ChoiceSection['options'][number]
type ChoiceBar = ChoiceTool['bars'][number]

/** Ausgefüllter Fußbodenaufbau mit den Spaltenköpfen, z. B. 15 cm, „OKFF“ und „OKRFB“ */
interface FloorView {
  buildUp: number
  baseLabel: string
  raisedLabel: string
}

/** Größter sinnvoller Fußbodenaufbau; größere Werte sind vermutlich Tippfehler */
const MAX_BUILD_UP = 100

const card = 'mt-4 rounded-2xl border-2 border-accent bg-surface p-4'

/**
 * Auswahl-Tool: optional oben Leisten (z. B. Ausführung, dann Sanitärgegenstände/Zubehör), darunter
 * je sichtbarem Abschnitt eine Option wählen (Skala oder Dropdown), dazu deren Werte
 */
export function ChoiceLookup({
  tool,
  initialSelection = {},
  initialBars,
  initialBuildUp = '',
}: {
  tool: ChoiceTool
  /** Vorauswahl je Abschnitt, Index wie in tool.sections */
  initialSelection?: Record<number, string>
  /** Stellung der Leisten: Leisten-key → Options-key */
  initialBars?: Record<string, string>
  /** Vorbelegung des Fußbodenaufbaus (Tests) */
  initialBuildUp?: string
}) {
  const [bars, setBars] = useScopedState('bars', () => ({ ...defaultBarSelection(tool), ...initialBars }))
  const [buildUpText, setBuildUpText] = useScopedState('buildUp', initialBuildUp)
  const buildUpId = useId()
  const buildUp = parseDecimal(buildUpText)
  const buildUpInvalid = buildUpText.trim() !== '' && (buildUp === undefined || buildUp < 0 || buildUp > MAX_BUILD_UP)
  const floor: FloorView | undefined =
    tool.floorBuildUp && buildUp !== undefined && buildUp > 0 && !buildUpInvalid
      ? { buildUp, baseLabel: tool.floorBuildUp.baseLabel, raisedLabel: tool.floorBuildUp.raisedLabel }
      : undefined
  // Auswahl je Eingabe (z. B. „Sanitärgegenstand“), damit „WC“ beim Wechsel der Ausführung stehen bleibt
  const [labels, setLabels] = useScopedState<Record<string, string>>('labels', () =>
    Object.fromEntries(
      Object.entries(initialSelection).map(([index, label]) => [tool.sections[Number(index)]!.inputName, label]),
    ),
  )
  // Steht je Leistenstellung nur ein Abschnitt da, sagt die Leiste schon, worum es geht; bei mehreren braucht jeder seinen Titel
  // Ausgeblendete Leisten (when) zählen nicht, auch wenn dort noch eine alte Wahl steht
  const activeBars = activeBarSelection(tool, bars)
  const visibleSectionCount = tool.sections.filter((section) => sectionVisible(section, activeBars)).length
  return (
    <>
      {tool.floorBuildUp && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={buildUpId} className="flex flex-1 items-baseline font-semibold">
              {tool.floorBuildUp.name}
              <OptionalTag />
            </label>
            <ClearInputsButton onClear={() => setBuildUpText('')} disabled={buildUpText === ''} />
          </div>
          <div className="mt-1 flex items-center gap-2">
            <input
              id={buildUpId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={buildUpText}
              aria-invalid={buildUpInvalid}
              aria-describedby={buildUpInvalid || tool.floorBuildUp.hint ? `${buildUpId}-hint` : undefined}
              onChange={(event) => setBuildUpText(event.target.value)}
              className={`${fieldBase} w-full max-w-40 ${buildUpInvalid ? 'border-warn-ink outline-2 outline-warn' : ''}`}
            />
            <span className="text-lg">{tool.floorBuildUp.unit}</span>
          </div>
          {(buildUpInvalid || tool.floorBuildUp.hint) && (
            <p id={`${buildUpId}-hint`} className="mt-1 text-base text-muted">
              {buildUpInvalid ? `Bitte eine Zahl von 0 bis ${MAX_BUILD_UP} eingeben.` : tool.floorBuildUp.hint}
            </p>
          )}
        </div>
      )}
      {visibleBars(tool, activeBars).map((bar) => (
        <SelectionBar
          key={bar.key}
          bar={bar}
          selected={bars[bar.key]}
          onSelect={(option) => setBars({ ...bars, [bar.key]: option })}
          // Ab fünf Optionen wird es auf dem Handy zu eng: höchstens drei nebeneinander
          wrap={bar.options.length > 4}
        />
      ))}
      {tool.sections.map(
        (section) =>
          sectionVisible(section, activeBars) && (
            <ChoiceSectionView
              key={section.title}
              section={section}
              hideTitle={tool.bars.length > 0 && visibleSectionCount === 1}
              floor={floor}
              floorBaseLabel={tool.floorBuildUp?.baseLabel}
              selected={labels[section.inputName] ?? ''}
              onSelect={(label) => setLabels({ ...labels, [section.inputName]: label })}
            />
          ),
      )}
    </>
  )
}

/** Leiste über den Abschnitten; jede Schaltfläche mit Namen und optional kleiner zweiter Zeile */
export function SelectionBar({
  bar,
  selected,
  onSelect,
  wrap = false,
  hideName = false,
}: {
  /** Auch von anderen Tools genutzt: when (Sichtbarkeit) entscheidet der Aufrufer */
  bar: Omit<ChoiceBar, 'when' | 'options'> & {
    /** badge: kleine Marke unter der Beschriftung, z. B. „Empfohlen“ */
    options: (ChoiceBar['options'][number] & { badge?: string })[]
  }
  selected: string | undefined
  onSelect: (key: string) => void
  /** Bei vielen Optionen: höchstens drei nebeneinander, der Rest in der nächsten Zeile */
  wrap?: boolean
  /** Überschrift weglassen, wenn die Schaltflächen für sich sprechen; der Name bleibt für Screenreader */
  hideName?: boolean
}) {
  return (
    <div className="mt-6">
      {!hideName && <p className="font-semibold">{bar.name}</p>}
      <div
        role="group"
        aria-label={bar.name}
        className={`mt-1 flex rounded-xl border-2 border-line bg-surface p-1 ${wrap ? 'flex-wrap' : ''}`}
      >
        {bar.options.map((option) => {
          const active = option.key === selected
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.key)}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-1 text-center leading-tight ${
                wrap ? 'basis-[30%]' : ''
              } ${active ? 'bg-accent text-accent-ink' : ''}`}
            >
              <span className="text-sm font-bold min-[400px]:text-base">{option.label}</span>
              {option.note && <span className={`text-xs ${active ? '' : 'text-muted'}`}>{option.note}</span>}
              {option.badge && (
                <span className="mt-0.5 rounded-full border border-current px-2 text-xs font-bold">{option.badge}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Spalten in Gruppen; Spalten ohne Gruppe stehen in einer Gruppe ohne Überschrift */
function groupColumns(columns: ChoiceColumn[]): { group: string; columns: ChoiceColumn[] }[] {
  const groups: { group: string; columns: ChoiceColumn[] }[] = []
  for (const column of columns) {
    const group = column.group ?? ''
    const last = groups.at(-1)
    if (last && last.group === group) last.columns.push(column)
    else groups.push({ group, columns: [column] })
  }
  return groups
}

/** Werte eines Blocks; eine Spalte mit subheading beginnt einen Unterabschnitt mit eigener Zwischenüberschrift */
function BlockValues({ columns, option, stacked }: { columns: ChoiceColumn[]; option: ChoiceOption; stacked?: boolean }) {
  const parts: { heading?: string; columns: ChoiceColumn[] }[] = []
  for (const column of columns) {
    if (column.subheading || parts.length === 0) parts.push({ heading: column.subheading, columns: [column] })
    else parts.at(-1)!.columns.push(column)
  }
  return parts.map((part, index) => (
    <Fragment key={index}>
      {part.heading && <h4 className="mt-4 text-lg font-bold text-accent">{part.heading}</h4>}
      <ValueList columns={part.columns} option={option} stacked={stacked} />
    </Fragment>
  ))
}

/**
 * Höhen eines Blocks nebeneinander über Fertig- und Rohfußboden, z. B. „Montagehöhen | OKFF | OKRFB“.
 * Werte mit anderem Bezug (z. B. „28 cm über Sitzhöhe“) stehen über beide Spalten.
 */
function FloorHeightTable({
  group,
  columns,
  option,
  floor,
}: {
  group: string
  columns: ChoiceColumn[]
  option: ChoiceOption
  floor: FloorView
}) {
  const size = (column: ChoiceColumn) => (column.unit ? 'text-xl font-bold' : 'text-lg font-semibold')
  // Bereiche wie „100–105“ nicht am Strich umbrechen (Wortverbinder); vor der Einheit darf umbrochen werden
  const keepRange = (text: string) => text.replace(/–/g, '–\u2060')
  return (
    // Spalten rücken bei mehr Platz weiter auseinander
    <div className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 gap-y-1 min-[400px]:gap-x-8 sm:gap-x-12">
      <h3 className="text-lg font-bold text-accent">{group}</h3>
      <span aria-hidden="true" className="text-right text-base font-semibold text-muted">
        {floor.baseLabel}
      </span>
      <span aria-hidden="true" className="text-right text-base font-semibold text-muted">
        {floor.raisedLabel}
      </span>
      {columns.map((column) => {
        const value = option.values[column.key]!
        return (
          <Fragment key={column.key}>
            <span className="mt-1 text-base text-muted">{column.name}</span>
            {column.floorHeight ? (
              <>
                <span className={`text-right ${size(column)}`}>
                  <span className="sr-only">{floor.baseLabel}: </span>
                  {keepRange(withUnit(value, column.unit))}
                </span>
                <span className={`text-right ${size(column)}`}>
                  <span className="sr-only">{floor.raisedLabel}: </span>
                  {keepRange(withUnit(shiftFloorHeight(value, floor.buildUp), column.unit))}
                </span>
              </>
            ) : (
              <span className={`col-span-2 text-right ${size(column)}`}>{withUnit(value, column.unit)}</span>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}

/** stacked: Bezeichnung immer über dem Wert, sonst daneben und erst bei Platzmangel darunter */
function ValueList({ columns, option, stacked }: { columns: ChoiceColumn[]; option: ChoiceOption; stacked?: boolean }) {
  return (
    <dl className={`mt-2 ${stacked ? 'space-y-3' : 'space-y-1'}`}>
      {columns.map((column) => (
        <div
          key={column.key}
          className={stacked ? 'flex flex-col' : `flex flex-wrap items-baseline gap-x-3 ${column.hideName || column.valueFirst ? '' : 'justify-between'}`}
        >
          <dt className={column.hideName ? 'sr-only' : 'text-base text-muted'}>{column.name}</dt>
          {/* Bei valueFirst steht der Wert per CSS vorn; im HTML bleibt dt vor dd */}
          <dd className={`${column.unit ? 'text-2xl font-bold' : 'text-lg font-semibold'} ${column.valueFirst ? 'order-first' : ''}`}>
            {column.label && `${column.label} = `}
            {withUnit(option.values[column.key]!, column.unit)}
          </dd>
          {option.valueFigures[column.key] && (
            <div className="w-full basis-full">
              <FigureView id={option.valueFigures[column.key]} />
            </div>
          )}
        </div>
      ))}
    </dl>
  )
}

function ChoiceSectionView({
  section,
  hideTitle,
  floor,
  floorBaseLabel,
  selected,
  onSelect,
}: {
  section: ChoiceSection
  /** Bei Leisten mit nur einem Abschnitt je Stellung sagt die Stellung schon, welcher es ist: Titel nur für Screenreader */
  hideTitle: boolean
  /** Fußbodenaufbau ausgefüllt: Höhen über Fertig- und Rohfußboden nebeneinander */
  floor: FloorView | undefined
  /** Ohne Fußbodenaufbau steht dieser Bezug (z. B. „OKFFB“) rechts über den Höhen */
  floorBaseLabel: string | undefined
  selected: string
  onSelect: (label: string) => void
}) {
  const idPrefix = useId()
  // Nur eine Option (z. B. „Alle Anlagen“): ohne Auswahlliste gleich anzeigen
  const single = section.display !== 'scale' && section.options.length === 1
  const option = single ? section.options[0] : section.options.find((candidate) => candidate.label === selected)
  const grouped = section.columns.some((column) => column.group !== undefined)

  return (
    <section className="mt-6" aria-labelledby={`${idPrefix}-heading`}>
      <h2 id={`${idPrefix}-heading`} className={hideTitle ? 'sr-only' : 'text-xl font-bold'}>
        {section.title}
      </h2>
      {section.display === 'scale' ? (
        <ScaleBar section={section} selected={selected} onSelect={onSelect} />
      ) : single ? null : (
        <>
          <label htmlFor={`${idPrefix}-select`} className="sr-only">
            {section.inputName}
          </label>
          <select
            id={`${idPrefix}-select`}
            value={option ? selected : ''}
            onChange={(event) => onSelect(event.target.value)}
            className={`${fieldBase} mt-3 w-full`}
          >
            <option value="" disabled>
              {section.inputName} wählen …
            </option>
            {section.options.map((candidate) => (
              <option key={candidate.label} value={candidate.label}>
                {candidate.label}
              </option>
            ))}
          </select>
        </>
      )}

      <div aria-live="polite">
        {!option ? (
          <div className={card}>
            <p className="text-base text-muted">
              {section.inputName} {section.display === 'scale' ? 'in der Leiste antippen' : 'wählen'}.
            </p>
          </div>
        ) : grouped ? (
          // Je Gruppe ein eigener Block, z. B. Montagehöhen, Bewegungsflächen, Abstandsmaße
          <>
            {option.note && <p className="mt-3 text-base text-muted">{option.note}</p>}
            <FigureView id={option.figure} />
            {groupColumns(section.columns.filter((column) => column.key in option.values)).map(({ group, columns }) => {
              const heights = columns.some((column) => column.floorHeight)
              if (floor && group && heights) {
                return (
                  <div key={group} className={card}>
                    <FloorHeightTable group={group} columns={columns} option={option} floor={floor} />
                  </div>
                )
              }
              // Legende rechts neben der Überschrift; bei Höhen ohne Fußbodenaufbau deren Bezug (z. B. „OKFFB“)
              const note = section.groupNotes[group] ?? (heights ? floorBaseLabel : undefined)
              return (
                <div key={group} className={card}>
                  {group && (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="text-lg font-bold text-accent">{group}</h3>
                      {note && <span className="text-base text-muted">{note}</span>}
                    </div>
                  )}
                  <BlockValues columns={columns} option={option} stacked={section.stacked} />
                </div>
              )
            })}
          </>
        ) : (
          <div className={card}>
            {/* Bei der Skala als Überschrift der Zusatz (z. B. „Frostschutz“), sonst die Stufe selbst; nicht doppelt zum sichtbaren Titel */}
            {!(single && !hideTitle && option.label === section.title) && (
              <p className="font-semibold">{section.display === 'scale' ? option.note || option.label : option.label}</p>
            )}
            {section.display !== 'scale' && option.note && <p className="text-base text-muted">{option.note}</p>}
            <FigureView id={option.figure} />
            <ValueList
              columns={section.columns.filter((column) => column.key in option.values)}
              option={option}
              stacked={section.stacked}
            />
          </div>
        )}
      </div>
    </section>
  )
}

/** Skala wie auf dem Thermostatkopf: Stufen nebeneinander auf einem Verlauf von kalt nach warm */
function ScaleBar({
  section,
  selected,
  onSelect,
}: {
  section: ChoiceSection
  selected: string
  onSelect: (label: string) => void
}) {
  // Erste Spalte als Kurzinfo unter jeder Stufe, z. B. die Temperatur
  const preview = section.columns[0]!
  return (
    <div className="mt-3">
      <div
        role="group"
        aria-label={section.inputName}
        className="flex rounded-xl border-2 border-line bg-linear-to-r from-[var(--scale-cold)] to-[var(--scale-hot)] p-1 text-white"
      >
        {section.options.map((candidate) => {
          const active = candidate.label === selected
          return (
            <button
              key={candidate.label}
              type="button"
              aria-pressed={active}
              aria-label={[candidate.label, candidate.note].filter(Boolean).join(', ')}
              onClick={() => onSelect(candidate.label)}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center rounded-lg leading-tight ${
                active ? 'bg-surface text-ink shadow-md' : ''
              }`}
            >
              <span className="text-base font-bold whitespace-nowrap">{candidate.label}</span>
              <span className={`text-xs tabular-nums ${active ? 'text-muted' : 'text-white/90'}`}>
                {(candidate.values[preview.key] ?? '').replace(/^ca\.\s*/, '')}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
