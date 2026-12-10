import type { BendAngle, PipeBendReference } from './pipeBendTool'

// Zwei Schemaskizzen zum Rohrbiegen, beide nicht maßstäblich:
// - PipeBendSketch („So wird gemessen“): das fertige Rohr mit L1, L2, Biegeradius R und gegebenenfalls Wand.
// - PipeBendMarkSketch („So wird angelegt“): das gerade Rohr vor dem Biegen mit Anzeichnung, Abzug und Biegeform.
// Pfeilspitzen enden genau auf den Hilfslinien (refX an der Spitze). Ein Rohr, das weiterläuft, endet mit Bruchwelle.

const PIPE = 12 // Rohrdicke in der Skizze

function ArrowMarker({ id }: { id: string }) {
  return (
    <defs>
      {/* refX an der Spitze: die Pfeilspitze endet genau auf der Hilfslinie */}
      <marker id={id} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
      </marker>
    </defs>
  )
}

/** Maßpfeil mit Spitzen an beiden Enden */
function Dimension({ x1, y1, x2, y2, marker }: { x1: number; y1: number; x2: number; y2: number; marker: string }) {
  return (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" markerStart={`url(#${marker})`} markerEnd={`url(#${marker})`} />
  )
}

/** Hilfslinie (dünn, gestrichelt) */
function Helper({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={0.75} strokeDasharray="2 2" />
}

/**
 * Bruchwelle quer über einem Rohrende (wie in den Abbildungen, z. B. biegeschenkel.svg): von Rand zu Rand,
 * Stützpunkte 6 nach innen bzw. außen. (x, y) = Rohrende auf der Achse, (dirX, dirY) = Richtung aus dem Rohr heraus
 */
export function wavePath(x: number, y: number, dirX: number, dirY: number): string {
  const half = PIPE / 2 + 1
  const start = { x: x - dirY * half, y: y + dirX * half }
  const end = { x: x + dirY * half, y: y - dirX * half }
  const along = (f: number, out: number) =>
    `${start.x + (end.x - start.x) * f + dirX * out} ${start.y + (end.y - start.y) * f + dirY * out}`
  return `M ${start.x} ${start.y} C ${along(0.29, -6)} ${along(0.71, 6)} ${end.x} ${end.y}`
}

/**
 * „So wird gemessen“: Rohrende unten, erster Schenkel nach oben, Bogen nach rechts. Links L1 bis zum gewählten
 * Messbezug (bei Wand LW und AW), am Bogen R, am zweiten Schenkel L2 (nur wenn das Verfahren eine Gesamtlänge kennt,
 * dann endet der zweite Schenkel gerade, sonst mit Bruchwelle, weil das Rohr weiterläuft).
 */
export function PipeBendSketch({
  angle,
  reference,
  showSecondLeg,
}: {
  angle: BendAngle
  reference: PipeBendReference
  showSecondLeg: boolean
}) {
  const marker = 'pb-arrow-shape'
  const t = PIPE
  const r = 34 // Biegeradius (Achse)
  const x0 = 96 // Achse erster Schenkel
  const bottom = 196 // Rohrende
  const tangent = 120 // Beginn des Bogens
  const theta = (Number(angle) * Math.PI) / 180
  const cx = x0 + r
  const endX = cx - r * Math.cos(theta)
  const endY = tangent - r * Math.sin(theta)
  const legLength = angle === '180' ? 60 : 84
  const dirX = Math.sin(theta)
  const dirY = -Math.cos(theta)
  const tipX = endX + legLength * dirX
  const tipY = endY + legLength * dirY
  const axis = `M ${x0} ${bottom} L ${x0} ${tangent} A ${r} ${r} 0 0 1 ${endX} ${endY} L ${tipX} ${tipY}`
  const isWall = reference.type === 'wall'

  // Messpunkt auf der Achse: Schnittpunkt der Achsen bzw. Scheitel beim 180°-Bogen
  const axisY = angle === '180' ? tangent - r : endY - ((x0 - endX) / dirX) * -dirY
  // Außenkante liegt weiter vom Rohrende weg (Faktor −0,5), Innenkante näher (+0,5)
  const refY = isWall ? axisY : axisY + reference.diameterFactor * t
  // Bei 90° mit L2 braucht die Bemaßung über dem zweiten Schenkel Platz unter der Wand
  const wallY = axisY - (showSecondLeg ? 44 : 26)
  const dimL1 = x0 - 46
  const topY = isWall ? wallY : refY

  // Biegeradius: Linie vom Mittelpunkt zur Bogenmitte
  const half = theta / 2
  const radiusX = cx - r * Math.cos(half)
  const radiusY = tangent - r * Math.sin(half)

  return (
    <svg viewBox="0 0 260 210" role="img" aria-label="Skizze: so wird gemessen" className="mx-auto mt-4 w-full max-w-sm">
      <ArrowMarker id={marker} />
      {isWall && (
        <g>
          <line x1={20} y1={wallY} x2={250} y2={wallY} stroke="currentColor" strokeWidth={2} />
          {Array.from({ length: 12 }, (_, index) => (
            <line key={index} x1={24 + index * 19} y1={wallY} x2={14 + index * 19} y2={wallY - 10} stroke="currentColor" />
          ))}
          <text x={135} y={wallY - 14} fontSize={11} fill="currentColor" textAnchor="middle">
            Wand
          </text>
          <Dimension x1={236} y1={wallY} x2={236} y2={axisY} marker={marker} />
          <Helper x1={tipX} y1={axisY} x2={242} y2={axisY} />
          <text x={241} y={(wallY + axisY) / 2 + 4} fontSize={11} fill="currentColor">
            AW
          </text>
        </g>
      )}
      <path d={axis} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={t} strokeLinejoin="round" />
      <path d={axis} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="6 3" />
      {!showSecondLeg && <path d={wavePath(tipX, tipY, dirX, dirY)} fill="none" stroke="currentColor" strokeWidth={1.5} data-testid="pipe-continues" />}

      {/* Achsen bis zum Schnittpunkt verlängert: bis dorthin werden die Schenkel gemessen (nicht beim 180°-Bogen) */}
      {angle !== '180' && (
        <g>
          <Helper x1={x0} y1={tangent} x2={x0} y2={axisY} />
          <Helper x1={endX} y1={endY} x2={x0} y2={axisY} />
          <circle cx={x0} cy={axisY} r={2} fill="currentColor" />
        </g>
      )}
      {/* Biegeradius */}
      <line x1={cx} y1={tangent} x2={radiusX} y2={radiusY} stroke="currentColor" strokeWidth={0.75} markerEnd={`url(#${marker})`} />
      <circle cx={cx} cy={tangent} r={1.5} fill="currentColor" />
      {/* Unter dem Mittelpunkt: die Radiuslinie zeigt immer nach oben links, dort liegt nichts */}
      <text x={cx + 4} y={tangent + 14} fontSize={11} fill="currentColor">
        R
      </text>

      {/* L1 links */}
      <line x1={dimL1 - 6} y1={bottom} x2={x0 - t / 2} y2={bottom} stroke="currentColor" strokeWidth={0.75} />
      <Helper x1={dimL1 - 6} y1={topY} x2={x0} y2={topY} />
      <Dimension x1={dimL1} y1={bottom} x2={dimL1} y2={topY} marker={marker} />
      <text x={dimL1 - 8} y={(bottom + topY) / 2} fontSize={12} fill="currentColor" textAnchor="end">
        {isWall ? 'LW' : 'L1'}
      </text>

      {showSecondLeg && <SecondLeg angle={angle} reference={reference} marker={marker} geometry={{ x0, axisY, refY, tipX, tipY, dirX, dirY, cx, r }} />}
    </svg>
  )
}

/** L2 am zweiten Schenkel: vom Rohrende bis zum Messbezug am ersten Schenkel (bei Wand bis Rohrmitte) */
function SecondLeg({
  angle,
  reference,
  marker,
  geometry: { x0, axisY, refY, tipX, tipY, dirX, dirY, cx, r },
}: {
  angle: BendAngle
  reference: PipeBendReference
  marker: string
  geometry: { x0: number; axisY: number; refY: number; tipX: number; tipY: number; dirX: number; dirY: number; cx: number; r: number }
}) {
  const t = PIPE
  const factor = reference.type === 'wall' ? 0 : reference.diameterFactor
  if (angle === '90') {
    // Außenkante des ersten Schenkels liegt links (x0 − t/2), Innenkante rechts
    const fromX = x0 + factor * t
    const y = axisY - t / 2 - 18
    return (
      <g>
        <Helper x1={fromX} y1={axisY - t / 2} x2={fromX} y2={y - 4} />
        <Helper x1={tipX} y1={axisY - t / 2} x2={tipX} y2={y - 4} />
        <Dimension x1={fromX} y1={y} x2={tipX} y2={y} marker={marker} />
        <text x={(fromX + tipX) / 2} y={y - 4} fontSize={12} fill="currentColor" textAnchor="middle">
          L2
        </text>
      </g>
    )
  }
  if (angle === '180') {
    // Zweiter Schenkel läuft nach unten, L2 vom Rohrende bis zum Scheitel (gleicher Messbezug wie L1)
    const x = cx + r + t / 2 + 14
    return (
      <g>
        <Helper x1={cx} y1={refY} x2={x + 4} y2={refY} />
        <line x1={tipX + t / 2} y1={tipY} x2={x + 4} y2={tipY} stroke="currentColor" strokeWidth={0.75} />
        <Dimension x1={x} y1={tipY} x2={x} y2={refY} marker={marker} />
        <text x={x + 6} y={(tipY + refY) / 2 + 4} fontSize={12} fill="currentColor">
          L2
        </text>
      </g>
    )
  }
  // 45°: parallel zum Schenkel, außen versetzt, vom Schnittpunkt der Achsen bis zum Rohrende
  const offX = dirY * 16
  const offY = -dirX * 16
  return (
    <g>
      <Helper x1={x0} y1={axisY} x2={x0 + offX * 1.2} y2={axisY + offY * 1.2} />
      <Helper x1={tipX} y1={tipY} x2={tipX + offX * 1.2} y2={tipY + offY * 1.2} />
      <Dimension x1={x0 + offX} y1={axisY + offY} x2={tipX + offX} y2={tipY + offY} marker={marker} />
      <text x={(x0 + tipX) / 2 + offX * 1.7} y={(axisY + tipY) / 2 + offY * 1.7 + 4} fontSize={12} fill="currentColor" textAnchor="middle">
        L2
      </text>
    </g>
  )
}

/**
 * „So wird angelegt“: das gerade Rohr vor dem Biegen. Links das Rohrende, rechts läuft es weiter (Bruchwelle). Oben
 * die Maße mit Werten: Anzeichnung (z. B. a = L1 − LR), bei Verfahren mit Abzug auch L1 und der Abzug zwischen
 * Anzeichnung und L1. Unten die Biegeform mit ihrer Marke an der Anzeichnung und dem Biegeradius.
 */
export function PipeBendMarkSketch({
  markText,
  legText,
  setbackText,
  markLabel,
  radiusText,
}: {
  /** z. B. „a = 1.130,0 mm“ */
  markText: string
  /** z. B. „L1 = 1.170,0 mm“; nur bei Verfahren mit Abzug */
  legText?: string
  /** z. B. „LR = 40,0 mm“; nur bei Verfahren mit Abzug */
  setbackText?: string
  /** Marke der Biegeform, z. B. „0°-Marke der Biegeform“ */
  markLabel: string
  /** z. B. „R 77,0 mm“ */
  radiusText?: string
}) {
  const marker = 'pb-arrow-mark'
  const t = PIPE
  const pipeY = 66
  const top = pipeY - t / 2
  const below = pipeY + t / 2
  const endX = 16
  const tipX = 304
  const withSetback = legText !== undefined && setbackText !== undefined
  const markX = withSetback ? 140 : 160
  const legX = markX + 88
  const row1 = 44
  const row2 = 18
  const formR = 44
  const formY = below + formR

  return (
    <svg viewBox="0 0 320 150" role="img" aria-label="Skizze: so wird angelegt" className="mx-auto mt-3 w-full max-w-md">
      <ArrowMarker id={marker} />
      {/* Biegeform: Halbscheibe unter dem Rohr, ihre Marke an der Anzeichnung */}
      <path
        d={`M ${markX - formR} ${formY} A ${formR} ${formR} 0 0 1 ${markX + formR} ${formY} Z`}
        fill="currentColor"
        fillOpacity={0.1}
        stroke="currentColor"
      />
      <line x1={markX} y1={below} x2={markX} y2={below + 12} stroke="var(--color-accent, currentColor)" strokeWidth={3} />
      {radiusText && (
        <g>
          <line
            x1={markX}
            y1={formY}
            x2={markX + formR * Math.cos(Math.PI / 4)}
            y2={formY - formR * Math.sin(Math.PI / 4)}
            stroke="currentColor"
            strokeWidth={0.75}
            markerEnd={`url(#${marker})`}
          />
          <circle cx={markX} cy={formY} r={1.5} fill="currentColor" />
          <text x={markX + formR + 6} y={formY - 10} fontSize={10} fill="currentColor">
            {radiusText}
          </text>
        </g>
      )}
      <text x={markX} y={formY + 14} fontSize={10} fill="currentColor" textAnchor="middle">
        Anzeichnung an: {markLabel}
      </text>

      {/* Gerades Rohr, rechts läuft es weiter */}
      <line x1={endX} y1={pipeY} x2={tipX} y2={pipeY} stroke="currentColor" strokeOpacity={0.25} strokeWidth={t} />
      <line x1={endX} y1={pipeY} x2={tipX} y2={pipeY} stroke="currentColor" strokeWidth={1} strokeDasharray="6 3" />
      <path d={wavePath(tipX, pipeY, 1, 0)} fill="none" stroke="currentColor" strokeWidth={1.5} />
      {/* Anzeichnung */}
      <line x1={markX} y1={top - 4} x2={markX} y2={below} stroke="var(--color-accent, currentColor)" strokeWidth={3} />

      {/* Maße über dem Rohr */}
      <line x1={endX} y1={top} x2={endX} y2={withSetback ? row2 - 4 : row1 - 4} stroke="currentColor" strokeWidth={0.75} />
      <Helper x1={markX} y1={top - 4} x2={markX} y2={row1 - 4} />
      <Dimension x1={endX} y1={row1} x2={markX} y2={row1} marker={marker} />
      <text x={(endX + markX) / 2} y={row1 - 4} fontSize={11} fontWeight="bold" fill="currentColor" textAnchor="middle">
        {markText}
      </text>
      {withSetback && (
        <g>
          <Helper x1={legX} y1={top} x2={legX} y2={row2 - 4} />
          <Dimension x1={markX} y1={row1} x2={legX} y2={row1} marker={marker} />
          <text x={(markX + legX) / 2} y={row1 - 4} fontSize={10} fill="currentColor" textAnchor="middle">
            {setbackText}
          </text>
          <Dimension x1={endX} y1={row2} x2={legX} y2={row2} marker={marker} />
          <text x={(endX + legX) / 2} y={row2 - 4} fontSize={10} fill="currentColor" textAnchor="middle">
            {legText}
          </text>
        </g>
      )}
    </svg>
  )
}
