import type { ComponentType } from 'react'
import {
  BookIcon,
  CalculatorIcon,
  ChecklistIcon,
  ClockIcon,
  ConvertIcon,
  FaultSearchIcon,
  FormulaIcon,
  GearIcon,
  KeyIcon,
  NewsIcon,
  SearchIcon,
  StarIcon,
  ToolsIcon,
  type IconProps,
} from '../components/icons'
import { isInternalEdition } from '../config/edition'

export interface AppModule {
  path: string
  title: string
  description: string
  /** Kürzerer Name für die untere Leiste, falls title dort nicht passt */
  navTitle?: string
  icon: ComponentType<IconProps>
}

// Module der App (Phase 1). Routen, Navigation und Startseite lesen von hier.
export const modules = {
  tools: {
    path: '/tools',
    title: 'Tools',
    description: 'Praktische Praxishelfer',
    icon: ToolsIcon,
  },
  formulas: {
    path: '/formeln',
    title: 'Formeln',
    description: 'Formelsammlung mit Rechner',
    icon: FormulaIcon,
  },
  converter: {
    path: '/umrechner',
    title: 'Umrechner',
    description: 'Einheiten umrechnen',
    icon: ConvertIcon,
  },
  checklists: {
    path: '/checklisten',
    title: 'Checklisten',
    description: 'Wartung und Prüfungen abhaken',
    icon: ChecklistIcon,
  },
  lexicon: {
    path: '/lexikon',
    title: 'Lexikon',
    description: 'Bauteile und Begriffe',
    icon: BookIcon,
  },
  errorCodes: {
    path: '/fehlercodes',
    title: 'Fehlerfinder',
    description: 'Fehlercodes je Gerät nachschlagen',
    icon: FaultSearchIcon,
  },
  calculator: {
    path: '/rechner',
    title: 'Taschenrechner',
    navTitle: 'Rechner',
    description: 'Standard, Wissenschaft, Grafik',
    icon: CalculatorIcon,
  },
  news: {
    path: '/news',
    title: 'News',
    description: 'Branchen-News, täglich aktualisiert',
    icon: NewsIcon,
  },
  expert: {
    path: '/fachmann',
    title: 'Zugriffscodes',
    description: 'Codes für die Fachmann-Ebenen',
    icon: KeyIcon,
  },
  favorites: {
    path: '/favoriten',
    title: 'Favoriten',
    description: 'Gemerkte Einträge',
    icon: StarIcon,
  },
  search: {
    path: '/suche',
    title: 'Suche',
    description: 'In allen Modulen suchen',
    icon: SearchIcon,
  },
  settings: {
    path: '/einstellungen',
    title: 'Einstellungen',
    description: 'Darstellung, Umrechner, App installieren',
    icon: GearIcon,
  },
} satisfies Record<string, AppModule>

/** Einzelnes Tool mit eigenem Platz in der unteren Leiste; kein eigenes Modul, die Adresse ist die des Tools „tool.stundenzettel“ */
export const workHoursNavItem: AppModule = {
  path: `${modules.tools.path}/stundenzettel`,
  title: 'Stundenzettel',
  navTitle: 'Arbeitszeit',
  description: 'Arbeitsstunden je Bauvorhaben notieren',
  icon: ClockIcon,
}

/** Untere Navigationsleiste (neben "Start") */
export const bottomNavModules: AppModule[] = [
  workHoursNavItem,
  modules.tools,
  modules.formulas,
  modules.converter,
  modules.calculator,
  modules.lexicon,
  modules.favorites,
]

/** Sichtbare Module der unteren Leiste: Favoriten erst, wenn etwas gemerkt ist */
export function visibleBottomNavModules(hasFavorites: boolean): AppModule[] {
  return hasFavorites ? bottomNavModules : bottomNavModules.filter((module) => module !== modules.favorites)
}

/** Kacheln auf der Startseite */
export const homeTileModules: AppModule[] = [
  modules.tools,
  // Alle Codesätze sind intern: in der öffentlichen Edition gibt es den Bereich nicht
  ...(isInternalEdition ? [modules.errorCodes] : []),
  modules.formulas,
  modules.converter,
  modules.calculator,
  modules.checklists,
  modules.lexicon,
  modules.news,
  modules.expert,
  modules.favorites,
]
