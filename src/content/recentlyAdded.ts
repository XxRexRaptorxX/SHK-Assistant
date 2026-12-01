import contentAddedTimes from 'virtual:added-times'

/** So lange gilt ein Eintrag nach dem Hinzufügen als „neu“ und wird zum Prüfen gelb umrandet */
export const RECENT_WINDOW_MS = 60 * 60 * 1000

/** So lange steht nach dem Hinzufügen noch „Neu“ in der Tool-Liste */
export const NEW_BADGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/** Eintrags-id → Zeitpunkt des Hinzufügens (ms) für Tools und Formeln; nur intern gefüllt */
export const defaultAddedTimes: Readonly<Record<string, number>> = contentAddedTimes

/**
 * Zeitpunkt des Hinzufügens. Abgeleitete Einträge (z. B. umgestellte Formel
 * „formula.x.nach-y“) erben ihn vom Eintrag, aus dem sie entstehen.
 */
function addedTimeOf(id: string, addedTimes: Readonly<Record<string, number>>): number | undefined {
  for (let candidate = id; candidate.includes('.'); candidate = candidate.slice(0, candidate.lastIndexOf('.'))) {
    const addedAt = addedTimes[candidate]
    if (addedAt !== undefined) return addedAt
  }
  return undefined
}

/** Wurde der Eintrag innerhalb des Zeitfensters hinzugefügt? */
export function isRecentlyAdded(
  id: string,
  addedTimes: Readonly<Record<string, number>>,
  now: number,
  windowMs = RECENT_WINDOW_MS,
): boolean {
  const addedAt = addedTimeOf(id, addedTimes)
  if (addedAt === undefined) return false
  // Kleine Uhrabweichungen (Zeitpunkt minimal in der Zukunft) zählen noch als neu
  return now - addedAt <= windowMs && addedAt - now <= windowMs
}

/** Gelber Rahmen für Listeneinträge, die in der letzten Stunde hinzugekommen sind */
export const recentFrame = 'rounded-2xl border-4 border-bar-stripe'
