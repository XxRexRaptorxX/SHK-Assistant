import type { BaseEntry } from '../../content/schema/base'
import type { LexiconEntry } from '../lexicon/schema'
import type { ConverterEntry } from './schema'

/** Höchstzahl je Abschnitt; von Hand eingetragene Verweise zählen mit, werden aber nie gekürzt */
export const RELATED_LIMITS = { converters: 4, formulas: 6, tools: 4 } as const

type Kind = keyof typeof RELATED_LIMITS

export interface RelatedLinks<C, F, T> {
  converters: C[]
  formulas: F[]
  tools: T[]
}

interface Sources<C, F, T> {
  lexicon: readonly LexiconEntry[]
  converters: readonly C[]
  formulas: readonly F[]
  tools: readonly T[]
}

/**
 * Verwandte Umrechner, Formeln und Tools eines Umrechners, unten auf seiner Seite.
 *
 * 1. Von Hand im Umrechner eingetragene ids (`converters`, `formulas`, `tools`), in ihrer Reihenfolge.
 * 2. Danach, was das Lexikon verknüpft: Begriffe, die diesen Umrechner nennen (z. B. „Dichte“, „Pascal“),
 *    liefern ihre Formeln, Tools und weiteren Umrechner. Umrechner kommen außerdem von den Begriffen unter
 *    „Siehe auch“ (eine Stufe weit), z. B. Dichte → Massenstrom. Je öfter ein Verweis vorkommt, desto weiter oben.
 *
 * Es zählen nur Einträge, die es in dieser Edition gibt: Im public-Build fehlen interne Begriffe und Ziele schon.
 */
export function relatedLinks<C extends BaseEntry, F extends BaseEntry, T extends BaseEntry>(
  entry: ConverterEntry,
  sources: Sources<C, F, T>,
): RelatedLinks<C, F, T> {
  const lexiconById = new Map(sources.lexicon.map((term) => [term.id, term]))
  const terms = sources.lexicon.filter((term) => term.converters.includes(entry.id))
  const neighbours = terms.flatMap((term) => term.related.flatMap((id) => lexiconById.get(id) ?? []))

  const derived: Record<Kind, string[]> = {
    converters: [...terms, ...neighbours].flatMap((term) => term.converters),
    formulas: terms.flatMap((term) => term.formulas),
    tools: terms.flatMap((term) => term.tools),
  }

  const pick = <E extends BaseEntry>(kind: Kind, entries: readonly E[]): E[] => {
    const byId = new Map(entries.map((item) => [item.id, item]))
    const manual = entry[kind].flatMap((id) => byId.get(id) ?? [])
    const taken = new Set([entry.id, ...manual.map((item) => item.id)])
    // Map behält die Reihenfolge der ersten Fundstelle; sort ist stabil, Gleichstände bleiben so geordnet
    const counts = new Map<string, number>()
    for (const id of derived[kind]) {
      if (!taken.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    const automatic = [...counts.entries()]
      .sort(([, a], [, b]) => b - a)
      .flatMap(([id]) => byId.get(id) ?? [])
    return [...manual, ...automatic.slice(0, Math.max(0, RELATED_LIMITS[kind] - manual.length))]
  }

  return {
    converters: pick('converters', sources.converters),
    formulas: pick('formulas', sources.formulas),
    tools: pick('tools', sources.tools),
  }
}
