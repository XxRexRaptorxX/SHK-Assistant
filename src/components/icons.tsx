import type { ReactNode, SVGProps } from 'react'

// Eigene, schlichte Strich-Icons (24×24), damit keine Icon-Bibliothek nötig ist.

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>

function Icon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

export function PencilIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 3ZM14.5 7.5l3 3" />
    </Icon>
  )
}

export function TrashIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </Icon>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  )
}

export function LocationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </Icon>
  )
}

export function HomeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 11 12 3l9 8M5 9.5V21h5v-6h4v6h5V9.5" />
    </Icon>
  )
}

export function CalculatorIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <rect x="7" y="5" width="10" height="4" />
      <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" strokeWidth={2.75} />
    </Icon>
  )
}

export function ConvertIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 8h15l-4-4M20 16H5l4 4" />
    </Icon>
  )
}

export function ChecklistIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5" />
    </Icon>
  )
}

export function BookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z" />
    </Icon>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-5-5" />
    </Icon>
  )
}

export function FilterIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 5h18l-7 8.5V19l-4 2v-7.5z" />
    </Icon>
  )
}

export function KeyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2.5 2.5" />
    </Icon>
  )
}

/** Tasse mit rotem Herz wie bei Ko-fi (eigene Zeichnung, Herz in der Ko-fi-Farbe) */
export function KofiIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 8h13v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path
        d="M9.5 16s-3.2-1.9-3.2-3.9c0-1.1.8-1.9 1.8-1.9.6 0 1.1.3 1.4.8.3-.5.8-.8 1.4-.8 1 0 1.8.8 1.8 1.9 0 2-3.2 3.9-3.2 3.9z"
        fill="#ff5e5b"
        stroke="none"
      />
    </Icon>
  )
}

export function NewsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4" />
    </Icon>
  )
}

/** Wurzel aus x: Formeln */
export function FormulaIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 13H5l3.5 7L13 4h8.5" />
      <path d="m14.5 9 5 6M19.5 9l-5 6" />
    </Icon>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m15 5-7 7 7 7" />
    </Icon>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m9 5 7 7-7 7" />
    </Icon>
  )
}

export function ChevronUpIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 15 7-7 7 7" />
    </Icon>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 9 7 7 7-7" />
    </Icon>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}

export function MinusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
    </Icon>
  )
}

/** Bruchschreibweise: Zähler über Nenner */
export function FractionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="3" width="6" height="5" rx="1" />
      <path d="M5 12h14" />
      <rect x="9" y="16" width="6" height="5" rx="1" />
    </Icon>
  )
}

/** Lineare Schreibweise: a / b in einer Zeile */
export function LinearIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="9" width="5.5" height="6" rx="1" />
      <path d="M10 18 14 6" />
      <rect x="16" y="9" width="5.5" height="6" rx="1" />
    </Icon>
  )
}

/** Briefumschlag: Kontakt per E-Mail */
export function MailIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 7 8.5-7" />
    </Icon>
  )
}

/** Gabelschlüssel und Schraubendreher gekreuzt: Tools (Werkzeug zum Einstellen) */
export function ToolsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11.9 9.8 3.1 18.7a1.6 1.6 0 0 0 2.2 2.2l8.9-8.8a4.5 4.5 0 0 0 6-5.6l-2.1 2.1-2.7-2.7 2.1-2.1a4.5 4.5 0 0 0-5.6 6Z" />
      <path d="M3.5 3.5l7 7M12.6 15.2l2.6-2.6 5.8 5.8a1.8 1.8 0 0 1-2.6 2.6Z" />
    </Icon>
  )
}

/** Rechenweg: Gleichheitszeichen und ein Bruch mit Zahlen (½) */
export function WorkingIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 10h6M2.5 14h6M12 12h9.5" />
      <path d="M15.5 4.5 17 3.5v5" />
      <path d="M15 16.3a1.8 1.8 0 1 1 3.2 1.1L15 21h3.6" />
    </Icon>
  )
}

/** Ergebnis ohne Rechenweg: großes Gleichheitszeichen */
export function EqualsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 9h14M5 15h14" />
    </Icon>
  )
}

export function StarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m12 3 2.8 5.9 6.2.7-4.6 4.3 1.3 6.2L12 17l-5.7 3.1 1.3-6.2L3 9.6l6.2-.7z" />
    </Icon>
  )
}

export function EraserIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m7 20-4-4a1.5 1.5 0 0 1 0-2.1l9.9-9.9a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L12 20Z" />
      <path d="m8.5 9.5 6 6M12 20h9" />
    </Icon>
  )
}

export function ShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" />
    </Icon>
  )
}

export function EyeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  )
}

/** Durchgestrichenes Auge: ausgeblendet */
export function EyeOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M3 3l18 18" />
    </Icon>
  )
}

export function SunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Icon>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />
    </Icon>
  )
}

/** Halb gefüllter Kreis: "wie System" */
export function SystemThemeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
    </Icon>
  )
}

export function GearIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </Icon>
  )
}

/** Lupe mit Ausrufezeichen: Störung suchen */
export function FaultSearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="10.5" cy="10.5" r="7.5" />
      <path d="m21 21-5.2-5.2M10.5 6.8v4.4M10.5 14.2h.01" />
    </Icon>
  )
}

export function WarningIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3 2 21h20zM12 10v5M12 18h.01" />
    </Icon>
  )
}

/** Stoppuhr: Zifferblatt mit Zeiger und Drücker oben */
export function InfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </Icon>
  )
}

export function StopwatchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="14" r="7" />
      <path d="M12 14V10.5M10 3h4M12 3v4M18.5 6.5l1.5-1.5" />
    </Icon>
  )
}

/** Ansicht zurücksetzen: Rahmenecken mit Mittelpunkt */
export function ResetViewIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
      <circle cx="12" cy="12" r="2.5" />
    </Icon>
  )
}

/** Isometrisches Raster: Raute mit Linien in den drei Rasterrichtungen */
export function IsoGridIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M12 3v18M4 7.5l16 9M20 7.5l-16 9" strokeWidth={1.25} />
    </Icon>
  )
}

/** Versatzdreieck: rechtwinkliges Dreieck mit Schraffur */
export function OffsetTriangleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20h16L4 6Z" />
      <path d="M8 20V9.5M12 20v-7M16 20v-3.5" strokeWidth={1.25} />
    </Icon>
  )
}

/** Teilen auf iPhone und iPad: offenes Quadrat mit Pfeil nach oben */
export function IosShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 9H6.5a1.5 1.5 0 0 0-1.5 1.5v9A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 17.5 9h-2" />
      <path d="M12 14V3M8.5 6.5 12 3l3.5 3.5" />
    </Icon>
  )
}

/** App installieren im Browser: Bildschirm mit Pfeil nach unten */
export function InstallAppIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 4H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
      <path d="M8 20h8M12 16v4M17 3v7M14 7l3 3 3-3" />
    </Icon>
  )
}

/** Apfel: iPhone und iPad (gefüllt) */
export function AppleIcon(props: IconProps) {
  return (
    <Icon fill="currentColor" stroke="none" {...props}>
      <path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.8-2.3.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.8Z" />
      <path d="M14.1 5.9c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.7-1 2.8 1 .1 2.1-.5 2.7-1.3Z" />
    </Icon>
  )
}

/** Roboterkopf mit Antennen: Android */
export function AndroidIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 18.5a8.5 8.5 0 0 1 17 0Z" />
      <path d="M7.2 11.2 5.5 8.3M16.8 11.2l1.7-2.9M8.5 15h.01M15.5 15h.01" strokeWidth={2.5} />
    </Icon>
  )
}

/** Bildschirm auf Fuß: Computer */
export function ComputerIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Icon>
  )
}

/** Bezeichnungen: Etikett mit Loch */
export function LabelIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 12V4h8l10 10-7 7Z" />
      <circle cx="7.5" cy="8.5" r="1.5" />
    </Icon>
  )
}
