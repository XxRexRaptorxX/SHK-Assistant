/**
 * Kennzeichnung freiwilliger Eingaben, überall gleich: nur das Wort „optional“, grau, kursiv, fett, rechtsbündig in der
 * Beschriftungszeile. Die Zeile muss flex sein (ml-auto schiebt das Wort nach rechts); in Zeilen ohne flex, z. B. in
 * einer Legende oder einem summary, className="float-right" verwenden. Keine Klammern, kein Platzhaltertext im Feld.
 */
export function OptionalTag({ className = 'ml-auto' }: { className?: string }) {
  return <span className={`${className} shrink-0 pl-2 text-sm font-bold italic text-muted`}>optional</span>
}
