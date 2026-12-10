import type { BendAngle, PipeBendMethod, PipeBendRow } from './pipeBendTool'

// Herleitung des Rückmaßes für Winkel, die die Herstellertabelle nicht nennt (eigene Rechnung, vom Inhaber freigegeben).
//
// Geometrie: Ein Bogen mit Achsradius R und Winkel θ hat die Tangentenlänge R · tan(θ/2), das ist der Abstand vom
// Bogenanfang bis zum Schnittpunkt der Rohrachsen, bis zu dem der Schenkel L1 gemessen wird. Die Bogenlänge ist R · θ.
// - Marke am Bogenanfang (Ziehbiegen, REMS 0-Marke): L1 − Anzeichnung = R · tan(θ/2)
// - Marke in Bogenmitte (Stoßbiegen): L1 − Anzeichnung = R · tan(θ/2) − R · θ/2
// Reale Geräte weichen davon ab (Rückfederung, Lage der Marke). Deshalb wird je Tabellenzeile kalibriert:
// LR(θ) = A + B · f(θ), A und B so, dass die Tabellenwerte für 45° und 90° exakt getroffen werden. Passt das Modell,
// liegt B nahe am Biegeradius R; weicht B mehr als die Toleranz ab, wird für diese Zeile nichts hergeleitet.
// Prüfungen: pipeBendTool.test.tsx (numerische Konstruktion, Tabellenwerte, Vorhersage der 180°-Werte).

const rad = (angle: BendAngle | number) => (Number(angle) * Math.PI) / 180

/** Formfunktion f(θ) je Lage der Marke, in Vielfachen von R */
export function shapeValue(shape: 'start' | 'middle', angle: BendAngle | number): number {
  const theta = rad(angle)
  return shape === 'start' ? Math.tan(theta / 2) : Math.tan(theta / 2) - theta / 2
}

/** Auf 0,5 mm runden wie die Herstellertabellen */
const roundHalf = (value: number) => Math.round(value * 2) / 2

export interface SetbackFit {
  /** Versatz A in mm */
  offset: number
  /** Steigung B in mm, nahe am Biegeradius, wenn das Modell passt */
  slope: number
  /** B / R */
  radiusRatio: number
  /** Passt das Modell (|B/R − 1| ≤ tolerance)? */
  plausible: boolean
}

/** Kalibrierung an den Tabellenwerten für 45° und 90°; undefined ohne beide Werte oder ohne Biegeradius */
export function fitSetback(method: PipeBendMethod, row: PipeBendRow): SetbackFit | undefined {
  const derive = method.derive
  const lr45 = row.setback['45']
  const lr90 = row.setback['90']
  if (!derive || lr45 === undefined || lr90 === undefined || row.radius === undefined) return undefined
  const f45 = shapeValue(derive.shape, 45)
  const f90 = shapeValue(derive.shape, 90)
  const slope = (lr90 - lr45) / (f90 - f45)
  const offset = lr90 - slope * f90
  const radiusRatio = slope / row.radius
  return { offset, slope, radiusRatio, plausible: Math.abs(radiusRatio - 1) <= derive.tolerance }
}

/** Zeile mit hergeleiteten Rückmaßen; derived nennt die hergeleiteten Winkel (leer, wenn nichts hergeleitet wurde) */
export function withDerived(method: PipeBendMethod, row: PipeBendRow): PipeBendRow & { derived: BendAngle[] } {
  const fit = fitSetback(method, row)
  if (!method.derive || !fit?.plausible) return { ...row, derived: [] }
  const derived = method.derive.angles.filter((angle) => row.setback[angle] === undefined)
  const setback = { ...row.setback }
  for (const angle of derived) setback[angle] = roundHalf(fit.offset + fit.slope * shapeValue(method.derive.shape, angle))
  return { ...row, setback, derived }
}

/** Verfahren mit den herleitbaren Winkeln; für sie gibt es keine Gesamtlänge */
export function effectiveMethod(method: PipeBendMethod): PipeBendMethod {
  if (!method.derive) return method
  const extra = Object.fromEntries(
    method.derive.angles.filter((angle) => method.total[angle] === undefined).map((angle) => [angle, 'none' as const]),
  )
  return { ...method, total: { ...extra, ...method.total } }
}
