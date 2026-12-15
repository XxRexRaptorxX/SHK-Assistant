import { useId } from 'react'
import { fieldBase } from '../../components/surfaces'
import { useScopedState } from '../../lib/sessionState'
import { formatNumber, parseDecimal } from '../../lib/number'
import { UnitSelect } from '../formulas/Calculator'
import { SelectionBar } from './ChoiceLookup'
import {
  compareLevel,
  referenceUnitOf,
  sortedReferences,
  type SoundCategory,
  type SoundLevelTool,
  type SoundReference,
} from './soundLevelTool'

const warning = 'mt-3 rounded-xl border-2 border-warn-ink bg-warn p-3 text-base font-semibold text-warn-ink'

type SoundMode = 'compare' | 'limits'

/** Ganz oben: nach Funktion umschalten */
const MODE_BAR = {
  key: 'mode',
  name: 'Was suchen Sie?',
  options: [
    { key: 'compare', label: 'Lautstärke vergleichen', note: 'Lärmskala, Faustregeln' },
    { key: 'limits', label: 'Höchstwerte', note: 'nach Anwendung' },
  ],
}

/**
 * Farbe je Pegel: von Grün (leise) über Gelb nach Rot (laut), gleichmäßig über die Skala bis zum lautesten
 * Vergleichswert. Nur Orientierung, keine Bewertung: Grenzen zwischen den Farben gibt es nicht.
 */
export function levelColor(level: number, max: number): string {
  const share = max > 0 ? Math.min(1, Math.max(0, level / max)) : 0
  return `hsl(${Math.round(120 * (1 - share))} 80% 45%)`
}

/** Pegel ohne überflüssige Nachkommastelle, z. B. „62“ oder „62,5“ */
const formatLevel = (value: number) => formatNumber(value, Number.isInteger(value) ? 0 : 1)

/** Abstand zweier Pegel als Text, z. B. „12 dB“ */
const formatDifference = (difference: number, unit: string) => `${formatLevel(Math.abs(difference))} ${unit}`

/** Abstand eines Vergleichswerts zur Eingabe als Satzteil, z. B. „2 dB lauter als“ */
function differenceText(level: number, reference: SoundReference, unit: string): string {
  const difference = level - reference.level
  if (difference === 0) return 'gleich laut wie'
  return `${formatDifference(difference, unit)} ${difference > 0 ? 'lauter' : 'leiser'} als`
}

/** Pegel und Messabstand eines Vergleichswerts, z. B. „60 dB, 1 m“ */
const referenceDetail = (tool: SoundLevelTool, reference: SoundReference) =>
  `${formatLevel(reference.level)} ${referenceUnitOf(tool, reference)}${reference.distance ? `, ${reference.distance}` : ''}`

/** Eingabe einordnen: ähnlichstes Geräusch, dazu die Nachbarn in der Skala, die nicht schon das ähnlichste sind */
function ComparisonCard({ tool, level }: { tool: SoundLevelTool; level: number }) {
  // Abstände in der Einheit der Eingabe, auch zu Vergleichswerten in dB(A)
  const unit = tool.input.unit
  const { nearest, quieter, louder } = compareLevel(tool, level)
  const colorMax = Math.max(...tool.references.map((reference) => reference.level))
  const color = levelColor(level, colorMax)
  const closest = nearest[0]
  // Lauter oben, leiser unten wie in der Skala
  const neighbours = [
    { reference: louder, arrow: '↑', none: 'Lauter als alle Vergleichswerte' },
    { reference: quieter, arrow: '↓', none: 'Leiser als alle Vergleichswerte' },
  ].filter(({ reference }) => !reference || !nearest.includes(reference))

  return (
    <article className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface" aria-label="Vergleich">
      <div className="h-1.5" style={{ backgroundColor: color }} aria-hidden="true" />
      <div className="p-4">
        <p className="flex items-baseline gap-1.5">
          <span className="text-4xl font-bold tabular-nums">{formatLevel(level)}</span>
          <span className="text-lg font-semibold text-muted">{tool.input.unit}</span>
        </p>
        {closest && (
          <>
            <p className="mt-2 text-sm text-muted">etwa so laut wie</p>
            <p className="text-xl font-semibold leading-snug">{nearest.map((reference) => reference.label).join(' oder ')}</p>
            <p className="text-sm text-muted">
              {nearest.map((reference) => referenceDetail(tool, reference)).join(' · ')}
              {nearest.length === 1 && level !== closest.level &&` · Ihr Wert ${differenceText(level, closest, unit).replace(/ als$/, '')}`}
            </p>
          </>
        )}
        {neighbours.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-line pt-3 text-base">
            {neighbours.map(({ reference, arrow, none }) => (
              <li key={arrow} className="flex gap-2">
                <span className="w-4 shrink-0 text-center text-muted" aria-hidden="true">
                  {arrow}
                </span>
                {reference ? (
                  <span>
                    <span className="text-muted">{differenceText(level, reference, unit)}</span>{' '}
                    <span className="font-semibold">{reference.label}</span>{' '}
                    <span className="text-sm text-muted">({referenceDetail(tool, reference)})</span>
                  </span>
                ) : (
                  <span className="text-muted">{none}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}

/** Lärmskala vom lautesten zum leisesten Geräusch, die Eingabe an ihrer Stelle hervorgehoben */
function NoiseScale({ tool, level }: { tool: SoundLevelTool; level: number | undefined }) {
  const references = sortedReferences(tool).reverse()
  // Farben am lautesten Vergleichswert ausrichten, damit sie sich mit der Eingabe nicht verschieben
  const colorMax = Math.max(...references.map((reference) => reference.level))
  const max = Math.max(colorMax, level ?? 0)
  const width = (value: number) => `${Math.max(2, (Math.max(0, value) / max) * 100)}%`
  const color = (value: number) => levelColor(value, colorMax)
  // Eingabe vor dem ersten Vergleichswert, der leiser ist (bei Gleichstand nach den gleich lauten)
  const insertAt = level === undefined ? -1 : references.findIndex((reference) => reference.level < level)
  const position = insertAt === -1 && level !== undefined ? references.length : insertAt

  const rows: ({ kind: 'reference'; reference: SoundReference } | { kind: 'input'; level: number })[] = references.map(
    (reference) => ({ kind: 'reference', reference }),
  )
  if (level !== undefined) rows.splice(position, 0, { kind: 'input', level })

  return (
    <section className="mt-8" aria-labelledby="noise-scale">
      <h3 id="noise-scale" className="text-xl font-bold">
        Lärmskala
      </h3>
      <div className="mt-1 flex items-center gap-2 text-sm text-muted" aria-hidden="true">
        <span>leise</span>
        <span
          className="h-2 flex-1 rounded-full"
          style={{ background: `linear-gradient(to right, ${color(0)}, ${color(colorMax / 2)}, ${color(colorMax)})` }}
        />
        <span>laut</span>
      </div>
      <ol className="mt-2 space-y-1">
        {rows.map((row) =>
          row.kind === 'input' ? (
            <li
              key="input"
              className="rounded-xl border-2 border-l-8 border-accent bg-accent/15 px-3 py-2"
              style={{ borderLeftColor: color(row.level) }}
              aria-current="true"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-bold">Ihr Wert</span>
                <span className="whitespace-nowrap text-lg font-bold tabular-nums">
                  {formatLevel(row.level)} {tool.input.unit}
                </span>
              </div>
              <div
                className="mt-1 h-3 rounded-full"
                style={{ width: width(row.level), backgroundColor: color(row.level) }}
                aria-hidden="true"
              />
            </li>
          ) : (
            <li
              key={row.reference.key}
              className="rounded-xl border-l-8 bg-surface px-3 py-2"
              style={{ borderLeftColor: color(row.reference.level) }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base">
                  <span className="font-semibold">{row.reference.label}</span>
                  {row.reference.distance && <span className="text-sm text-muted"> ({row.reference.distance})</span>}
                </span>
                <span className="whitespace-nowrap text-base font-semibold tabular-nums">
                  {formatLevel(row.reference.level)} {referenceUnitOf(tool, row.reference)}
                </span>
              </div>
              {row.reference.range && (
                <p className="text-sm text-muted">
                  Mittelwert aus Bereich {formatLevel(row.reference.range.min)}–{formatLevel(row.reference.range.max)}{' '}
                  {referenceUnitOf(tool, row.reference)}
                </p>
              )}
              <div
                className="mt-1 h-2 rounded-full"
                style={{ width: width(row.reference.level), backgroundColor: color(row.reference.level) }}
                aria-hidden="true"
              />
            </li>
          ),
        )}
      </ol>
    </section>
  )
}

function CategoryCard({ category }: { category: SoundCategory }) {
  if (category.todo) return <p className={warning}>{category.todo}</p>
  return (
    <article className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3" aria-label={category.title}>
      {category.quantity && <p className="text-sm text-muted">{category.quantity}</p>}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse text-left text-base">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th scope="col" className="py-2 pr-3 font-normal">
                <span className="sr-only">Anwendung</span>
              </th>
              {category.columns.map((column, index) => (
                <th key={index} scope="col" className="py-2 pl-3 text-right align-bottom font-normal">
                  <span className="block font-semibold text-ink">{column.label}</span>
                  {column.note && <span className="block whitespace-nowrap">{column.note}</span>}
                  <span className="block text-xs">{column.unit}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {category.rows.map((row) => (
              <tr key={row.label} className="border-b border-line/50 align-top last:border-b-0">
                <th scope="row" className="py-2.5 pr-3 font-normal">
                  {row.label}
                  {row.note && <span className="block text-sm text-muted">{row.note}</span>}
                </th>
                {row.values.map((value, index) => (
                  <td key={index} className="whitespace-nowrap py-2.5 pl-3 text-right text-lg font-semibold tabular-nums">
                    {value === null ? <span className="text-sm font-normal text-muted">kein Wert</span> : formatLevel(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(category.notes.length > 0 || category.source) && (
        // Hinweise und Quelle eingeklappt unter der Tabelle
        <details className="mt-2 border-t border-line">
          <summary className="min-h-12 cursor-pointer py-3 font-semibold text-accent">
            {category.notes.length > 0 ? `Hinweise (${category.notes.length})` : 'Quelle'}
          </summary>
          {category.notes.length > 0 && (
            <ul className="list-disc space-y-2 pb-2 pl-5">
              {category.notes.map((note) => (
                <li key={note.text} className="text-base">
                  {note.text} <span className="text-sm text-muted">({note.source})</span>
                </li>
              ))}
            </ul>
          )}
          {category.source && <p className="pb-2 text-xs text-muted">Quelle: {category.source}</p>}
        </details>
      )}
    </article>
  )
}

/** Höchstwerte je Anwendung: im Dropdown wählen, angezeigt wird immer eine Anwendung */
function LimitFinder({ tool, initialCategory = '' }: { tool: SoundLevelTool; initialCategory?: string }) {
  const id = useId()
  const [selected, setSelected] = useScopedState('limitCategory', initialCategory)
  const current = tool.categories.find((category) => category.key === selected) ?? tool.categories[0]!

  return (
    <section className="mt-6">
      <label htmlFor={`${id}-select`} className="block font-semibold">
        Anwendung
      </label>
      <select
        id={`${id}-select`}
        value={current.key}
        onChange={(event) => setSelected(event.target.value)}
        className={`${fieldBase} mt-1 w-full`}
      >
        {tool.categories.map((category) => (
          <option key={category.key} value={category.key}>
            {category.title}
          </option>
        ))}
      </select>
      <p className="mt-1 text-sm text-muted">
        {current.regulation}
        {current.edition && <span className="block">{current.edition}</span>}
      </p>
      <CategoryCard category={current} />
    </section>
  )
}

/** Schallpegel eingeben und mit Alltagsgeräuschen vergleichen: Vergleich, Lärmskala, Faustregeln */
function CompareView({ tool, initialLevel }: { tool: SoundLevelTool; initialLevel: string }) {
  const id = useId()
  const [input, setInput] = useScopedState('level', initialLevel)
  const parsed = input.trim() === '' ? undefined : parseDecimal(input)
  const error = input.trim() !== '' && parsed === undefined

  return (
    <>
      <div className="mt-6">
        <label htmlFor={id} className="font-semibold">
          {tool.input.label}
          <span className="sr-only"> in {tool.input.unit}</span>
        </label>
        {tool.input.text && <p className="text-sm text-muted">{tool.input.text}</p>}
        <div className="mt-1 flex items-center gap-2">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={input}
            aria-invalid={error}
            onChange={(event) => setInput(event.target.value)}
            className={`${fieldBase} w-28 ${error ? 'border-warn-ink outline-2 outline-warn' : ''}`}
          />
          <UnitSelect
            id={`${id}-unit`}
            label={`Einheit für ${tool.input.label}`}
            units={[]}
            value=""
            fixedLabel={tool.input.unit}
            onChange={() => {}}
          />
        </div>
        {error && <p className={warning}>Bitte eine Zahl eingeben.</p>}
      </div>

      {parsed !== undefined && <ComparisonCard tool={tool} level={parsed} />}

      <NoiseScale tool={tool} level={parsed} />

      {tool.hints.length > 0 && (
        <section className="mt-8" aria-labelledby={`${id}-hints`}>
          <h3 id={`${id}-hints`} className="text-xl font-bold">
            Faustregeln
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {tool.hints.map((hint) => (
              <li key={hint.text} className="text-base">
                {hint.text} <span className="text-sm text-muted">({hint.source})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

    </>
  )
}

/** Ganz oben nach Funktion umschalten: Lautstärke vergleichen oder Höchstwerte je Anwendung nachschlagen */
export function SoundLevelLookup({
  tool,
  initialLevel = '',
  initialMode = 'compare',
  initialCategory,
}: {
  tool: SoundLevelTool
  initialLevel?: string
  initialMode?: SoundMode
  /** key der Anwendung unter Höchstwerte; sonst die erste */
  initialCategory?: string
}) {
  const [mode, setMode] = useScopedState<SoundMode>('mode', initialMode)

  return (
    <>
      <SelectionBar bar={MODE_BAR} selected={mode} onSelect={(key) => setMode(key as SoundMode)} />
      {mode === 'limits' ? <LimitFinder tool={tool} initialCategory={initialCategory} /> : <CompareView tool={tool} initialLevel={initialLevel} />}
      <p role="note" className={warning}>
        {tool.closingNote}
      </p>
    </>
  )
}
