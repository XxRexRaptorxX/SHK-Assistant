import { Fragment, type ReactNode } from 'react'
import { splitParagraphs } from '../lib/text'

// Bewusst kein Markdown: nur Absätze (Leerzeile) und Fettdruck mit **…**.
// Alles andere erscheint als reiner Text, HTML in Inhalten wird nie ausgeführt.

type RenderText = (text: string) => ReactNode

function renderInline(text: string, renderText: RenderText) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? <strong key={index}>{renderText(part)}</strong> : <Fragment key={index}>{renderText(part)}</Fragment>,
  )
}

export function RichText({
  text,
  renderText = (part) => part,
}: {
  text: string
  /** Darstellung der Textstücke, z. B. Formelzeichen mit tiefgestellten Indizes */
  renderText?: RenderText
}) {
  return splitParagraphs(text).map((paragraph, index) => (
    <p key={index} className="mt-3 whitespace-pre-line first:mt-0">
      {renderInline(paragraph, renderText)}
    </p>
  ))
}
