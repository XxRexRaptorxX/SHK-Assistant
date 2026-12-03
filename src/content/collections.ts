import type { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe hier mit Dateiendung .ts.
import { checklistCollection } from '../modules/checklists/schema.ts'
import { converterCollection } from '../modules/converter/schema.ts'
import { errorCodeCollection } from '../modules/errorcodes/schema.ts'
import { summarizeErrorCodeSet, type ErrorCodeSetSummary } from '../modules/errorcodes/summary.ts'
import { expertCodeCollection } from '../modules/expert/schema.ts'
import { figureCollection } from '../modules/figures/schema.ts'
import { formulaCollection } from '../modules/formulas/schema.ts'
import { legalCollection } from '../modules/legal/schema.ts'
import { lexiconCollection } from '../modules/lexicon/schema.ts'
import { materialCollection } from '../modules/materials/schema.ts'
import { modeCollection } from '../modules/modes/schema.ts'
import { newsFeedCollection } from '../modules/news/schema.ts'
import { toolCollection } from '../modules/tools/schema.ts'
import { unitCollection } from '../modules/units/schema.ts'
import type { CollectionDefinition } from './schema/base.ts'

// Register aller Inhaltstypen. Jedes Modul trägt hier seine Sammlung ein.
// Ordner in content/, die hier nicht stehen, lassen den Build fehlschlagen.
// Reihenfolge zählt: "units" zuerst, damit Formeln und Umrechner die Zusatzeinheiten kennen.
export const collections = {
  units: unitCollection,
  converter: converterCollection,
  figures: figureCollection,
  formulas: formulaCollection,
  checklists: checklistCollection,
  lexicon: lexiconCollection,
  expertCodes: expertCodeCollection,
  errorCodes: errorCodeCollection,
  legal: legalCollection,
  newsFeeds: newsFeedCollection,
  materials: materialCollection,
  tools: toolCollection,
  // Nach Tools und Formeln: Modi verweisen auf deren ids
  modes: modeCollection,
} satisfies Record<string, CollectionDefinition>

export type CollectionName = keyof typeof collections

// Große Sammlungen, die nicht in "virtual:content" stecken, sondern als eigenes Modul
// "virtual:content/<name>" erst bei Bedarf geladen werden (offline trotzdem vorgecacht).
export const lazyCollections = ['errorCodes'] as const satisfies readonly CollectionName[]

export type LazyCollectionName = (typeof lazyCollections)[number]

export type CollectionEntries<K extends CollectionName> = z.output<(typeof collections)[K]['schema']>[]

export type ContentData = {
  [K in Exclude<CollectionName, LazyCollectionName>]: CollectionEntries<K>
} & {
  /** Kurzangaben der nachgeladenen Fehlercodes, siehe contentSummaries */
  errorCodeSets: ErrorCodeSetSummary[]
}

/**
 * Kurzfassungen nachgeladener Sammlungen, die das Content-Plugin unter eigenem Namen in
 * "virtual:content" ablegt: Name → Sammlung und Funktion je Eintrag.
 */
export const contentSummaries = {
  errorCodeSets: { collection: 'errorCodes', summarize: summarizeErrorCodeSet },
} as const
