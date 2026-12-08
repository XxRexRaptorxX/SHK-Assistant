import { content } from '../../content'
import { asTargetUnit, math } from '../../lib/math'
import { splitSources } from '../../lib/sources'
import { normalizeForSearch } from '../../lib/text'
import type { SourceGroup } from '../../components/SourceInfo'
import type { MaterialSet } from './schema'

/** Ein auswählbarer Stoffwert für ein Eingabefeld */
export interface MaterialPreset {
  name: string
  note: string
  value: number
  /** Einheit des Werts; leer = ohne Einheit */
  unit: string
  source: string
  draft: boolean
}

/** Stoffwerte für eine Formel-Variable: passend über ihren Namen oder Lexikon-Begriff (term) */
export function presetsFor(item: { name: string; term?: string }, sets: readonly MaterialSet[] = content.materials): MaterialPreset[] {
  const keys = new Set([item.name, item.term].filter((text) => text !== undefined).map(normalizeForSearch))
  return sets
    .filter((set) => set.quantities.some((quantity) => keys.has(normalizeForSearch(quantity))))
    .flatMap((set) =>
      set.values.map((value) => ({
        name: value.name,
        note: value.note,
        value: value.value,
        unit: value.unit ?? set.unit,
        source: value.source ?? set.source,
        draft: set.status === 'draft',
      })),
    )
}

/**
 * Quellen der Wertelisten zu den Eingaben einer Formel, je Eingabe eine Gruppe. Sie stehen unten auf der
 * Seite bei den Quellen der Formel, nicht in der Auswahlliste. Gleiche Angaben erscheinen nur einmal.
 */
export function valueSourceGroups(
  variables: readonly { name: string; term?: string }[],
  sets: readonly MaterialSet[] = content.materials,
): SourceGroup[] {
  const groups = new Map<string, string[]>()
  for (const variable of variables) {
    if (groups.has(variable.name)) continue
    const sources = [...new Set(presetsFor(variable, sets).flatMap((preset) => splitSources(preset.source)))]
    if (sources.length > 0) groups.set(variable.name, sources)
  }
  return [...groups].map(([name, sources]) => ({ title: `Werte für „${name}“`, sources }))
}

const inputFormat =new Intl.NumberFormat('de-DE', { useGrouping: false, maximumSignificantDigits: 10 })

/**
 * Text und Einheit für das Eingabefeld nach Auswahl eines Stoffwerts: die Einheit des Werts,
 * wenn das Feld sie anbietet, sonst umgerechnet in die gerade eingestellte Einheit.
 */
export function presetInput(
  preset: Pick<MaterialPreset, 'value' | 'unit'>,
  currentUnit: string,
  availableUnits: readonly string[],
): { text: string; unit: string } {
  if (preset.unit === '' || preset.unit === currentUnit || availableUnits.includes(preset.unit)) {
    return { text: inputFormat.format(preset.value), unit: preset.unit === '' ? currentUnit : preset.unit }
  }
  const converted = math.unit(preset.value, preset.unit).toNumber(asTargetUnit(currentUnit))
  return { text: inputFormat.format(converted), unit: currentUnit }
}
