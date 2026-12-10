import type { BendAngle, PipeBendMethod, PipeBendRow } from './pipeBendTool'

// Biegefolge (Phase 1): mehrere Bögen in einer Ebene. Gemessen wird wie beim einzelnen Bogen bis zu den Schnittpunkten
// der Rohrachsen: Schenkel 1 vom Rohrende bis Schnittpunkt 1, jeder weitere Schenkel von Schnittpunkt zu Schnittpunkt,
// der letzte bis zum anderen Rohrende.
//
// Rechnung wie die Gesamtlänge der Quelle (L = L1 + L2 − LM), Bogen für Bogen fortgesetzt:
//   D1 = L1, D(n+1) = Dn + L(n+1) − LMn (bei der Regel „sum“ ohne LM)
//   Anzeichnung n = Dn − LRn, Gesamtlänge = D(letzter) + letzter Schenkel − LM(letzter)
// Dn ist die Lage des Schnittpunkts n, abgewickelt auf das gerade Rohr. Für den ersten Bogen ist das genau die Rechnung
// des einzelnen Bogens. Der 180°-Bogen fehlt hier, weil seine Schenkel bis zum Scheitel statt zum Schnittpunkt gemessen
// werden. Die Richtung (gleich oder Gegenrichtung) ändert die Maße nicht, nur Skizze und Anleitung.

/**
 * Richtung gegenüber dem vorigen Bogen: same = in dieselbe Richtung weiter (U-Form), opposite = zurück (Etagenbogen),
 * right / left = Biegeebene um 90° gedreht, vom gemessenen Rohrende in Rohrrichtung gesehen im bzw. gegen den Uhrzeigersinn
 */
export type BendTurn = 'same' | 'right' | 'opposite' | 'left'

/** Drehung der Biegeebene gegenüber dem vorigen Bogen in Grad (rechte Hand um die Rohrrichtung) */
export const TURN_DEGREES: Record<BendTurn, number> = { same: 0, right: 90, opposite: 180, left: 270 }

/** Liegen alle Bögen in einer Ebene? */
export const isPlanar = (bends: readonly { turn: BendTurn }[]) => bends.every((item, index) => index === 0 || item.turn === 'same' || item.turn === 'opposite')

export interface SequenceBend {
  angle: BendAngle
  /** Beim ersten Bogen ohne Bedeutung */
  turn: BendTurn
  /** Schenkel nach diesem Bogen in mm (zum nächsten Schnittpunkt bzw. beim letzten Bogen zum Rohrende), optional */
  leg?: number
}

export interface SequenceStep {
  /** 1, 2, 3 … */
  number: number
  angle: BendAngle
  turn: BendTurn
  /** Lage des Schnittpunkts auf dem geraden Rohr in mm */
  intersection: number
  /** Rückmaß LR */
  setback: number
  /** Anzeichnung ab Rohrende */
  mark: number
  /** Mindermaß LM, das die Folge nach diesem Bogen verkürzt (0 bei „sum“) */
  reduction: number
  /** Gerades Rohr zwischen dem vorigen und diesem Bogen in mm (aus R, nur ab Bogen 2 und mit Biegeradius) */
  straightBefore?: number
}

export interface SequenceResult {
  steps: SequenceStep[]
  /** Länge des geraden Rohrs (Zuschnitt), wenn der letzte Schenkel bekannt ist */
  total?: number
  /** Probleme als Sätze für die Oberfläche */
  problems: string[]
}

/** Rückmaß; bei Verfahren ohne Rückmaß (Maßstrich direkt an die Markierung) 0 */
export const setbackOf = (method: PipeBendMethod, row: PipeBendRow, angle: BendAngle): number | undefined =>
  method.usesSetback ? row.setback[angle] : (row.setback[angle] ?? 0)

/** Winkel, die in einer Biegefolge gehen: Tabellenwerte mit Rückmaß und bekannter Regel für das Mindermaß, ohne 180° */
export function sequenceAngles(method: PipeBendMethod, row: PipeBendRow): BendAngle[] {
  return (Object.keys(method.total) as BendAngle[])
    .filter((angle) => angle !== '180' && setbackOf(method, row, angle) !== undefined)
    .filter((angle) => {
      const rule = method.total[angle]
      return rule === 'sum' || (rule === 'minusReduction' && row.reduction[angle] !== undefined)
    })
    .sort((a, b) => Number(a) - Number(b))
}

/** Tangentenlänge R · tan(θ/2): vom Bogenanfang bzw. -ende bis zum Schnittpunkt der Achsen */
export const tangentLength = (radius: number, angle: BendAngle) => radius * Math.tan((Number(angle) * Math.PI) / 360)

/** Anzeichnungen und Gesamtlänge; die Schenkel in mm, der erste bis zum ersten Schnittpunkt */
export function sequenceResult(
  method: PipeBendMethod,
  row: PipeBendRow,
  firstLeg: number,
  bends: readonly SequenceBend[],
): SequenceResult {
  const allowed = sequenceAngles(method, row)
  const steps: SequenceStep[] = []
  const problems: string[] = []
  let intersection = firstLeg
  let total: number | undefined

  for (let index = 0; index < bends.length; index++) {
    const bend = bends[index]!
    if (!allowed.includes(bend.angle)) {
      problems.push(`Bogen ${index + 1}: ${bend.angle}° geht mit diesem Gerät in einer Biegefolge nicht.`)
      break
    }
    const setback = setbackOf(method, row, bend.angle)!
    const reduction = method.total[bend.angle] === 'minusReduction' ? row.reduction[bend.angle]! : 0
    const previous = steps.at(-1)
    const legBefore = index === 0 ? firstLeg : bends[index - 1]!.leg
    const straightBefore =
      previous && row.radius !== undefined && legBefore !== undefined
        ? legBefore - tangentLength(row.radius, previous.angle) - tangentLength(row.radius, bend.angle)
        : undefined
    steps.push({
      number: index + 1,
      angle: bend.angle,
      turn: index === 0 ? 'same' : bend.turn,
      intersection,
      setback,
      mark: intersection - setback,
      reduction,
      straightBefore,
    })
    if (straightBefore !== undefined && straightBefore < 0) {
      problems.push(`Zwischen Bogen ${index} und Bogen ${index + 1} bleibt kein gerades Rohr. Der Schenkel ist zu kurz.`)
    }
    if (bend.leg === undefined) {
      if (index < bends.length - 1) {
        problems.push(`Schenkel nach Bogen ${index + 1} fehlt.`)
        break
      }
    } else if (index < bends.length - 1) intersection = intersection + bend.leg - reduction
    else total = intersection + bend.leg - reduction
  }

  if (steps[0] && steps[0].mark < 0) problems.push('Der erste Schenkel ist kürzer als das Rückmaß.')
  return { steps, total, problems }
}

/** Mittelschenkel eines Etagenbogens aus dem Versatz (Mitte bis Mitte, quer zur Rohrrichtung): Versatz / sin θ */
export const offsetLeg = (offset: number, angle: BendAngle) => offset / Math.sin((Number(angle) * Math.PI) / 180)

/**
 * Seite des Rohrs, die beim Biegen unten an der Biegeform liegt (Innenseite des Bogens), je Bogen in Grad relativ zum
 * Längsstrich. Der Längsstrich wird vor dem ersten Bogen auf dessen Innenseite gezogen (0°). Jede Drehung der Biegeebene
 * addiert sich, gemessen vom gemessenen Rohrende in Rohrrichtung gesehen im Uhrzeigersinn
 */
export function lowerSides(turns: readonly BendTurn[]): number[] {
  let side = 0
  return turns.map((turn, index) => {
    if (index > 0) side = (side + TURN_DEGREES[turn]) % 360
    return side
  })
}

/** Satz für die Anleitung: welche Seite unten an der Biegeform liegt */
export function lowerSideText(side: number): string {
  switch (side) {
    case 0:
      return 'Unten an der Biegeform liegt der Längsstrich.'
    case 180:
      return 'Unten an der Biegeform liegt die Gegenseite des Längsstrichs.'
    case 90:
      return 'Unten an der Biegeform liegt die Seite 90° im Uhrzeigersinn neben dem Längsstrich, vom gemessenen Rohrende aus gesehen.'
    default:
      return 'Unten an der Biegeform liegt die Seite 90° gegen den Uhrzeigersinn neben dem Längsstrich, vom gemessenen Rohrende aus gesehen.'
  }
}
