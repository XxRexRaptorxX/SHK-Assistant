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

/**
 * Geometrisches Mindermaß bei Messung bis zum Schnittpunkt der Achsen: zwei Tangentenlängen minus Bogenlänge,
 * LM = 2 · r · tan(θ/2) − r · θ
 */
export function geometricReduction(radius: number, angle: BendAngle | number): number {
  const theta = rad(angle)
  return 2 * radius * Math.tan(theta / 2) - radius * theta
}

/** Radius für das hergeleitete Mindermaß; undefined, wenn nichts hergeleitet werden darf */
export function reductionRadius(method: PipeBendMethod, row: PipeBendRow): number | undefined {
  const rule = method.deriveReduction
  if (!rule) return undefined
  const radius = rule.radius === 'fit' ? (fitSetback(method, row)?.plausible ? fitSetback(method, row)!.slope : undefined) : row.radius
  if (radius === undefined) return undefined
  // Prüfsperre: nennt die Tabelle ein Mindermaß für 90°, muss die Geometrie es treffen
  const table90 = row.reduction['90']
  if (table90 !== undefined && method.total['90'] === 'minusReduction' && Math.abs(geometricReduction(radius, 90) - table90) > rule.tolerance) {
    return undefined
  }
  return radius
}

/** Winkel, für die ein Mindermaß hergeleitet werden kann: ohne 180°, ohne Winkel mit Regel „sum“ (die Quelle rechnet ohne) */
const reductionAngles = (method: PipeBendMethod): BendAngle[] =>
  [...new Set([...(Object.keys(method.total) as BendAngle[]), ...(method.derive?.angles ?? [])])].filter(
    (angle) => angle !== '180' && method.total[angle] !== 'sum' && method.total[angle] !== 'plusReduction',
  )

export type DerivedRow = PipeBendRow & {
  /** Winkel mit hergeleitetem Rückmaß */
  derived: BendAngle[]
  /** Winkel mit hergeleitetem Mindermaß */
  derivedReduction: BendAngle[]
}

/** Zeile mit hergeleiteten Rück- und Mindermaßen; Tabellenwerte bleiben unverändert */
export function withDerived(method: PipeBendMethod, row: PipeBendRow): DerivedRow {
  const fit = fitSetback(method, row)
  const setback = { ...row.setback }
  const derived: BendAngle[] = []
  if (method.derive && fit?.plausible) {
    for (const angle of method.derive.angles) {
      if (setback[angle] !== undefined) continue
      setback[angle] = roundHalf(fit.offset + fit.slope * shapeValue(method.derive.shape, angle))
      derived.push(angle)
    }
  }
  const reduction = { ...row.reduction }
  const derivedReduction: BendAngle[] = []
  const radius = reductionRadius(method, row)
  if (radius !== undefined) {
    for (const angle of reductionAngles(method)) {
      // Ohne Rückmaß (bzw. ohne Verfahren ohne Rückmaß) gibt es den Winkel in dieser Zeile nicht
      if (reduction[angle] !== undefined || (method.usesSetback && setback[angle] === undefined)) continue
      reduction[angle] = roundHalf(geometricReduction(radius, angle))
      derivedReduction.push(angle)
    }
  }
  return { ...row, setback, reduction, derived, derivedReduction }
}

/**
 * Verfahren mit den herleitbaren Winkeln. Mit deriveReduction rechnen Winkel ohne Gesamtlänge der Quelle (none) mit dem
 * hergeleiteten Mindermaß (L1 + L2 − LM); ohne hergeleitetes Mindermaß bleibt die Gesamtlänge weg
 */
export function effectiveMethod(method: PipeBendMethod): PipeBendMethod {
  const total = { ...method.total }
  for (const angle of method.derive?.angles ?? []) total[angle] ??= 'none'
  if (method.deriveReduction) {
    for (const angle of Object.keys(total) as BendAngle[]) {
      if (angle !== '180' && total[angle] === 'none') total[angle] = 'minusReduction'
    }
  }
  return { ...method, total }
}
