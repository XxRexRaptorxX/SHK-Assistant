import toolAddedTimes from 'virtual:tool-added'

/** So lange gilt ein Tool nach dem Hinzufügen als „neu“ und wird zum Prüfen hervorgehoben */
export const RECENT_TOOL_WINDOW_MS = 60 * 60 * 1000

/** So lange steht nach dem Hinzufügen noch „Neu“ vor dem Namen in der Tool-Liste */
export const NEW_BADGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/** Tool-id → Zeitpunkt des Hinzufügens (ms); nur in der internen Edition gefüllt */
export const defaultToolAddedTimes: Readonly<Record<string, number>> = toolAddedTimes

/** Wurde das Tool innerhalb des Zeitfensters hinzugefügt? */
export function isRecentlyAdded(
  id: string,
  addedTimes: Readonly<Record<string, number>>,
  now: number,
  windowMs = RECENT_TOOL_WINDOW_MS,
): boolean {
  const addedAt = addedTimes[id]
  if (addedAt === undefined) return false
  // Kleine Uhrabweichungen (Zeitpunkt minimal in der Zukunft) zählen noch als neu
  return now - addedAt <= windowMs && addedAt - now <= windowMs
}
