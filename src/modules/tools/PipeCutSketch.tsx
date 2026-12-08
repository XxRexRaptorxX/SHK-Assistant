import { useId, type ReactNode } from 'react'

// Eigene, schematische Skizzen für den Rohrzuschnitt. Das Rohr ist in der Akzentfarbe gezeichnet und steckt bis zum
// Anschlag im Fitting; Fittings sind grau, Mittellinien gestrichelt.

const ACCENT = 'var(--color-accent)'
const CENTER = { fill: 'none', stroke: 'currentColor', strokeWidth: 0.8, strokeDasharray: '5 2 1 2' } as const
/** Wandstärke der Fittingkörper in der Skizze */
const BODY_WIDTH_SMALL = 13
/** Umrisslinie der Fittingkörper, wie bei Muffen und Übergängen (PART) */
const OUTLINE = 1.2

type Point = readonly [number, number]

/** Ein Schenkel des Fittingkörpers als Linienzug mit Breite; open: Enden, die frei liegen und eine Stirnkante bekommen */
interface BodySegment {
  points: readonly Point[]
  width: number
  open?: readonly [boolean, boolean]
  /** Pressende mit Sicke (Verbreiterung am Ende), wie bei den Muffen */
  beads?: readonly [boolean, boolean]
}

/** Sicke am Ende eines Schenkels: kurzes, breiteres Stück (Länge und Überstand wachsen mit der Breite) */
function beadSegment(end: Point, next: Point, width: number): BodySegment {
  const size = width * 0.3
  const dx = next[0] - end[0]
  const dy = next[1] - end[1]
  const length = Math.hypot(dx, dy) || 1
  return { points: [end, [end[0] + (dx / length) * size, end[1] + (dy / length) * size]], width: width + size }
}

/** Fügt für jedes Pressende die Sicke als eigenes Stück hinzu, damit der Umriss außen um sie herumläuft */
const withBeads = (segments: readonly BodySegment[]): BodySegment[] =>
  segments.flatMap((segment) => {
    const { points, width, beads = [false, false] } = segment
    const last = points.length - 1
    return [
      segment,
      ...(beads[0] && last > 0 ? [beadSegment(points[0]!, points[1]!, width)] : []),
      ...(beads[1] && last > 0 ? [beadSegment(points[last]!, points[last - 1]!, width)] : []),
    ]
  })

/** Endpunkt um die Umrissbreite verlängern, damit auch die Stirnkante eine Umrisslinie hat */
function extendEnd(end: Point, next: Point, by: number): Point {
  const dx = end[0] - next[0]
  const dy = end[1] - next[1]
  const length = Math.hypot(dx, dy) || 1
  return [end[0] + (dx / length) * by, end[1] + (dy / length) * by]
}

const pathOf = (points: readonly Point[]) => `M ${points.map(([x, y]) => `${x} ${y}`).join(' L ')}`

/**
 * Fittingkörper aus einem oder mehreren Schenkeln (Bogen, T-Stück, Winkel): halbdurchsichtig gefüllt mit Umrisslinie
 * außen herum. Die Umrisslinie ist ein breiterer Strich, aus dem eine Maske das Innere ausschneidet; so entstehen an
 * Knick und Abzweig keine Linien im Inneren.
 */
function FittingBody({ segments: given, join = 'round' }: { segments: readonly BodySegment[]; join?: 'round' | 'miter' }) {
  const id = `body${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const segments = withBeads(given)
  const outer = segments.map(({ points, width, open = [true, true] }) => {
    const all = [...points]
    if (open[0] && all.length > 1) all[0] = extendEnd(all[0]!, all[1]!, OUTLINE)
    if (open[1] && all.length > 1) all[all.length - 1] = extendEnd(all[all.length - 1]!, all[all.length - 2]!, OUTLINE)
    return { d: pathOf(all), width: width + 2 * OUTLINE }
  })
  const inner = segments.map(({ points, width }) => ({ d: pathOf(points), width }))
  return (
    <g fill="none" strokeLinejoin={join}>
      <mask id={id} maskUnits="userSpaceOnUse" x={-1000} y={-1000} width={3000} height={3000}>
        {outer.map(({ d, width }, index) => (
          <path key={`o${index}`} d={d} stroke="white" strokeWidth={width} strokeLinejoin={join} />
        ))}
        {inner.map(({ d, width }, index) => (
          <path key={`i${index}`} d={d} stroke="black" strokeWidth={width} strokeLinejoin={join} />
        ))}
      </mask>
      <g stroke="currentColor" opacity={0.32}>
        {inner.map(({ d, width }, index) => (
          <path key={index} d={d} strokeWidth={width} />
        ))}
      </g>
      <g stroke="currentColor" opacity={0.85} mask={`url(#${id})`}>
        {outer.map(({ d, width }, index) => (
          <path key={index} d={d} strokeWidth={width} />
        ))}
      </g>
    </g>
  )
}

/** Maßlinie mit Pfeilen und Beschriftung (waagrecht) */
function Dimension({ x1, x2, y, label, labelY }: { x1: number; x2: number; y: number; label: string; labelY: number }) {
  return (
    <g stroke="currentColor" strokeWidth={1}>
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <path d={`M ${x1} ${y} l 4 -2.5 v 5 z M ${x2} ${y} l -4 -2.5 v 5 z`} fill="currentColor" />
      <text x={(x1 + x2) / 2} y={labelY} textAnchor="middle" fontSize={11} fontWeight={700} stroke="none" fill="currentColor">
        {label}
      </text>
    </g>
  )
}

// ---------- Einzelnes Fitting (Maße nachschlagen) ----------

/** Welche Maße eine Fittingskizze bemaßt: Z-Maß, Einschubtiefe e, beide oder alles (Z, e und L) */
export type SketchMeasure = 'z' | 'e' | 'ze' | 'all'

const W = 120
const CX = 42
const CY = 38
const STOP = CX + 16
const BODY_END = CX + 32
const LEG = 28
const DIM_Y = 66
const L_Y = 86

/** Einsteckende: so lang wie der Schenkel plus Überstand, dünner als die Pressmuffe (Rohraußendurchmesser) */
const SPIGOT_LEG = LEG + 12

function leg(angle: number, length = LEG): [number, number] {
  // Bogen mit Ablenkung angle: Das Rohr kommt von rechts, der andere Schenkel zeigt um angle gedreht nach links oben
  const rad = (angle * Math.PI) / 180
  return [CX - Math.cos(rad) * length, CY - Math.sin(rad) * length]
}

/**
 * Skizze eines Bogens (mit Winkel): Fittingmitte bis Rohranschlag = Z, Rohranschlag bis Vorderkante = Einschubtiefe e,
 * Fittingmitte bis Vorderkante = L. Mit spigot ist der andere Schenkel ein glattes Einsteckende (Bogen i/a).
 */
export function FittingSketch({
  angle = 90,
  spigot = false,
  measure = 'z',
  className = '',
}: {
  angle?: number
  spigot?: boolean
  measure?: SketchMeasure
  className?: string
}) {
  const [x, y] = leg(angle, spigot ? SPIGOT_LEG : LEG)
  const [bendX, bendY] = leg(angle, 8)
  // Platz nach oben für das längere Einsteckende
  const top = spigot ? Math.min(4, Math.floor(y) - 4) : 4
  const height = (measure === 'all' ? 104 : 86) + (4 - top)
  const showZ = measure !== 'e'
  const showE = measure !== 'z'
  const bottom = measure === 'all' ? L_Y + 4 : DIM_Y + 4
  return (
    <svg viewBox={`8 ${top} ${W - 10} ${height - 4}`} className={className} aria-hidden="true" focusable="false">
      <FittingBody
        segments={
          spigot
            ? [
                // Stirnkante am Übergang Muffe → dünneres Einsteckende
                { points: [[bendX, bendY], [CX, CY], [BODY_END, CY]], width: BODY_WIDTH_SMALL, beads: [false, true] },
                { points: [[CX, CY], [x, y]], width: 9 },
              ]
            : [{ points: [[x, y], [CX, CY], [BODY_END, CY]], width: BODY_WIDTH_SMALL, beads: [true, true] }]
        }
      />
      <path d={`M ${x} ${y} L ${CX} ${CY} L ${W} ${CY}`} {...CENTER} />
      <line x1={STOP} y1={CY} x2={W - 2} y2={CY} stroke={ACCENT} strokeWidth={7} />
      <g stroke="currentColor" strokeWidth={1}>
        {showZ && <line x1={CX} y1={CY + 8} x2={CX} y2={bottom} />}
        <line x1={STOP} y1={CY + 6} x2={STOP} y2={DIM_Y + 4} />
        {showE && <line x1={BODY_END} y1={CY + 8} x2={BODY_END} y2={bottom} />}
      </g>
      {showZ && <Dimension x1={CX} x2={STOP} y={DIM_Y} label="Z" labelY={DIM_Y + 14} />}
      {showE && <Dimension x1={STOP} x2={BODY_END} y={DIM_Y} label="e" labelY={DIM_Y + 14} />}
      {measure === 'all' && <Dimension x1={CX} x2={BODY_END} y={L_Y} label="L" labelY={L_Y + 14} />}
    </svg>
  )
}

/** Senkrechte Maßlinie mit Pfeilen und Beschriftung rechts daneben */
function VerticalDimension({ x, y1, y2, label }: { x: number; y1: number; y2: number; label: string }) {
  return (
    <g stroke="currentColor" strokeWidth={1}>
      <line x1={x} y1={y1} x2={x} y2={y2} />
      <path d={`M ${x} ${y1} l -2.5 4 h 5 z M ${x} ${y2} l -2.5 -4 h 5 z`} fill="currentColor" />
      <text x={x + 4} y={(y1 + y2) / 2 + 4} fontSize={11} fontWeight={700} stroke="none" fill="currentColor">
        {label}
      </text>
    </g>
  )
}

/**
 * T-Stück mit allen drei Anschlüssen: d1 links, d2 Abzweig oben, d3 rechts. Bemaßt je Anschluss das Z-Maß
 * (Mitte bis Rohranschlag) und/oder die Einschubtiefe e (Rohranschlag bis Vorderkante).
 */
export function TeeSketch({ measure = 'z', className = '' }: { measure?: SketchMeasure; className?: string }) {
  const cx = 80
  const cy = 60
  const reach = 40
  const stop = 24
  const showZ = measure !== 'e'
  const showE = measure !== 'z'
  const dimY = cy + 24
  return (
    <svg viewBox="0 0 160 104" className={className} aria-hidden="true" focusable="false">
      <FittingBody
        segments={[
          { points: [[cx - reach, cy], [cx + reach, cy]], width: BODY_WIDTH_SMALL, beads: [true, true] },
          { points: [[cx, cy], [cx, cy - reach]], width: BODY_WIDTH_SMALL, open: [false, true], beads: [false, true] },
        ]}
      />
      <path d={`M ${cx - reach - 8} ${cy} L ${cx + reach + 8} ${cy} M ${cx} ${cy + 8} L ${cx} ${cy - reach - 8}`} {...CENTER} />
      {/* Rohre in allen drei Anschlüssen */}
      <g stroke={ACCENT} strokeWidth={7}>
        <line x1={2} y1={cy} x2={cx - stop} y2={cy} />
        <line x1={cx + stop} y1={cy} x2={158} y2={cy} />
        <line x1={cx} y1={cy - stop} x2={cx} y2={2} />
      </g>
      <g stroke="currentColor" strokeWidth={1}>
        {showZ && <line x1={cx} y1={cy + 8} x2={cx} y2={dimY + 4} />}
        <line x1={cx - stop} y1={cy + 6} x2={cx - stop} y2={dimY + 4} />
        <line x1={cx + stop} y1={cy + 6} x2={cx + stop} y2={dimY + 4} />
        {showE && <line x1={cx - reach} y1={cy + 8} x2={cx - reach} y2={dimY + 4} />}
        {showE && <line x1={cx + reach} y1={cy + 8} x2={cx + reach} y2={dimY + 4} />}
        <line x1={cx + 6} y1={cy - stop} x2={cx + 24} y2={cy - stop} />
        {showZ && <line x1={cx + 8} y1={cy} x2={cx + 24} y2={cy} />}
        {showE && <line x1={cx + 8} y1={cy - reach} x2={cx + 24} y2={cy - reach} />}
      </g>
      {showZ && (
        <>
          <Dimension x1={cx - stop} x2={cx} y={dimY} label="Z1" labelY={dimY + 14} />
          <Dimension x1={cx} x2={cx + stop} y={dimY} label="Z3" labelY={dimY + 14} />
          <VerticalDimension x={cx + 20} y1={cy - stop} y2={cy} label="Z2" />
        </>
      )}
      {showE && (
        <>
          <Dimension x1={cx - reach} x2={cx - stop} y={dimY} label="e1" labelY={dimY + 14} />
          <Dimension x1={cx + stop} x2={cx + reach} y={dimY} label="e3" labelY={dimY + 14} />
          <VerticalDimension x={cx + 20} y1={cy - reach} y2={cy - stop} label="e2" />
        </>
      )}
      <g fontSize={11} fontWeight={700} fill="currentColor">
        <text x={6} y={cy - 9}>d1</text>
        <text x={154} y={cy - 9} textAnchor="end">d3</text>
        <text x={cx - 7} y={12} textAnchor="end">d2</text>
      </g>
    </svg>
  )
}

// ---------- Weitere Fittings (Muffe, Übergang, Verschraubung, Überbogen, Winkel, Wandscheibe) ----------

type FittingEnd = 'press' | 'male' | 'female' | 'spigot'

/** Gewindeteil: eigenes Außengewinde oder eingeschraubtes Gegenstück */
function ThreadBar({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g stroke="currentColor">
      <line x1={x1} y1={y} x2={x2} y2={y} strokeWidth={7} strokeOpacity={0.75} strokeDasharray="2 1.5" />
      <line x1={x1} y1={y - 4} x2={x2} y2={y - 4} strokeWidth={0.8} />
      <line x1={x1} y1={y + 4} x2={x2} y2={y + 4} strokeWidth={0.8} />
    </g>
  )
}

/** Bauform eines geraden Fittings für die Skizze */
export type InlineKind = 'coupling' | 'reducer' | 'union' | 'crossover'

const PART = { fill: 'currentColor', fillOpacity: 0.32, stroke: 'currentColor', strokeOpacity: 0.85, strokeWidth: 1.2 } as const

/** Pressmuffe: Hülse mit Sicke am offenen Ende (side = Seite der Öffnung) */
function PressSocket({ x1, x2, y, r, open }: { x1: number; x2: number; y: number; r: number; open: 'left' | 'right' }) {
  const bead = open === 'left' ? x1 : x2 - 4
  return (
    <g {...PART}>
      <rect x={x1} y={y - r} width={x2 - x1} height={2 * r} />
      <rect x={bead} y={y - r - 2} width={4} height={2 * r + 4} rx={1.5} />
    </g>
  )
}

/** Eingestecktes Rohr bis zum Anschlag */
function Pipe({ x1, x2, y, r }: { x1: number; x2: number; y: number; r: number }) {
  return <rect x={Math.min(x1, x2)} y={y - r} width={Math.abs(x2 - x1)} height={2 * r} fill={ACCENT} />
}

/** Sechskant (Schlüsselfläche bzw. Überwurfmutter), von der Seite gesehen */
function Hex({ x1, x2, y, r }: { x1: number; x2: number; y: number; r: number }) {
  const w = x2 - x1
  return (
    <g {...PART} fillOpacity={0.32}>
      <rect x={x1} y={y - r} width={w} height={2 * r} rx={1} />
      <line x1={x1} y1={y - r / 2} x2={x2} y2={y - r / 2} />
      <line x1={x1} y1={y + r / 2} x2={x2} y2={y + r / 2} />
    </g>
  )
}

/** Gewinde von der Seite: schraffierter Zapfen (eingeschraubtes Gegenstück oder eigenes Außengewinde) */
function ThreadPart({ x1, x2, y, r }: { x1: number; x2: number; y: number; r: number }) {
  const lines = []
  for (let x = x1 + 2; x < x2 - 1; x += 3) lines.push(<line key={x} x1={x} y1={y - r} x2={x + 2} y2={y + r} />)
  return (
    <g stroke="currentColor">
      <rect x={x1} y={y - r} width={x2 - x1} height={2 * r} fill="currentColor" fillOpacity={0.12} strokeWidth={0.8} />
      <g strokeWidth={0.7} strokeOpacity={0.7}>
        {lines}
      </g>
    </g>
  )
}

/**
 * Gerades Fitting, schematisch: Muffe (zwei gleiche Pressenden), Reduzierung (zwei Größen, bei Einsteckende links ein glattes
 * Rohrende), Verschraubung (zwei Teile mit Überwurfmutter), Übergänge mit Sechskant und Gewinde, Überbogen.
 * Z zwischen den Enden der eingesteckten bzw. eingeschraubten Teile, L = Gesamtlänge (nur bei „all“).
 */
export function InlineSketch({
  ends,
  kind = 'coupling',
  measure = 'z',
  className = '',
}: {
  ends: [FittingEnd, FittingEnd]
  kind?: InlineKind
  measure?: SketchMeasure
  className?: string
}) {
  const y = 32
  const all = measure === 'all'
  const showZ = measure !== 'e'
  const showE = measure !== 'z'
  const reduced = kind === 'reducer'
  // Größen: links bei Reduzierungen die größere Seite
  const rL = reduced ? 13 : 11
  const pL = reduced ? 9 : 7
  const rR = reduced ? 8.5 : 11
  const pR = reduced ? 5 : 7
  const spigot = ends[0] === 'spigot'
  const left = spigot ? 14 : 30
  const right = 130
  // Rohranschläge bzw. Ende des Gewindes
  const z1 = spigot ? left : 52
  const z2 = ends[1] === 'male' ? right : ends[1] === 'female' ? 106 : 108
  const parts: ReactNode[] = []
  const male = ends[1] === 'male'
  const female = ends[1] === 'female'
  // Wo das rechte Teil beginnt (Pressmuffe, Sechskant bzw. Überwurfmutter)
  const joint = kind === 'crossover' ? 100 : kind === 'union' ? 70 : spigot ? 66 : reduced ? 76 : male || female ? 84 : 80
  // linke Seite: Einsteckende (glatt, Außendurchmesser der größeren Seite) oder Pressmuffe
  const leftEnd = kind === 'crossover' ? 60 : spigot ? 56 : reduced ? 66 : joint
  if (spigot) {
    const rs = kind === 'crossover' ? pL : rL - 1.5
    parts.push(<rect key="spigot" x={left} y={y - rs} width={leftEnd - left} height={2 * rs} {...PART} />)
    if (kind !== 'crossover') parts.push(<path key="cone" d={`M ${leftEnd} ${y - rs} L ${joint} ${y - rR} L ${joint} ${y + rR} L ${leftEnd} ${y + rs} Z`} {...PART} />)
  } else {
    parts.push(<PressSocket key="l" x1={left} x2={leftEnd} y={y} r={rL} open="left" />)
    if (reduced) parts.push(<path key="cone" d={`M ${leftEnd} ${y - rL} L ${joint} ${y - rR} L ${joint} ${y + rR} L ${leftEnd} ${y + rL} Z`} {...PART} />)
  }
  if (kind === 'crossover') {
    parts.push(
      // Mittelstück: kurze gerade Stücke an beiden Enden, damit es senkrecht an Einsteckende bzw. Muffe anschließt
      <FittingBody
        key="arc"
        segments={[
          {
            points: [[60, y], [63, y], [71, y - 16], [89, y - 16], [97, y], [100, y]],
            width: 2 * pL + 2,
            open: [false, false],
          },
        ]}
      />,
      <circle key="pipe" cx={80} cy={y + 4} r={6} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="2 2" />,
    )
  }
  // rechte Seite
  if (ends[1] === 'press') parts.push(<PressSocket key="r" x1={kind === 'union' ? 90 : joint} x2={right} y={y} r={rR} open="right" />)
  else if (female) parts.push(<Hex key="hex" x1={joint} x2={right} y={y} r={13} />)
  else parts.push(<Hex key="hex" x1={joint} x2={kind === 'union' ? 94 : 102} y={y} r={kind === 'union' ? 15 : 13} />)
  if (kind === 'union' && ends[1] === 'press') parts.push(<Hex key="nut" x1={68} x2={92} y={y} r={15} />)
  if (kind === 'union' && female) parts.push(<line key="joint" x1={92} y1={y - 13} x2={92} y2={y + 13} stroke="currentColor" strokeWidth={1.2} />)
  const threadStart = kind === 'union' ? 94 : 102
  return (
    <svg viewBox={`0 8 160 ${all ? 94 : 70}`} className={className} aria-hidden="true" focusable="false">
      {parts}
      <line x1={2} y1={y} x2={158} y2={y} {...CENTER} />
      {ends[0] === 'press' && <Pipe x1={2} x2={z1} y={y} r={pL} />}
      {ends[1] === 'press' && <Pipe x1={z2} x2={158} y={y} r={pR} />}
      {male && <ThreadPart x1={threadStart} x2={right} y={y} r={8} />}
      {female && <ThreadPart x1={z2} x2={right + 16} y={y} r={8} />}
      <g stroke="currentColor" strokeWidth={1}>
        <line x1={z1} y1={y + 16} x2={z1} y2={64} />
        <line x1={z2} y1={y + 16} x2={z2} y2={64} />
        {(all || (showE && ends[0] === 'press')) && <line x1={left} y1={y + 16} x2={left} y2={all ? 86 : 64} />}
        {(all || (showE && ends[1] === 'press')) && <line x1={right} y1={y + 16} x2={right} y2={all ? 86 : 64} />}
      </g>
      {showZ && <Dimension x1={z1} x2={z2} y={60} label="Z" labelY={74} />}
      {showE && ends[0] === 'press' && <Dimension x1={left} x2={z1} y={60} label="e" labelY={74} />}
      {showE && ends[1] === 'press' && <Dimension x1={z2} x2={right} y={60} label="e" labelY={74} />}
      {all && <Dimension x1={left} x2={right} y={84} label="L" labelY={98} />}
    </svg>
  )
}

/** Winkel bzw. Wandscheibe: Pressanschluss unten (Z1), Innengewinde rechts (Z2); bei „all“ zusätzlich L1 und L2 */
export function AngleSketch({
  flange = false,
  measure = 'z',
  className = '',
}: {
  flange?: boolean
  measure?: SketchMeasure
  className?: string
}) {
  const all = measure === 'all'
  const showZ = measure !== 'e'
  const showE = measure !== 'z'
  return (
    <svg viewBox={all ? '0 -16 140 116' : '20 0 110 100'} className={className} aria-hidden="true" focusable="false">
      {/* Rechts Innengewinde (ohne Sicke), unten Pressende */}
      <FittingBody segments={[{ points: [[110, 34], [74, 34], [74, 74]], width: BODY_WIDTH_SMALL, beads: [false, true] }]} />
      <path d="M 66 34 L 124 34 M 74 26 L 74 98" {...CENTER} />
      {flange && <line x1={64} y1={16} x2={64} y2={52} stroke="currentColor" strokeWidth={4} strokeOpacity={0.7} />}
      <line x1={74} y1={56} x2={74} y2={98} stroke={ACCENT} strokeWidth={7} />
      <ThreadBar x1={94} x2={118} y={34} />
      <g stroke="currentColor" strokeWidth={1}>
        <line x1={36} y1={34} x2={60} y2={34} />
        <line x1={36} y1={56} x2={66} y2={56} />
        <line x1={74} y1={all ? -4 : 12} x2={74} y2={24} />
        <line x1={94} y1={12} x2={94} y2={26} />
        {all && <line x1={10} y1={34} x2={36} y2={34} />}
        {(all || showE) && <line x1={all ? 10 : 36} y1={74} x2={66} y2={74} />}
        {all && <line x1={110} y1={-4} x2={110} y2={26} />}
      </g>
      {showZ && <VerticalDimension x={40} y1={34} y2={56} label="Z1" />}
      {showE && <VerticalDimension x={40} y1={56} y2={74} label="e1" />}
      {showZ && <Dimension x1={74} x2={94} y={16} label="Z2" labelY={12} />}
      {all && <VerticalDimension x={14} y1={34} y2={74} label="L1" />}
      {all && <Dimension x1={74} x2={110} y={0} label="L2" labelY={-4} />}
    </svg>
  )
}

// ---------- Einbausituation (Rohrlänge berechnen) ----------

/** Ein Anschluss des T-Stücks, in dem das Rohr nicht steckt */
export interface SketchLeg {
  /** z. B. „15 mm“ oder „Rp ½“ */
  text: string
  /** Zeichenbreite, damit reduzierte Anschlüsse schmaler bzw. breiter sind */
  width: number
  thread?: boolean
}

/** Anfangs- oder Endelement in der Skizze */
export interface SketchElement {
  shape: 'stop' | 'elbow' | 'teeRun' | 'teeBranch'
  /** Maß beginnt bzw. endet an der Vorderkante statt in der Fittingmitte */
  front?: boolean
  /** Ablenkwinkel des Bogens */
  angle?: number
  /** Größe am Rohranschluss des Fittings, z. B. „22 mm“ */
  size?: string
  /** teeRun: [gegenüberliegender Durchgang, Abgang]; teeBranch: die beiden Durchgänge */
  legs?: SketchLeg[]
}

const SW = 360
const SH = 236
const PY = 112
const LX = 96
const RX = 262
/** Abstand Mitte bis Rohranschlag, Mitte bis Vorderkante, Schenkellänge */
const STOP_DX = 26
const FRONT_DX = 46
const ARM = 44
const WALL_X = RX + 70
const WALL_WIDTH = 22
const MEASURE_Y = 26
const CHAIN_Y = 182
const DEPTH_Y = 204
const WALL_Y = 228
const BODY_WIDTH = 20

/** Maßlinie mit Pfeilen; Text steht über der Linie */
function SketchDimension({ x1, x2, y, text, color = 'currentColor' }: { x1: number; x2: number; y: number; text: string; color?: string }) {
  return (
    <g stroke={color} strokeWidth={1.2}>
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <path d={`M ${x1} ${y} l 6 -3 v 6 z M ${x2} ${y} l -6 -3 v 6 z`} fill={color} />
      <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" fontSize={13} fontWeight={700} stroke="none" fill={color}>
        {text}
      </text>
    </g>
  )
}

/** Gradzahl oder Größe am Fitting, mit Saum in Hintergrundfarbe, damit Hilfslinien sie nicht durchstreichen */
function FittingLabel({ x, y, anchor = 'middle', children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; children: ReactNode }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={13}
      fontWeight={700}
      fill="currentColor"
      stroke="var(--color-surface)"
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  )
}

/** Gewinde und Größe am Ende eines Schenkels; der Körper selbst steht in ElementShape */
function Arm({ cx, dx, dy, leg, dir }: { cx: number; dx: number; dy: number; leg: SketchLeg; dir: 1 | -1 }) {
  const x = cx + dx
  const y = PY + dy
  // Waagrecht: über dem Schenkel; nach oben: darüber; nach unten: außen daneben, unten stehen die Maßlinien
  const label =
    dy === 0
      ? { x: x - Math.sign(dx) * 8, y: y - leg.width / 2 - 6, anchor: 'middle' as const }
      : dy < 0
        ? { x, y: y - 6, anchor: 'middle' as const }
        : { x: x - dir * (leg.width / 2 + 5), y: y - 2, anchor: dir === 1 ? ('end' as const) : ('start' as const) }
  return (
    <>
      {leg.thread && (
        <line
          x1={cx + dx * 0.55}
          y1={PY + dy * 0.55}
          x2={x}
          y2={y}
          stroke="currentColor"
          strokeWidth={leg.width - 4}
          strokeDasharray="2 2"
        />
      )}
      <FittingLabel {...label}>{leg.text}</FittingLabel>
    </>
  )
}

/** Element an einer Seite; dir = +1: Rohr geht nach rechts (Anfang), −1: nach links (Ende) */
function ElementShape({ cx, dir, element }: { cx: number; dir: 1 | -1; element: SketchElement }) {
  if (element.shape === 'stop') {
    // Anschlag: feste Kante mit Schraffur, an der das Rohrende liegt
    return (
      <g stroke="currentColor">
        <line x1={cx} y1={PY - 24} x2={cx} y2={PY + 24} strokeWidth={3} />
        {[-20, -10, 0, 10, 20].map((dy) => (
          <line key={dy} x1={cx} y1={PY + dy} x2={cx - dir * 8} y2={PY + dy + 8} strokeWidth={1} />
        ))}
      </g>
    )
  }
  if (element.shape === 'elbow') {
    const rad = ((element.angle ?? 90) * Math.PI) / 180
    const x = cx - dir * Math.cos(rad) * ARM
    const y = PY - Math.sin(rad) * ARM
    return (
      <>
        <FittingBody segments={[{ points: [[x, y], [cx, PY], [cx + dir * FRONT_DX, PY]], width: BODY_WIDTH, beads: [true, true] }]} />
        <path d={`M ${x} ${y} L ${cx} ${PY} L ${cx} ${PY + 18}`} {...CENTER} />
        {/* Rechts nicht in die Wand schreiben */}
        {/* Reihenfolge überall: erst die Größe, darunter weitere Angaben wie der Winkel */}
        <FittingLabel x={Math.min(x - dir * 24, WALL_X - 28)} y={y - 24}>
          {element.size}
        </FittingLabel>
        <FittingLabel x={Math.min(x - dir * 24, WALL_X - 28)} y={y - 9}>
          {element.angle}°
        </FittingLabel>
      </>
    )
  }
  const [first, second] = element.legs!
  const arms =
    element.shape === 'teeRun'
      ? [
          { dx: -dir * FRONT_DX, dy: 0, leg: first! },
          { dx: 0, dy: -ARM, leg: second! },
        ]
      : [
          { dx: 0, dy: -ARM, leg: first! },
          { dx: 0, dy: ARM, leg: second! },
        ]
  return (
    <>
      <FittingBody
        join="miter"
        segments={[
          { points: [[cx, PY], [cx + dir * FRONT_DX, PY]], width: BODY_WIDTH, beads: [false, true] },
          // Gewindeschenkel ohne Sicke
          ...arms.map(({ dx, dy, leg }) => ({
            points: [[cx, PY], [cx + dx, PY + dy]] as const,
            width: leg.width,
            beads: [false, !leg.thread] as const,
          })),
        ]}
      />
      {arms.map((arm, index) => (
        <Arm key={index} cx={cx} dir={dir} {...arm} />
      ))}
      <line x1={cx} y1={PY - ARM} x2={cx} y2={PY + 18} {...CENTER} />
      {/* Größe am Rohranschluss, neben dem Schenkel nach oben */}
      <FittingLabel x={cx + dir * 40} y={PY - BODY_WIDTH / 2 - 6}>
        {element.size}
      </FittingLabel>
    </>
  )
}

/** Geschnittene Wand wie in Bauzeichnungen: kräftige Kanten, dazwischen Schraffur unter 45° */
function WallHatch() {
  const top = 10
  const bottom = SH - 2
  const step = 8
  const lines: ReactNode[] = []
  for (let y = top; y < bottom + WALL_WIDTH; y += step) {
    // Linie von links unten nach rechts oben, an Ober- und Unterkante der Wand abgeschnitten
    const x1 = WALL_X + Math.max(0, y - bottom)
    const x2 = WALL_X + Math.min(WALL_WIDTH, y - top)
    if (x2 > x1) lines.push(<line key={y} x1={x1} y1={y - (x1 - WALL_X)} x2={x2} y2={y - (x2 - WALL_X)} />)
  }
  return (
    <g stroke="currentColor">
      <g strokeWidth={1}>{lines}</g>
      <line x1={WALL_X} y1={top} x2={WALL_X} y2={bottom} strokeWidth={2.5} />
      <line x1={WALL_X + WALL_WIDTH} y1={top} x2={WALL_X + WALL_WIDTH} y2={bottom} strokeWidth={2.5} />
    </g>
  )
}

/**
 * Große Skizze zum Rechner: Anfangselement links, Endelement rechts, Rohr dazwischen. Lage und Maßlinien bleiben fest,
 * es ändert sich nur das Teil, das oben umgestellt wird. Sie zeigt nur Buchstaben, die Werte stehen in der Legende:
 * L gemessene Länge, x Rohrlänge, Z1/Z2 Z-Maße, e1/e2 Einschubtiefen, a Wandabstand.
 */
export function CutSketch({
  start,
  end,
  wall,
  label,
  className = '',
}: {
  start: SketchElement
  end: SketchElement
  wall: boolean
  /** Beschreibung für Screenreader */
  label: string
  className?: string
}) {
  const sides = [
    { element: start, cx: LX, dir: 1 as const, index: 1 },
    { element: end, cx: RX, dir: -1 as const, index: 2 },
  ].map((side) => {
    const isStop = side.element.shape === 'stop'
    const pipe = isStop ? side.cx : side.cx + side.dir * STOP_DX
    // Bezugspunkt des Maßes: Mitte, Vorderkante oder Anschlag
    const ref = side.element.front ? side.cx + side.dir * FRONT_DX : side.cx
    return { ...side, isStop, pipe, ref }
  })
  const [left, right] = [sides[0]!, sides[1]!]
  const measureEnd = wall ? WALL_X : right.ref
  return (
    <svg viewBox={`0 0 ${SW} ${SH}`} className={className} role="img" aria-label={label}>
      {wall && <WallHatch />}
      {/* Maßhilfslinien: nach oben zur Länge L, nach unten zur Maßkette */}
      <g stroke="currentColor" strokeWidth={0.8} strokeDasharray="3 3">
        <line x1={left.ref} y1={MEASURE_Y - 5} x2={left.ref} y2={PY} />
        {!wall && <line x1={right.ref} y1={MEASURE_Y - 5} x2={right.ref} y2={PY} />}
        {sides.map((side) => (
          <g key={side.index}>
            <line x1={side.pipe} y1={PY + 8} x2={side.pipe} y2={side.element.front ? DEPTH_Y + 4 : CHAIN_Y + 4} />
            {side.element.front && <line x1={side.ref} y1={PY + 8} x2={side.ref} y2={DEPTH_Y + 4} />}
            {!side.isStop && !side.element.front && <line x1={side.cx} y1={PY + 18} x2={side.cx} y2={CHAIN_Y + 4} />}
          </g>
        ))}
        {wall && <line x1={right.ref} y1={PY + 18} x2={right.ref} y2={WALL_Y + 4} />}
      </g>

      {sides.map((side) => (
        <ElementShape key={side.index} cx={side.cx} dir={side.dir} element={side.element} />
      ))}
      <line x1={left.pipe} y1={PY} x2={right.pipe} y2={PY} stroke={ACCENT} strokeWidth={12} />

      <SketchDimension x1={left.ref} x2={measureEnd} y={MEASURE_Y} text="L" />
      <SketchDimension x1={left.pipe} x2={right.pipe} y={CHAIN_Y} text="x" color={ACCENT} />
      {sides.map((side) => {
        if (side.isStop) return null
        const [from, to] = side.element.front ? [side.pipe, side.ref] : [side.cx, side.pipe]
        return (
          <SketchDimension
            key={side.index}
            x1={Math.min(from, to)}
            x2={Math.max(from, to)}
            y={side.element.front ? DEPTH_Y : CHAIN_Y}
            text={`${side.element.front ? 'e' : 'Z'}${side.index}`}
          />
        )
      })}
      {wall && <SketchDimension x1={right.ref} x2={WALL_X} y={WALL_Y} text="a" />}
    </svg>
  )
}

/** Maßlinie in beliebiger Richtung; Text mittig daneben (auf der linken Seite der Laufrichtung) */
function SlantDimension({ from, to, offset, text, color = 'currentColor' }: { from: Point; to: Point; offset: number; text: string; color?: string }) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  const [ux, uy] = [dx / length, dy / length]
  // Normale zur Linie, Maßlinie um offset versetzt
  const [nx, ny] = [uy, -ux]
  const a: Point = [from[0] + nx * offset, from[1] + ny * offset]
  const b: Point = [to[0] + nx * offset, to[1] + ny * offset]
  const head = (p: Point, s: number) =>
    `M ${p[0]} ${p[1]} L ${p[0] + s * (ux * 6 + nx * 3)} ${p[1] + s * (uy * 6 + ny * 3)} L ${p[0] + s * (ux * 6 - nx * 3)} ${p[1] + s * (uy * 6 - ny * 3)} Z`
  return (
    <g stroke={color} strokeWidth={1.2}>
      <line x1={from[0]} y1={from[1]} x2={a[0] + nx * 4} y2={a[1] + ny * 4} strokeWidth={0.8} strokeDasharray="3 3" />
      <line x1={to[0]} y1={to[1]} x2={b[0] + nx * 4} y2={b[1] + ny * 4} strokeWidth={0.8} strokeDasharray="3 3" />
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      <path d={`${head(a, 1)} ${head(b, -1)}`} fill={color} />
      {/* Text immer auf der Außenseite der Maßlinie (vom Bauteil weg) */}
      <text
        x={(a[0] + b[0]) / 2 + nx * 16 * Math.sign(offset || 1)}
        y={(a[1] + b[1]) / 2 + ny * 16 * Math.sign(offset || 1) + 5}
        textAnchor="middle"
        fontSize={13}
        fontWeight={700}
        stroke="none"
        fill={color}
      >
        {text}
      </text>
    </g>
  )
}

/**
 * Versprung zwischen zwei parallelen Leitungen mit zwei Bögen gleichen Winkels (z. B. 90° oder 45°): rechts optional die Wand
 * mit Wandabstand a, unten die neue Leitung an der Wand, oben links die vorhandene. V = Versatz der Achsen,
 * x = Rohr zwischen den Bögen, Z1/Z2 = Z-Maße.
 */
export function OffsetSketch({ wall, angle = 45, label, className = '' }: { wall: boolean; angle?: number; label: string; className?: string }) {
  const rad = (angle * Math.PI) / 180
  const lowX = 230
  const low: Point = [lowX, 172]
  // Waagrechter Versatz in der Skizze; bei kleinen Winkeln schmaler, damit die Schräge im Bild bleibt (höchstens 140 hoch)
  const run = Math.min(96, 140 * Math.tan(rad))
  const high: Point = [lowX - run, low[1] - run / Math.tan(rad)]
  // Laufrichtung von der neuen Leitung (unten, an der Wand) nach links oben zur vorhandenen
  const [ux, uy] = [-Math.sin(rad), -Math.cos(rad)]
  const along = (p: Point, s: number): Point => [p[0] + ux * s, p[1] + uy * s]
  const ARM_D = 26
  const STOP_D = 15
  const wallX = 320
  // Mit Wand: oben L (Wand bis vorhandene Leitung), darunter a und V
  const lY = 20
  const dimY = wall ? 44 : 22
  return (
    <svg viewBox="0 0 360 236" className={className} role="img" aria-label={label}>
      {wall && (
        <g stroke="currentColor">
          <g strokeWidth={1}>
            {Array.from({ length: 12 }, (_, i) => 12 + i * 19).map((y) => (
              <line key={y} x1={wallX + 18} y1={y + 18} x2={wallX} y2={y} />
            ))}
          </g>
          <line x1={wallX} y1={8} x2={wallX} y2={232} strokeWidth={2.5} />
          <line x1={wallX + 18} y1={8} x2={wallX + 18} y2={232} strokeWidth={2.5} />
        </g>
      )}
      {/* Achsen */}
      <path d={`M ${low[0]} 234 L ${low[0]} ${low[1]} L ${high[0]} ${high[1]} L ${high[0]} 2`} {...CENTER} />
      <line x1={low[0]} y1={dimY - 6} x2={low[0]} y2={low[1] - 30} stroke="currentColor" strokeWidth={0.8} strokeDasharray="3 3" />
      <line x1={high[0]} y1={(wall ? lY : dimY) - 6} x2={high[0]} y2={high[1] - 30} stroke="currentColor" strokeWidth={0.8} strokeDasharray="3 3" />
      {/* Bögen */}
      <FittingBody segments={[{ points: [[low[0], low[1] + ARM_D], low, along(low, ARM_D)], width: 18, beads: [true, true] }]} />
      <FittingBody segments={[{ points: [along(high, -ARM_D), high, [high[0], high[1] - ARM_D]], width: 18, beads: [true, true] }]} />
      {/* Rohre: neue Leitung unten, Schräge (gesucht), vorhandene Leitung oben */}
      <line x1={low[0]} y1={234} x2={low[0]} y2={low[1] + STOP_D} stroke="currentColor" strokeOpacity={0.55} strokeWidth={10} />
      <line x1={high[0]} y1={high[1] - STOP_D} x2={high[0]} y2={2} stroke="currentColor" strokeOpacity={0.55} strokeWidth={10} />
      <line x1={along(low, STOP_D)[0]} y1={along(low, STOP_D)[1]} x2={along(high, -STOP_D)[0]} y2={along(high, -STOP_D)[1]} stroke={ACCENT} strokeWidth={10} />
      {/* Maße */}
      {wall && <SketchDimension x1={high[0]} x2={wallX} y={lY} text="L" />}
      {wall && <SketchDimension x1={low[0]} x2={wallX} y={dimY} text="a" />}
      <SketchDimension x1={high[0]} x2={low[0]} y={dimY} text="V" />
      {/*
        Jedes Z-Maß liegt auf der Seite seines Bogens, an der kein Rohr weiterläuft: Z2 (oben) mit x in einer Kette
        unterhalb der Schräge, Z1 (unten) auf der anderen Seite. So überdecken sich Pfeile, Texte und Rohre nicht.
      */}
      <SlantDimension from={along(low, STOP_D)} to={along(high, -STOP_D)} offset={34} text="x" color={ACCENT} />
      <SlantDimension from={along(high, -STOP_D)} to={high} offset={34} text="Z2" />
      <SlantDimension from={low} to={along(low, STOP_D)} offset={-30} text="Z1" />
      {/* Gradzahlen dort, wo kein Schenkel und keine Maßlinie ist: oben links neben dem Bogen, unten rechts neben dem Rohr */}
      <text x={high[0] - 16} y={high[1] - 4} textAnchor="end" fontSize={13} fontWeight={700} fill="currentColor">
        {angle}°
      </text>
      <text x={low[0] + 14} y={low[1] + 46} fontSize={13} fontWeight={700} fill="currentColor">
        {angle}°
      </text>
    </svg>
  )
}

// ---------- Kacheln ----------

export interface TileValue {
  size?: string
  /** z. B. „Z1 = 29“ (Akzentfarbe) */
  z?: string
  /** z. B. „e1 = 23“ (Textfarbe) */
  e?: string
  /** Weitere Maße, kleiner, z. B. „L1 = 42“ */
  more?: string
}

export interface SketchTile {
  key: string
  label: string
  /** Maße unter der Beschriftung, eine Zeile je Anschluss; size nur, wenn es mehrere Anschlüsse gibt */
  values?: TileValue[]
  /** Kleine Zeile darunter, z. B. „Mitte bis Mitte“ */
  note?: string
  sketch: ReactNode
}

/** Kachelauswahl mit Skizze */
export function TileGrid({
  name,
  tiles,
  selected,
  onSelect,
}: {
  name: string
  tiles: SketchTile[]
  selected: string
  onSelect: (key: string) => void
}) {
  return (
    <div>
      <div role="group" aria-label={name} className="mt-1 grid grid-cols-2 gap-2 md:grid-cols-4">
        {tiles.map((tile) => {
          const active = tile.key === selected
          return (
            <button
              key={tile.key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(tile.key)}
              className={`flex min-w-0 flex-col items-center rounded-xl border-2 p-2 text-center leading-tight ${
                active ? 'border-accent bg-raised ring-2 ring-accent' : 'border-line bg-surface'
              }`}
            >
              {tile.sketch}
              <span lang="de" className="mt-1 block w-full text-base font-bold hyphens-auto [overflow-wrap:anywhere]">
                {tile.label}
              </span>
              {tile.values && (
                <span className="mt-1 block w-full divide-y divide-line">
                  {tile.values.map((value, index) => (
                    <span key={index} className="block py-1">
                      {value.size && <span className="block text-sm text-muted">{value.size}</span>}
                      <span
                        className={`flex flex-wrap justify-center font-bold whitespace-nowrap ${
                          // Lange Werte etwas kleiner, damit Z und e auf dem Handy nebeneinander passen
                          `${value.z ?? ''}${value.e ?? ''}`.length > 14 ? 'gap-x-2 text-sm tracking-tight' : 'gap-x-3 text-base'
                        }`}
                      >
                        {value.z && <span className="text-accent">{value.z}</span>}
                        {value.e && <span className="text-ink">{value.e}</span>}
                      </span>
                      {value.more && <span className="block text-sm text-muted">{value.more}</span>}
                    </span>
                  ))}
                </span>
              )}
              {tile.note && <span className="block text-sm whitespace-pre-line text-muted">{tile.note}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
