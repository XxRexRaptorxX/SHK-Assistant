/** Lokaler Rechner (Loopback): localhost, *.localhost, 127.x.x.x, [::1] */
export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  return host === 'localhost' || host.endsWith('.localhost') || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host)
}

/**
 * Lokale Testumgebung: Dev-Server (npm run dev) oder lokale Vorschau des Builds (npm run preview).
 * Dort werden einmalige Hinweis-Fenster (Haftungshinweis, „App installieren“) nicht automatisch
 * eingeblendet. Auf dem echten Server bleiben sie unverändert.
 */
export function isLocalTestEnv(): boolean {
  if (import.meta.env.DEV) return true
  const hostname = globalThis.location?.hostname
  return typeof hostname === 'string' && isLocalHost(hostname)
}
