import type { ReactNode } from 'react'
import { AndroidIcon, AppleIcon, ComputerIcon, InstallAppIcon, IosShareIcon, type IconProps } from '../components/icons'
import { detectGuide, type GuideId } from './install'

interface InstallGuideEntry {
  /** Gerät, z. B. „Android“ */
  title: string
  /** Browser, klein hinter dem Gerät */
  browser: string
  icon: (props: IconProps) => ReactNode
  steps: string[]
  /** Kleiner Hinweis unter den Schritten */
  note?: string
}

const IPHONE = { title: 'iPhone und iPad', icon: AppleIcon }
const ANDROID = { title: 'Android', icon: AndroidIcon }
const COMPUTER = { title: 'Computer', icon: ComputerIcon }

const SAFARI_STEPS = [
  'Unten (iPad: oben) auf das Teilen-Symbol {share} tippen.',
  '„Zum Home-Bildschirm“ wählen und mit „Hinzufügen“ bestätigen.',
]

/**
 * Schritte zum Installieren je Gerät und Browser (Einstellungen und Installations-Hinweis). Menüwege nach den
 * Hilfeseiten von Google, Microsoft und Apple sowie den Foren von Samsung und Mozilla, Stand 12/2026.
 * Die Reihenfolge ist die Reihenfolge unter „Anleitung für andere Geräte und Browser“.
 */
export const INSTALL_GUIDES: Record<GuideId, InstallGuideEntry> = {
  'ios-safari': { ...IPHONE, browser: 'Safari', steps: SAFARI_STEPS },
  'ios-chrome': {
    ...IPHONE,
    browser: 'Chrome',
    steps: [
      'Oben rechts in der Adressleiste auf das Teilen-Symbol {share} tippen.',
      '„Zum Home-Bildschirm“ wählen und mit „Hinzufügen“ bestätigen.',
    ],
    note: 'Geht ab iOS 16.4. Fehlt der Eintrag, die App in Safari öffnen.',
  },
  'ios-other': { ...IPHONE, browser: 'anderer Browser', steps: ['Die App in Safari öffnen.', ...SAFARI_STEPS] },
  'android-chrome': {
    ...ANDROID,
    browser: 'Chrome',
    steps: [
      'Oben rechts das Menü ⋮ öffnen.',
      '„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.',
      'Mit „Installieren“ bestätigen.',
    ],
  },
  'android-samsung': {
    ...ANDROID,
    browser: 'Samsung Internet',
    steps: [
      'Unten rechts das Menü ≡ öffnen.',
      '„Seite hinzufügen zu“ und dann „Startbildschirm“ wählen.',
      'Mit „Hinzufügen“ bestätigen.',
    ],
  },
  'android-firefox': {
    ...ANDROID,
    browser: 'Firefox',
    steps: ['Das Menü ⋮ öffnen.', '„Installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.', 'Die Nachfrage bestätigen.'],
  },
  'android-other': {
    ...ANDROID,
    browser: 'anderer Browser',
    steps: [
      'Das Browser-Menü öffnen (⋮ oben rechts bzw. ≡ unten).',
      '„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.',
      'Mit „Installieren“ bzw. „Hinzufügen“ bestätigen.',
    ],
  },
  'desktop-chrome': {
    ...COMPUTER,
    browser: 'Chrome',
    steps: [
      'Rechts in der Adressleiste auf das Installieren-Symbol {install} klicken.',
      'Alternativ im Menü ⋮ „Streamen, speichern und teilen“ öffnen und dort „SHK-Assistant installieren“ wählen.',
    ],
  },
  'desktop-edge': {
    ...COMPUTER,
    browser: 'Edge',
    steps: [
      'Rechts in der Adressleiste auf das Installieren-Symbol {install} klicken.',
      'Alternativ im Menü … „Apps“ öffnen und dort „Diese Website als App installieren“ wählen.',
    ],
  },
  'desktop-safari': {
    title: 'Mac',
    icon: AppleIcon,
    browser: 'Safari',
    steps: ['In der Menüleiste „Ablage“ und dann „Zum Dock hinzufügen“ wählen.', 'Mit „Hinzufügen“ bestätigen.'],
    note: 'Geht ab macOS Sonoma (14).',
  },
  'desktop-other': {
    ...COMPUTER,
    browser: 'anderer Browser',
    steps: [
      'Die App in Chrome oder Edge öffnen.',
      'Dort rechts in der Adressleiste auf das Installieren-Symbol {install} klicken.',
    ],
    note: 'Firefox und manche andere Browser können Web-Apps auf dem Computer nicht installieren.',
  },
}

/**
 * Menü-Symbole (⋮, …, ≡) und Platzhalter für Symbole ({share}, {install}), die in den Schritten als kleine
 * Taste erscheinen, und Menüeinträge in „…“, die fett erscheinen
 */
const MENU_PARTS = /([⋮…≡]|„[^“]+“|\{share\}|\{install\})/

/** Symbole für die Platzhalter in den Schritten */
const STEP_ICONS: Record<string, { icon: (props: IconProps) => ReactNode; label: string }> = {
  '{share}': { icon: IosShareIcon, label: 'Teilen' },
  '{install}': { icon: InstallAppIcon, label: 'Installieren' },
}

const keyClass =
  'mx-0.5 inline-flex min-h-7 items-center justify-center rounded-lg border border-line bg-raised align-middle font-sans leading-none font-bold shadow-sm'

/** Schritt mit Menü-Symbolen als Taste wie im Browser und fetten Menüeinträgen */
function StepText({ step }: { step: string }) {
  return step.split(MENU_PARTS).map((part, index) => {
    if (index % 2 === 0) return part
    const stepIcon = STEP_ICONS[part]
    if (stepIcon) {
      const Icon = stepIcon.icon
      return (
        <kbd key={index} aria-label={stepIcon.label} className={`${keyClass} size-7`}>
          <Icon className="size-5" />
        </kbd>
      )
    }
    // Menüeintrag: nur fett statt als Taste, damit die Anleitung ruhig bleibt
    if (part.startsWith('„')) {
      return (
        <strong key={index} className="font-bold text-ink">
          {part.slice(1, -1)}
        </strong>
      )
    }
    return (
      <kbd key={index} className={`${keyClass} min-w-7 px-1.5 text-lg`}>
        {part}
      </kbd>
    )
  })
}

/** Überschrift einer Anleitung mit Logo des Geräts und dem Browser klein dahinter */
export function InstallGuideTitle({ guide, prefix, className = '' }: { guide: GuideId; prefix?: string; className?: string }) {
  const { title, browser, icon: Icon } = INSTALL_GUIDES[guide]
  return (
    <h3 className={`flex items-center gap-2 font-semibold ${className}`}>
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
        <Icon className="size-6" />
      </span>
      <span>
        {prefix}
        {title}
        <span className="ml-2 text-base font-normal text-muted">{browser}</span>
      </span>
    </h3>
  )
}

export function InstallGuide({ guide }: { guide: GuideId }) {
  const { steps, note } = INSTALL_GUIDES[guide]
  return (
    <>
      <ol className="mt-2 list-decimal space-y-2 pl-6">
        {steps.map((step) => (
          <li key={step}>
            <StepText step={step} />
          </li>
        ))}
      </ol>
      {note && <p className="mt-2 text-base text-muted">{note}</p>}
    </>
  )
}

/** Anleitung für Gerät und Browser des Nutzers; ohne Browser (Tests) Chrome auf dem Computer */
export function currentGuide(): GuideId {
  return typeof navigator === 'undefined' ? 'desktop-chrome' : detectGuide(navigator.userAgent, navigator.maxTouchPoints)
}
