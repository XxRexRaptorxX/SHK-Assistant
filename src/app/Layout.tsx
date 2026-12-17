import { useLayoutEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { CompanyLogoLink } from '../components/CompanyLogo'
import { ShareButton } from '../components/ShareButton'
import { TechBackdrop } from '../components/TechBackdrop'
import { isInternalEdition } from '../config/edition'
import { ShakeToReport } from '../feedback/ShakeToReport'
import { useFavoriteIds } from '../favorites/favoritesStore'
import { DisclaimerGate } from '../modules/legal/DisclaimerDialog'
import { observeFractionNotation } from '../lib/fractionNotation'
import { InstallHint } from '../settings/InstallHint'
import { useSettings } from '../settings/settings'
import { useApplyTheme } from '../theme/useTheme'
import { visibleBottomNavModules } from './bottomNav'
import { modules, type AppModule } from './modules'
import { ScrollMemory } from './ScrollMemory'

const iconButton =
  'flex size-12 items-center justify-center rounded-full text-bar-ink hover:bg-bar-active active:bg-bar-active'
const iconButtonActive = 'bg-bar-active text-bar-active-ink'

function HeaderLink({ module }: { module: AppModule }) {
  const Icon = module.icon
  return (
    <NavLink
      to={module.path}
      aria-label={module.title}
      title={module.title}
      className={({ isActive }) => `${iconButton} ${isActive ? iconButtonActive : ''}`}
    >
      <Icon className="size-7" />
    </NavLink>
  )
}

function Header() {
  return (
    <header className="sticky top-0 z-10 border-b-[3px] border-bar-stripe bg-bar bg-linear-to-r from-bar-from via-bar-via to-bar-to pt-[env(safe-area-inset-top)] text-bar-ink shadow-lg shadow-black/30 print:hidden">
      <div className="mx-auto grid h-16 max-w-3xl grid-cols-[auto_1fr_auto] items-center gap-1 px-1 min-[360px]:px-2">
        <Link
          to="/"
          className="flex min-h-12 items-center gap-1.5 rounded-xl px-1 font-bold whitespace-nowrap"
        >
          {/* App-Symbol erst ab etwas breiteren Bildschirmen, damit Name und Knöpfe in die Zeile passen */}
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="hidden size-9 shrink-0 min-[430px]:block" />
          {/* "Beta" unter dem Namen, damit die Kopfzeile auch auf 320 px passt */}
          <span className="flex flex-col leading-tight">
            {/* Wortmarke wie im Style-Guide: „SHK-“ extra fett, „Assistant“ etwas leichter */}
            <span className="text-base min-[400px]:text-lg sm:text-xl">
              <span className="font-extrabold">SHK-</span>
              <span className="font-semibold">Assistant</span>
            </span>
            {isInternalEdition && (
              <span className="text-[0.65rem] leading-3 font-bold tracking-wider text-bar-muted uppercase">Beta</span>
            )}
          </span>
        </Link>
        {/* Firmenlogo mittig im freien Raum zwischen Name und Knöpfen, auf Handys nicht in der Kopfzeile */}
        <div className="flex min-w-0 justify-center">
          <CompanyLogoLink
            className="hidden min-h-12 min-w-0 items-center rounded-xl px-1 sm:flex"
            imageClassName="max-h-10 w-auto max-w-full object-contain"
          />
        </div>
        <nav aria-label="Werkzeuge" className="flex shrink-0 items-center">
          <HeaderLink module={modules.search} />
          <HeaderLink module={modules.favorites} />
          <ShareButton className={iconButton} />
          <HeaderLink module={modules.settings} />
        </nav>
      </div>
    </header>
  )
}

/** Schwebende Leiste mit runden Ecken; der aktive Reiter ist als Fläche in Akzentfarbe hervorgehoben */
function BottomNav() {
  const hasFavorites = useFavoriteIds().size > 0
  // Inhalt und Reihenfolge aus den Einstellungen
  const { bottomNav } = useSettings()
  const bottomItems = visibleBottomNavModules(hasFavorites, bottomNav)
  // Nur der genaueste Reiter leuchtet: Auf dem Stundenzettel also nicht zusätzlich „Tools“
  const { pathname } = useLocation()
  const activePath = bottomItems
    .map((item) => item.path)
    .filter((path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)))
    .sort((a, b) => b.length - a.length)[0]
  // Nur „Favoriten“ gewählt und noch nichts gemerkt: keine leere Leiste
  if (bottomItems.length === 0) return null
  return (
    <nav
      aria-label="Module"
      className="fixed inset-x-1.5 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-10 print:hidden"
    >
      {/* Breite nach Text statt gleicher Spalten, damit auch „Stundenzettel“ auf schmalen Handys ganz zu lesen ist */}
      <ul className={`mx-auto flex max-w-xl rounded-full border border-edge bg-surface/90 p-1 shadow-xl shadow-black/25 backdrop-blur-md`}>
        {bottomItems.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.path} className="min-w-0 flex-auto">
              <Link
                to={item.path}
                aria-current={item.path === activePath ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[0.5625rem] font-semibold tracking-tighter min-[360px]:text-[0.625rem] min-[400px]:text-xs min-[400px]:tracking-normal ${
                  item.path === activePath ? 'bg-raised text-accent' : 'text-ink'
                }`}
              >
                <Icon className="size-6" />
                <span className="max-w-full truncate">{item.navTitle ?? item.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Brüche überall in der gewählten Schreibweise („½″“ oder „1/2″“), auch in Dialogen außerhalb des Layouts */
function useFractionNotation() {
  const { fractionStyle } = useSettings()
  useLayoutEffect(() => observeFractionNotation(document.body, fractionStyle), [fractionStyle])
}

export function Layout() {
  useApplyTheme()
  useFractionNotation()
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollMemory />
      <TechBackdrop />
      <Header />
      {/* Seiten mit dem Marker page-fill dürfen die volle Höhe bis zur unteren Leiste nutzen */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-32 has-[>.page-fill]:flex has-[>.page-fill]:flex-col print:p-0">
        <Outlet />
      </main>
      <BottomNav />
      <ShakeToReport />
      <DisclaimerGate />
      <InstallHint />
    </div>
  )
}
