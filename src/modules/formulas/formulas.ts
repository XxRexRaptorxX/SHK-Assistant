import { content } from '../../content'
import { normalizeForSearch } from '../../lib/text'
import { FORMULA_ID_PREFIX } from './constants'
import { rearrangementGroups, withRearrangements } from './rearrangements'
import type { FormulaEntry } from './schema'

/** Alle Formeln der aktuellen Edition samt umgestellter Seiten, alphabetisch */
export const formulaEntries: FormulaEntry[] = sortFormulas(withRearrangements(content.formulas))

/** ids der umgestellten Seiten (stehen nur in Suchergebnissen, nicht in der Liste) */
export const rearrangedIds: ReadonlySet<string> = new Set(
  formulaEntries.filter((entry) => !content.formulas.some((base) => base.id === entry.id)).map((entry) => entry.id),
)

/** Zusammengehörige Umstellungen je Formel-id */
export const formulaRearrangementGroups = rearrangementGroups(formulaEntries)

export function sortFormulas(entries: readonly FormulaEntry[]): FormulaEntry[] {
  return [...entries].sort((a, b) => a.title.localeCompare(b.title, 'de'))
}

export function formulaSlug(id: string): string {
  return id.slice(FORMULA_ID_PREFIX.length + 1)
}

export function formulaPath(id: string): string {
  return `/formeln/${formulaSlug(id)}`
}

export function findFormula(entries: readonly FormulaEntry[], slug: string | undefined) {
  if (!slug) return undefined
  const id = `${FORMULA_ID_PREFIX}.${slug}`
  return entries.find((entry) => entry.id === id)
}

/** Filtert nach Titel, Beschreibung, Kategorie und Variablennamen. */
export function filterFormulas(entries: readonly FormulaEntry[], query: string): FormulaEntry[] {
  const needle = normalizeForSearch(query)
  if (needle === '') return [...entries]
  return entries.filter((entry) =>
    [entry.title, entry.description, entry.category, ...entry.variables.map((v) => v.name)].some((text) =>
      normalizeForSearch(text).includes(needle),
    ),
  )
}

/** Sammelgruppe für Formeln ohne Unterkategorie in einer unterteilten Kategorie */
export const OTHER_SUBCATEGORY = 'Weitere'

/**
 * Teilt die Formeln einer Kategorie in Unterkategorien, alphabetisch, „Weitere“ zuletzt.
 * Hat keine Formel eine Unterkategorie, kommt eine einzige Gruppe ohne Namen zurück.
 */
export function groupFormulasBySubcategory<T extends { subcategory?: string }>(
  entries: readonly T[],
): { subcategory: string | undefined; entries: T[] }[] {
  if (entries.every((entry) => entry.subcategory === undefined)) return [{ subcategory: undefined, entries: [...entries] }]
  const groups = new Map<string, T[]>()
  for (const entry of entries) {
    const subcategory = entry.subcategory ?? OTHER_SUBCATEGORY
    groups.set(subcategory, [...(groups.get(subcategory) ?? []), entry])
  }
  return [...groups.entries()]
    .sort(([a], [b]) =>
      a === OTHER_SUBCATEGORY ? 1 : b === OTHER_SUBCATEGORY ? -1 : a.localeCompare(b, 'de'),
    )
    .map(([subcategory, items]) => ({ subcategory, entries: items }))
}

/** Gruppiert nach Kategorie; ohne Kategorie unter "Allgemein", diese Gruppe zuletzt */
export function groupFormulasByCategory<T extends { category: string }>(entries: readonly T[]): { category: string; entries: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const entry of entries) {
    const category = entry.category || 'Allgemein'
    groups.set(category, [...(groups.get(category) ?? []), entry])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === 'Allgemein' ? 1 : b === 'Allgemein' ? -1 : a.localeCompare(b, 'de')))
    .map(([category, items]) => ({ category, entries: items }))
}

/** Größe einer Variable bzw. des Ergebnisses: Lexikon-Begriff, sonst Name (vereinheitlicht) */
const quantityOf = (item: { name: string; term?: string }) => normalizeForSearch(item.term ?? item.name)

/** So allgemeine Größen, dass eine gemeinsame Variable noch keine Verwandtschaft bedeutet */
const GENERIC_QUANTITIES = new Set(['Zeit', 'Masse', 'Länge', 'Höhe', 'Temperatur'].map(normalizeForSearch))

/** Geometrie liefert Eingaben (Fläche, Volumen, Durchmesser) für Formeln aller Gruppen */
const GEOMETRY = 'Geometrie'

/**
 * Verwandte Formeln, ohne die Formel selbst und ohne Doppelte, in dieser Reihenfolge:
 * gleiche Form (z. B. Kreis und Kugel), gleiche Skizze, dann Formeln, die eine Eingabe dieser Formel berechnen (gleiche Gruppe oder
 * Geometrie), dann Formeln derselben Gruppe (in der Geometrie: derselben Form), die ihr Ergebnis
 * als Eingabe verwenden, zuletzt
 * Formeln derselben Gruppe mit mindestens zwei gemeinsamen Eingaben.
 */
export function relatedFormulas(formula: FormulaEntry, entries: readonly FormulaEntry[], limit = 8): FormulaEntry[] {
  // Umstellungen stehen schon als Knöpfe in der Legende
  const group = new Set((formulaRearrangementGroups.get(formula.id) ?? []).map((entry) => entry.id))
  const others = entries.filter((entry) => entry.id !== formula.id && !rearrangedIds.has(entry.id) && !group.has(entry.id))
  const specific = (quantity: string) => !GENERIC_QUANTITIES.has(quantity)
  const inputs = new Set(formula.variables.map(quantityOf).filter(specific))
  const result = formula.result ? quantityOf(formula.result) : undefined
  const sameGroup = (entry: FormulaEntry) => entry.category === formula.category
  // In der Geometrie nur dieselbe Form, sonst hinge z. B. „Kreisdurchmesser aus Fläche“ an jeder Flächenformel
  const usesResult = (entry: FormulaEntry) =>
    formula.category === GEOMETRY ? formula.shape !== undefined && entry.shape === formula.shape : sameGroup(entry)
  const candidates = [
    ...(formula.shape ? others.filter((entry) => entry.shape === formula.shape) : []),
    ...(formula.figure ? others.filter((entry) => entry.figure === formula.figure) : []),
    ...others.filter(
      (entry) =>
        (sameGroup(entry) || entry.category === GEOMETRY) && entry.result && inputs.has(quantityOf(entry.result)),
    ),
    ...(result && specific(result)
      ? others.filter((entry) => usesResult(entry) && entry.variables.some((v) => quantityOf(v) === result))
      : []),
    // Geschwister: gleiche Gruppe, mindestens zwei gemeinsame Eingaben
    ...others.filter(
      (entry) => sameGroup(entry) && entry.variables.filter((v) => inputs.has(quantityOf(v))).length >= 2,
    ),
  ]
  return [...new Map(candidates.map((entry) => [entry.id, entry])).values()].slice(0, limit)
}
