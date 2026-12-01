import { z } from 'zod'

// Fassung eines Regelwerks bzw. einer Norm, nach der ein Tool gebaut wurde. Sie steht in jeder Auswahl von Regelwerken
// oder Normen klein unter der Beschriftung (z. B. „Muster (MFeuV)“ / „Stand 27.09.2017“), damit Nutzer prüfen können,
// ob die Fassung noch aktuell ist. Pflichtfeld in allen Schemas mit wählbaren Regelwerken.
// Wird auch von vite.config.ts geladen: keine Importe ohne Dateiendung.

export const EDITION_PATTERN = /^(Stand|Ausgabe|Fassung) \S/

export const editionSchema = z
  .string()
  .trim()
  .regex(EDITION_PATTERN, 'edition: beginnt mit „Stand“, „Ausgabe“ oder „Fassung“, z. B. „Stand 27.09.2017“')
