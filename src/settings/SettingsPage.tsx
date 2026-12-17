import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { primaryButton, secondaryButton } from '../components/buttons'
import { VisibilitySettings } from '../hidden/VisibilitySettings'
import {
  EyeOffIcon,
  FormulaIcon,
  FractionIcon,
  KofiIcon,
  LabelIcon,
  LinearIcon,
  MailIcon,
  MoonIcon,
  SunIcon,
  SystemThemeIcon,
  ToolsIcon,
  WorkingIcon,
  type IconProps,
} from '../components/icons'
import { content } from '../content'
import { currentBugReportUrl } from '../feedback/bugReport'
import { requestMotionPermission } from '../feedback/shake'
import { isInternalEdition } from '../config/edition'
import { CONTACT_EMAIL, KOFI_URL } from '../config/links'
import { FRACTION_STYLES, type FractionStyle } from '../lib/fractions'
import { usePageTitle } from '../lib/usePageTitle'
import { THEME_LABELS, THEME_PREFERENCES, type ThemePreference } from '../theme/theme'
import { useTheme } from '../theme/useTheme'
import { promptInstall, useInstallState, type GuideId } from './install'
import { currentGuide, INSTALL_GUIDES, InstallGuide, InstallGuideTitle } from './InstallGuide'
import { updateSettings, useSettings } from './settings'
import { BottomNavSettings } from './BottomNavSettings'
import { CompanyLogoLink } from '../components/CompanyLogo'
import { pageTitle } from '../components/headings'
import { Slogan } from '../components/Slogan'
import { listCard } from '../components/surfaces'
import { LEGAL_PAGES } from '../modules/legal/legal'
import { formulaGroups, toolGroups } from '../lib/collapsedGroups'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 border-t-2 border-line pt-4 first-of-type:border-t-0 first-of-type:pt-0">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Gruppe zusammengehöriger Einstellungen: kleine Überschrift, darunter eine Karte mit Trennlinien */
function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-6 first:mt-0">
      <h3 className="mb-2 px-1 text-sm font-bold tracking-wider text-ink uppercase drop-shadow-md">{title}</h3>
      <div className={listCard}>{children}</div>
    </div>
  )
}

/** Icon in einer runden Kachel vor einer Einstellung */
function SettingIcon({ icon: Icon }: { icon: (props: IconProps) => ReactNode }) {
  return (
    <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center self-start rounded-xl bg-accent/15 text-accent">
      <Icon className="size-6" />
    </span>
  )
}

/** Kleine Marke mit dem Standardwert, damit er nicht im Erklärtext untergeht */
function DefaultHint({ children }: { children: ReactNode }) {
  return (
    <span className="mt-2 inline-block rounded-full bg-raised px-2.5 py-0.5 text-sm font-semibold text-muted">
      Standard: {children}
    </span>
  )
}

/** Großer Schalter (an/aus), mit Handschuhen bedienbar. Mit `icon` als Zeile in einer SettingsGroup. */
export function Switch({ label, description, defaultValue, icon, checked, onChange }: {
  label: string
  description?: string
  /** Standardwert, klein unter der Beschreibung */
  defaultValue?: string
  /** Zeile in einer SettingsGroup statt eigener Karte */
  icon?: (props: IconProps) => ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-4 text-left ${
        icon ? 'min-h-20 px-4 py-4 transition-colors active:bg-raised' : 'justify-between rounded-2xl border border-edge bg-surface p-4'
      }`}
    >
      {icon && <SettingIcon icon={icon} />}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {description && <span className="mt-1 block text-base text-muted">{description}</span>}
        {defaultValue && <DefaultHint>{defaultValue}</DefaultHint>}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border-2 transition-colors ${
          checked ? 'border-accent bg-accent' : 'border-line bg-page'
        }`}
      >
        <span
          className={`inline-block size-6 rounded-full transition-transform ${
            checked ? 'translate-x-8 bg-accent-ink' : 'translate-x-1 bg-line'
          }`}
        />
      </span>
    </button>
  )
}

const THEME_ICONS = { system: SystemThemeIcon, light: SunIcon, dark: MoonIcon }

function ThemeChoice({ value, onChange }: { value: ThemePreference; onChange: (value: ThemePreference) => void }) {
  return (
    <div role="radiogroup" aria-label="Darstellung" className="grid grid-cols-3 gap-2">
      {THEME_PREFERENCES.map((option) => {
        const Icon = THEME_ICONS[option]
        const selected = option === value
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-semibold ${
              selected ? 'border-accent bg-accent text-accent-ink' : 'border-edge bg-surface'
            }`}
          >
            <Icon className="size-7" />
            {THEME_LABELS[option]}
          </button>
        )
      })}
    </div>
  )
}

interface ChoiceOption<T extends string> {
  value: T
  /** Großes Beispiel über der Beschriftung */
  example: ReactNode
  label: string
}

/** Einstellung mit zwei oder mehr Schreibweisen: Icon, Titel und Erklärung, darunter große Auswahlfelder */
function ChoiceSetting<T extends string>({ icon, title, description, defaultValue, options, value, onChange, keepFractions }: {
  icon: (props: IconProps) => ReactNode
  title: string
  description: string
  defaultValue: string
  options: ChoiceOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Bereich nicht umschreiben, damit alle Beispiele sichtbar bleiben */
  keepFractions?: boolean
}) {
  return (
    <div data-keep-fractions={keepFractions || undefined} className="px-4 py-4">
      <div className="flex items-center gap-4">
        <SettingIcon icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="mt-1 block text-base text-muted">{description}</span>
        </span>
      </div>
      <div
        role="radiogroup"
        aria-label={title}
        className="mt-3 grid grid-cols-2 gap-1 rounded-2xl border border-edge bg-page/80 p-1"
      >
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`flex min-h-16 flex-col items-center justify-center rounded-xl font-semibold transition-colors ${
                selected ? 'bg-accent text-accent-ink shadow-md' : 'text-muted'
              }`}
            >
              <span className="flex h-9 items-center text-2xl leading-tight">{option.example}</span>
              {option.label}
            </button>
          )
        })}
      </div>
      <DefaultHint>{defaultValue}</DefaultHint>
    </div>
  )
}

const FRACTION_OPTIONS: Record<FractionStyle, { example: string; label: string }> = {
  unicode: { example: '1 ½″', label: 'Bruchzeichen' },
  ascii: { example: '1 1/2″', label: 'Schrägstrich' },
}

/** Schreibweise von Brüchen in Maßen und Anteilen */
function FractionChoice({ value, onChange }: { value: FractionStyle; onChange: (value: FractionStyle) => void }) {
  return (
    <ChoiceSetting
      keepFractions
      icon={FractionIcon}
      title="Bruchdarstellung"
      description="Gilt in der ganzen App für Maße und Anteile."
      defaultValue="Bruchzeichen"
      options={FRACTION_STYLES.map((option) => ({ value: option, ...FRACTION_OPTIONS[option] }))}
      value={value}
      onChange={onChange}
    />
  )
}

/** Kleiner gestapelter Bruch a über b als Beispiel */
function StackedExample() {
  return (
    <span aria-hidden="true" className="inline-flex flex-col items-center text-base leading-none">
      <span>a</span>
      <span className="my-0.5 h-0.5 w-5 rounded-full bg-current" />
      <span>b</span>
    </span>
  )
}

/** Schreibweise von Formeln: als Bruch oder in einer Zeile */
function FormulaStyleChoice({ linear, onChange }: { linear: boolean; onChange: (linear: boolean) => void }) {
  return (
    <ChoiceSetting
      icon={LinearIcon}
      title="Formeldarstellung"
      description="Gilt für alle Formeln. Umschalten geht auch direkt in der Formelzeile."
      defaultValue="Bruch"
      options={[
        { value: 'fraction', example: <StackedExample />, label: 'Bruch' },
        { value: 'linear', example: 'a / b', label: 'Einzeilig' },
      ]}
      value={linear ? 'linear' : 'fraction'}
      onChange={(style) => onChange(style === 'linear')}
    />
  )
}

function InstallSection() {
  const { installed, canPrompt } = useInstallState()
  const guide = currentGuide()
  const others = (Object.keys(INSTALL_GUIDES) as GuideId[]).filter((other) => other !== guide)

  if (installed) {
    return <p className="font-semibold">✓ Die App ist auf diesem Gerät installiert und funktioniert auch ohne Internet.</p>
  }
  return (
    <>
      <p className="text-base text-muted">
        Installiert startet die App wie eine normale App vom Startbildschirm, ohne Browserleiste, und
        funktioniert auch ohne Internet.
      </p>
      {canPrompt && (
        <button type="button" className={`${primaryButton} mt-3 w-full`} onClick={() => void promptInstall()}>
          App installieren
        </button>
      )}
      <InstallGuideTitle guide={guide} className="mt-4" />
      <InstallGuide guide={guide} />
      <details className="mt-4">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold">Anleitung für andere Geräte und Browser</summary>
        {others.map((other) => (
          <div key={other} className="mt-2">
            <InstallGuideTitle guide={other} className="mt-3" />
            <InstallGuide guide={other} />
          </div>
        ))}
      </details>
    </>
  )
}

function BugReportSection({ shakeToReport }: { shakeToReport: boolean }) {
  const [denied, setDenied] = useState(false)

  const toggleShake = async (enable: boolean) => {
    setDenied(false)
    // iPhone/iPad: Zugriff auf den Bewegungssensor beim Einschalten erfragen
    if (enable && !(await requestMotionPermission())) {
      setDenied(true)
      return
    }
    updateSettings({ shakeToReport: enable })
  }

  return (
    <>
      <p className="text-base text-muted">
        Etwas funktioniert nicht oder ein Inhalt ist falsch? Melde es als Issue auf GitHub.
      </p>
      <a
        href={currentBugReportUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className={`${primaryButton} mt-3 w-full`}
      >
        Fehler melden
      </a>
      <div className="mt-3">
        <Switch
          label="Schütteln zum Melden"
          description="Handy kräftig hin und her schütteln öffnet „Fehler melden“."
          checked={shakeToReport}
          onChange={(enable) => void toggleShake(enable)}
        />
      </div>
      {denied && (
        <p role="alert" className="mt-2 rounded-xl bg-warn p-2 font-semibold text-warn-ink">
          Zugriff auf den Bewegungssensor wurde nicht erlaubt. Er lässt sich in den Einstellungen des
          Browsers wieder freigeben.
        </p>
      )}
    </>
  )
}

function AboutSection() {
  const counts: [string, number][] = [
    ['Formeln', content.formulas.length],
    ['Umrechner', content.converter.length],
    ['Checklisten', content.checklists.length],
    ['Lexikon-Einträge', content.lexicon.length],
    ...(isInternalEdition
      ? ([['Fehlercodes', content.errorCodeSets.reduce((sum, set) => sum + set.codeCount, 0)]] satisfies [string, number][])
      : []),
  ]
  return (
    <>
      <Slogan className="mb-4 text-center" />
      {/* Helle Fläche wie die Kopfzeile, damit das blaue Logo auch im dunklen Design gut sichtbar ist */}
      <CompanyLogoLink
        className="mx-auto mb-4 flex w-fit items-center rounded-2xl bg-bar px-4 py-2"
        imageClassName="h-14 w-auto"
      />
      {/* Block mittig, Bezeichnungen und Werte jeweils linksbündig untereinander */}
      <dl className="mx-auto grid w-fit grid-cols-[auto_auto] gap-x-4 gap-y-1 text-base">
        <dt className="font-semibold">Version</dt>
        <dd>{__APP_VERSION__}</dd>
        <dt className="font-semibold">Ausgabe</dt>
        <dd>{isInternalEdition ? 'Beta' : 'Öffentlich'}</dd>
        {counts.map(([label, count]) => (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      <a
        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('SHK-Assistant')}`}
        aria-label={`Kontakt per E-Mail an ${CONTACT_EMAIL}`}
        className={`${secondaryButton} mt-4 w-full`}
      >
        Kontakt
        <MailIcon className="size-7 text-accent" />
      </a>
      <a
        href={KOFI_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Entwicklung unterstützen auf Ko-fi"
        className={`${secondaryButton} mt-3 w-full`}
      >
        Entwicklung unterstützen
        <KofiIcon className="size-7 text-accent" />
      </a>
    </>
  )
}

export function SettingsPage() {
  usePageTitle('Einstellungen')
  const settings = useSettings()
  const { preference, setPreference } = useTheme()

  return (
    <>
      <h1 className={pageTitle}>Einstellungen</h1>
      <div className="mt-4">
        <Section title="Design">
          <ThemeChoice value={preference} onChange={setPreference} />
        </Section>
        <Section title="App auf den Startbildschirm">
          <InstallSection />
        </Section>
        <Section title="Grundeinstellungen">
          <SettingsGroup title="Schreibweise">
            <FractionChoice
              value={settings.fractionStyle}
              onChange={(fractionStyle) => updateSettings({ fractionStyle })}
            />
            <FormulaStyleChoice
              linear={settings.linearFormulas}
              onChange={(linearFormulas) => updateSettings({ linearFormulas })}
            />
          </SettingsGroup>
          <SettingsGroup title="Umrechner">
            <Switch
              icon={EyeOffIcon}
              label="Unübliche Einheiten ausblenden"
              description="Nur die gebräuchlichen Einheiten, z. B. ohne ft, psi oder µV."
              defaultValue="aus"
              checked={settings.hideRareUnits}
              onChange={(hideRareUnits) => updateSettings({ hideRareUnits })}
            />
            <Switch
              icon={LabelIcon}
              label="Einheitennamen anzeigen"
              description="Hinter jeder Einheit grau der volle Name, z. B. „hl Hektoliter“."
              defaultValue="an"
              checked={settings.showUnitNames}
              onChange={(showUnitNames) => updateSettings({ showUnitNames })}
            />
          </SettingsGroup>
          <SettingsGroup title="Rechner">
            <Switch
              icon={WorkingIcon}
              label="Rechenweg anzeigen"
              description="Zeigt im Ergebnis die Formel mit den eingesetzten Zahlen."
              defaultValue="aus"
              checked={settings.showWorking}
              onChange={(showWorking) => updateSettings({ showWorking })}
            />
          </SettingsGroup>
          <SettingsGroup title="Übersichten">
            <Switch
              icon={FormulaIcon}
              label="Formelkategorien einklappen"
              description="Nur die Kategorien zeigen, antippen klappt eine auf und das Gerät merkt es sich. Umschalten gilt wieder für alle. Beim Suchen und Filtern ist alles aufgeklappt."
              defaultValue="aus"
              checked={settings.collapseFormulaCategories}
              onChange={(collapseFormulaCategories) => {
                updateSettings({ collapseFormulaCategories })
                formulaGroups.resetCategories()
              }}
            />
            <Switch
              icon={ToolsIcon}
              label="Toolkategorien einklappen"
              description="Wie bei den Formeln, für die Übersicht der Tools."
              defaultValue="aus"
              checked={settings.collapseToolCategories}
              onChange={(collapseToolCategories) => {
                updateSettings({ collapseToolCategories })
                toolGroups.resetCategories()
              }}
            />
          </SettingsGroup>
        </Section>
        <Section title="Fußleiste">
          <BottomNavSettings stored={settings.bottomNav} onChange={(bottomNav) => updateSettings({ bottomNav })} />
        </Section>
        <Section title="Modus und Ausblenden">
          <VisibilitySettings />
        </Section>
        <Section title="Fehler melden">
          <BugReportSection shakeToReport={settings.shakeToReport} />
        </Section>
        <Section title="Über die App">
          <AboutSection />
        </Section>
        <Section title="Rechtliches">
          <ul className={listCard}>
            {LEGAL_PAGES.map((page) => (
              <li key={page.path}>
                <Link to={page.path} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 font-semibold">
                  {page.title}
                  <span aria-hidden="true" className="text-muted">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}
