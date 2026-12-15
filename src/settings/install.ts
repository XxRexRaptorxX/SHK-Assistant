import { useSyncExternalStore } from 'react'

// "App installieren": Chromium-Browser (Chrome, Edge, Android) melden über beforeinstallprompt,
// dass installiert werden kann. Das Ereignis kommt früh, deshalb wird es beim Laden der App
// abgefangen (Import in main.tsx) und hier für den Einstellungen-Knopf aufbewahrt.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Platform = 'ios' | 'android' | 'desktop'

export interface InstallState {
  /** App läuft bereits als installierte App */
  installed: boolean
  /** Browser bietet einen Installations-Dialog an */
  canPrompt: boolean
}

let deferredPrompt: BeforeInstallPromptEvent | undefined
let installedNow = false
const listeners = new Set<() => void>()
let snapshot: InstallState = { installed: false, canPrompt: false }

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
}

function update() {
  snapshot = { installed: installedNow || isStandalone(), canPrompt: deferredPrompt !== undefined }
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // eigener Knopf statt Browser-Hinweis
    deferredPrompt = event as BeforeInstallPromptEvent
    update()
  })
  window.addEventListener('appinstalled', () => {
    installedNow = true
    deferredPrompt = undefined
    update()
  })
  update()
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => snapshot,
    () => snapshot,
  )
}

/** Öffnet den Installations-Dialog des Browsers. Liefert true, wenn installiert wurde. */
export async function promptInstall(): Promise<boolean> {
  const prompt = deferredPrompt
  if (!prompt) return false
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  deferredPrompt = undefined // Ein Ereignis kann nur einmal verwendet werden
  update()
  return outcome === 'accepted'
}

export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  // iPadOS meldet sich als Mac, hat aber Touch
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(userAgent)) return 'android'
  return 'desktop'
}

export type Browser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'other'

/**
 * Browser aus der Kennung. Reihenfolge wichtig: Edge, Samsung Internet und Opera nennen auch „Chrome“,
 * fast alle nennen „Safari“. Browser, die sich als Chrome ausgeben (z. B. Brave), gelten als Chrome.
 */
export function detectBrowser(userAgent: string): Browser {
  if (/SamsungBrowser/.test(userAgent)) return 'samsung'
  if (/Edg(e|A|iOS)?\//.test(userAgent)) return 'edge'
  if (/OPR\/|OPiOS|Opera|YaBrowser|Vivaldi/.test(userAgent)) return 'other'
  if (/Firefox|FxiOS/.test(userAgent)) return 'firefox'
  if (/Chrome|CriOS/.test(userAgent)) return 'chrome'
  if (/Safari/.test(userAgent)) return 'safari'
  return 'other'
}

/** Anleitung je Gerät und Browser */
export type GuideId =
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-other'
  | 'android-chrome'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-other'
  | 'desktop-chrome'
  | 'desktop-edge'
  | 'desktop-safari'
  | 'desktop-other'

/** Passende Anleitung für Gerät und Browser; Unbekanntes bekommt die allgemeine Anleitung des Geräts */
export function detectGuide(userAgent: string, maxTouchPoints = 0): GuideId {
  const platform = detectPlatform(userAgent, maxTouchPoints)
  const browser = detectBrowser(userAgent)
  if (platform === 'ios') return browser === 'safari' ? 'ios-safari' : browser === 'chrome' ? 'ios-chrome' : 'ios-other'
  if (platform === 'android') {
    if (browser === 'chrome' || browser === 'samsung' || browser === 'firefox') return `android-${browser}`
    return 'android-other'
  }
  if (browser === 'chrome' || browser === 'edge') return `desktop-${browser}`
  // Safari auf dem Mac; Safari unter Windows gibt es nicht mehr
  if (browser === 'safari' && /Macintosh/.test(userAgent)) return 'desktop-safari'
  return 'desktop-other'
}
