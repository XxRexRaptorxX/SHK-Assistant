import type { ReactNode } from 'react'
import { AndroidIcon, AppleIcon, ComputerIcon, InstallAppIcon, IosShareIcon, type IconProps } from '../components/icons'
import { detectPlatform, type Platform } from './install'

/** Schritte zum Installieren je Gerät (Einstellungen und Installations-Hinweis) */
export const INSTALL_GUIDES: Record<Platform, { title: string; icon: (props: IconProps) => ReactNode; steps: string[] }> = {
  ios: {
    title: 'iPhone und iPad',
    icon: AppleIcon,
    steps: [
      'Die App in Safari öffnen.',
      'Unten (iPad: oben) auf das Teilen-Symbol {share} tippen.',
      '„Zum Home-Bildschirm“ wählen und mit „Hinzufügen“ bestätigen.',
    ],
  },
  android: {
    title: 'Android',
    icon: AndroidIcon,
    steps: [
      'Das Browser-Menü öffnen (⋮ oben rechts bzw. ≡ unten).',
      '„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.',
      'Mit „Installieren“ bzw. „Hinzufügen“ bestätigen.',
    ],
  },
  desktop: {
    title: 'Computer',
    icon: ComputerIcon,
    steps: [
      'Rechts in der Adressleiste auf das Installieren-Symbol {install} klicken.',
      'Alternativ im Menü (⋮ bzw. …) „App installieren“ wählen.',
    ],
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

/** Überschrift einer Anleitung mit Logo des Geräts */
export function InstallGuideTitle({ platform, prefix, className = '' }: { platform: Platform; prefix?: string; className?: string }) {
  const { title, icon: Icon } = INSTALL_GUIDES[platform]
  return (
    <h3 className={`flex items-center gap-2 font-semibold ${className}`}>
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
        <Icon className="size-6" />
      </span>
      <span>
        {prefix}
        {title}
      </span>
    </h3>
  )
}

export function InstallGuide({ platform }: { platform: Platform }) {
  const guide = INSTALL_GUIDES[platform]
  return (
    <ol className="mt-2 list-decimal space-y-2 pl-6">
      {guide.steps.map((step) => (
        <li key={step}>
          <StepText step={step} />
        </li>
      ))}
    </ol>
  )
}

/** Gerät des Nutzers; ohne Browser (Tests) „desktop“ */
export function currentPlatform(): Platform {
  return typeof navigator === 'undefined' ? 'desktop' : detectPlatform(navigator.userAgent, navigator.maxTouchPoints)
}
