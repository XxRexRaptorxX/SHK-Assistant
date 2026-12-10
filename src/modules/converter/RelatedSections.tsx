import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DraftBadge } from '../../components/DraftBadge'
import { listCard } from '../../components/surfaces'
import type { BaseEntry } from '../../content/schema/base'
import { formulaEntries, formulaPath } from '../formulas/formulas'
import { FormulaTitle } from '../formulas/FormulaTitle'
import type { FormulaEntry } from '../formulas/schema'
import { lexiconEntries } from '../lexicon/lexicon'
import type { LexiconEntry } from '../lexicon/schema'
import type { ToolEntry } from '../tools/schema'
import { ToolLinks } from '../tools/ToolLinks'
import { toolEntries } from '../tools/tools'
import { converterEntries, converterPath, converterSummary } from './converter'
import { ConverterTitle } from './converterUi'
import { relatedLinks } from './relatedLinks'
import type { ConverterEntry } from './schema'

interface RelatedSectionsProps {
  entry: ConverterEntry
  /** Für Tests überschreibbar */
  lexicon?: readonly LexiconEntry[]
  converters?: readonly ConverterEntry[]
  formulas?: readonly FormulaEntry[]
  tools?: readonly ToolEntry[]
}

/** Verwandte Umrechner, Formeln und Tools am Seitenende eines Umrechners */
export function RelatedSections({
  entry,
  lexicon = lexiconEntries,
  converters = converterEntries,
  formulas = formulaEntries,
  tools = toolEntries,
}: RelatedSectionsProps) {
  const related = relatedLinks(entry, { lexicon, converters, formulas, tools })
  return (
    <>
      <LinkList
        title="Verwandte Umrechner"
        items={related.converters.map((converter) => ({
          entry: converter,
          path: converterPath(converter.id),
          label: <ConverterTitle entry={converter} />,
          summary: converterSummary(converter),
        }))}
      />
      <LinkList
        title="Verwandte Formeln"
        items={related.formulas.map((formula) => ({
          entry: formula,
          path: formulaPath(formula.id),
          label: <FormulaTitle entry={formula} />,
        }))}
      />
      <ToolLinks ids={related.tools.map((tool) => tool.id)} entries={tools} />
    </>
  )
}

function LinkList({ title, items }: {
  title: string
  items: { entry: BaseEntry; path: string; label: ReactNode; summary?: string }[]
}) {
  if (items.length === 0) return null
  return (
    <section className="mt-8 print:hidden">
      <h2 className="text-xl font-bold">{title}</h2>
      <ul className={`mt-2 ${listCard}`}>
        {items.map((item) => (
          <li key={item.entry.id}>
            <Link to={item.path} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
              <span>
                <span className="block font-semibold">{item.label}</span>
                {item.summary && <span className="block text-base text-muted">{item.summary}</span>}
              </span>
              {item.entry.status === 'draft' && <DraftBadge variant="inline" />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
