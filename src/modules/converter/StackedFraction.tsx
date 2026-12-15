import type { ReactNode } from 'react'
import type { Fraction } from './ratio'

interface StackedPartsProps {
  numerator: number
  denominator: number
  /** Näherung: „≈“ davor */
  approximate?: boolean
  /** true: nur Zusatz zu einem Text, der denselben Bruch schon nennt. Screenreader überspringen ihn dann. */
  decorative?: boolean
}

/**
 * Bruch mit Zähler über Nenner, ungekürzt wie übergeben. Unechte Brüche als gemischte Zahl
 * („1“ und daneben 2 über 4), geht der Bruch glatt auf, bleibt er stehen (16 über 8).
 * Ganze Zahlen ohne Bruch. Screenreader lesen „1 2/4“.
 */
export function StackedParts({ numerator, denominator, approximate = false, decorative = false }: StackedPartsProps) {
  const prefix = approximate ? '≈ ' : ''
  if (numerator === 0 || denominator === 1) return <>{`${prefix}${numerator}`}</>

  const sign = numerator < 0 ? '−' : ''
  const absolute = Math.abs(numerator)
  const rest = absolute % denominator
  // Geht der Bruch glatt auf, Zähler und Nenner so zeigen, wie sie sind
  const whole = rest === 0 ? 0 : Math.trunc(absolute / denominator)
  const top = rest === 0 ? absolute : rest
  const text = `${prefix}${sign}${whole ? `${whole} ` : ''}${top}/${denominator}`
  const lead = `${prefix}${sign}${whole || ''}`

  return (
    <>
      {!decorative && <span className="sr-only">{text}</span>}
      {/* -my-1: der Bruch darf etwas in den Zeilenabstand ragen, die Tabellenzeile bleibt so hoch wie mit Text */}
      <span aria-hidden="true" className="-my-1 inline-flex items-center gap-0.5 align-middle">
        {lead && <span>{lead}</span>}
        {/* Klein und eng gesetzt, damit die Zeile nicht höher wird als bei normalem Text */}
        <span className="inline-flex flex-col items-center text-[0.65em] leading-none font-semibold">
          <span className="px-0.5 pb-px">{top}</span>
          <span className="w-full border-t border-current px-0.5 pt-px">{denominator}</span>
        </span>
      </span>
    </>
  )
}

// Feste Breite der Klammer-Spalte, damit alle Werte davor (auch Dezimalzahl und ganze Zahlen) bündig enden
const STACK_COLUMN = '-my-1 ml-4 inline-flex w-[3.6em] items-center justify-start align-middle'

/** Wert ohne Bruch in Klammern, mit Platzhalter, damit er mit den Brüchen bündig steht */
export function aligned(text: string): ReactNode {
  return (
    <>
      {text}
      <span aria-hidden="true" className={STACK_COLUMN} />
    </>
  )
}

/** Bruch als Text und dahinter in Klammern mit Zähler über Nenner (ganze Zahlen nur als Text) */
export function withStacked(text: string, { numerator, denominator }: Fraction): ReactNode {
  if (numerator === 0 || denominator === 1) return aligned(text)
  return (
    <>
      {text}
      <span aria-hidden="true" className={`${STACK_COLUMN} gap-0.5 text-muted`}>
        <span className="font-light">(</span>
        <StackedParts numerator={numerator} denominator={denominator} decorative />
        <span className="font-light">)</span>
      </span>
    </>
  )
}
