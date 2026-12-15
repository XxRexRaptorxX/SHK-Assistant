import { createStoredState } from '../../lib/storedState'
import { math } from '../../lib/math'
import { formatNumber, parseDecimal } from '../../lib/number'
import {
  BEND_ANGLES,
  checkBendRows,
  methodAngles,
  type BendAngle,
  type BendDevice,
  type PipeBendMethod,
  type PipeBendRow,
} from './pipeBendTool'

// Eigene Biegegeräte der Nutzer: Name, Verfahren und je Durchmesser Biegeradius, Rückmaß und Mindermaß aus der
// Anleitung des eigenen Geräts. Gilt nur für diesen Browser, daher localStorage wie die übrigen Einstellungen.
// Gespeichert werden die Texte der Eingabefelder samt Einheit; gerechnet wird in mm.

export const PIPE_BEND_DEVICES_KEY = 'shk-pipe-bend-devices'

/** Präfix im Auswahlwert, damit eigene Geräte nie mit Geräten aus dem Inhalt kollidieren */
export const CUSTOM_DEVICE_PREFIX = 'custom:'

export interface CustomBendRow {
  id: string
  /** Außendurchmesser als Text */
  d: string
  /** Biegeradius als Text, optional */
  radius: string
  setback: Partial<Record<BendAngle, string>>
  reduction: Partial<Record<BendAngle, string>>
}

export interface CustomBendDevice {
  id: string
  name: string
  /** key des Verfahrens aus dem Inhalt */
  method: string
  /** Einheit aller Maße des Geräts, z. B. „mm“ */
  unit: string
  rows: CustomBendRow[]
}

export const customDeviceKey = (id: string) => `${CUSTOM_DEVICE_PREFIX}${id}`

/**
 * Verfahren für eigene Geräte: alle gängigen Winkel. Für Winkel, zu denen die Quelle des Verfahrens keine Gesamtlänge
 * nennt, gibt es keine (none); die Werte je Winkel trägt der Nutzer aus seiner Geräteanleitung ein
 */
export function customMethod(method: PipeBendMethod): PipeBendMethod {
  const none = Object.fromEntries(BEND_ANGLES.map((angle) => [angle, 'none' as const]))
  return { ...method, total: { ...none, ...method.total } }
}

export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`

export const emptyCustomRow = (): CustomBendRow => ({ id: newId(), d: '', radius: '', setback: {}, reduction: {} })

export const emptyCustomDevice = (method: string): CustomBendDevice => ({
  id: newId(),
  name: '',
  method,
  unit: 'mm',
  rows: [emptyCustomRow()],
})

const text = (value: unknown) => (typeof value === 'string' ? value : '')

function angleTexts(value: unknown): Partial<Record<BendAngle, string>> {
  if (typeof value !== 'object' || value === null) return {}
  const record = value as Record<string, unknown>
  return Object.fromEntries(
    BEND_ANGLES.filter((angle) => typeof record[angle] === 'string').map((angle) => [angle, record[angle] as string]),
  )
}

/** Gespeicherte Geräte lesen; kaputte Einträge fallen weg */
export function parseCustomDevices(raw: string | null): CustomBendDevice[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.flatMap((entry: unknown) => {
      if (typeof entry !== 'object' || entry === null) return []
      const device = entry as Record<string, unknown>
      if (typeof device.id !== 'string' || !Array.isArray(device.rows)) return []
      return [
        {
          id: device.id,
          name: text(device.name),
          method: text(device.method),
          unit: text(device.unit) || 'mm',
          rows: device.rows.flatMap((row: unknown) => {
            if (typeof row !== 'object' || row === null) return []
            const values = row as Record<string, unknown>
            return [
              {
                id: text(values.id) || newId(),
                d: text(values.d),
                radius: text(values.radius),
                setback: angleTexts(values.setback),
                reduction: angleTexts(values.reduction),
              },
            ]
          }),
        },
      ]
    })
  } catch {
    return []
  }
}

const devicesState = createStoredState<CustomBendDevice[]>({
  key: PIPE_BEND_DEVICES_KEY,
  read: () => {
    try {
      return parseCustomDevices(globalThis.localStorage?.getItem(PIPE_BEND_DEVICES_KEY) ?? null)
    } catch {
      return []
    }
  },
  write: (value) => {
    try {
      globalThis.localStorage?.setItem(PIPE_BEND_DEVICES_KEY, JSON.stringify(value))
    } catch {
      // ohne Speicher gilt das Gerät bis zum Neuladen
    }
  },
  fallback: [],
})

export const useCustomBendDevices = devicesState.useValue

/** Gerät anlegen oder ersetzen (gleiche id) */
export function saveCustomBendDevice(device: CustomBendDevice): void {
  const devices = devicesState.get()
  const index = devices.findIndex((candidate) => candidate.id === device.id)
  devicesState.set(index === -1 ? [...devices, device] : devices.map((candidate, i) => (i === index ? device : candidate)))
}

export function deleteCustomBendDevice(id: string): void {
  devicesState.set(devicesState.get().filter((device) => device.id !== id))
}

/** Zahl aus einem Feld in mm; leer = undefined, keine gültige Zahl = NaN */
function toMm(input: string | undefined, unit: string): number | undefined {
  if (input === undefined || input.trim() === '') return undefined
  const value = parseDecimal(input)
  if (value === undefined) return Number.NaN
  return unit === 'mm' ? value : math.unit(value, unit).toNumber('mm')
}

/** Zahl als Durchmesser-Text, z. B. „22“ oder „22,5“ */
const sizeText = (mm: number) => formatNumber(mm, Number.isInteger(mm) ? 0 : 1)

/** Tabellenzeile aus den Eingaben; undefined, wenn der Durchmesser fehlt oder keine Zahl ist */
function rowOf(input: CustomBendRow, method: PipeBendMethod, unit: string): PipeBendRow | undefined {
  const od = toMm(input.d, unit)
  if (od === undefined || !Number.isFinite(od) || od <= 0) return undefined
  const radius = toMm(input.radius, unit)
  const setback: Partial<Record<BendAngle, number>> = {}
  const reduction: Partial<Record<BendAngle, number>> = {}
  for (const angle of methodAngles(customMethod(method))) {
    const lr = method.usesSetback ? toMm(input.setback[angle], unit) : undefined
    const lm = toMm(input.reduction[angle], unit)
    if (lr !== undefined && Number.isFinite(lr)) setback[angle] = lr
    if (lm !== undefined && Number.isFinite(lm)) reduction[angle] = lm
  }
  return {
    d: sizeText(od),
    unit: 'mm',
    od,
    radius: radius !== undefined && Number.isFinite(radius) && radius > 0 ? radius : undefined,
    setback,
    reduction,
    notes: [],
  }
}

/** Eigenes Gerät als rechenbares Gerät; Zeilen ohne gültigen Durchmesser bzw. ohne Rückmaß fallen weg */
export function customToBendDevice(device: CustomBendDevice, method: PipeBendMethod): BendDevice {
  const rows = device.rows
    .flatMap((input) => {
      const row = rowOf(input, method, device.unit)
      return row ? [row] : []
    })
    .filter((row) => !method.usesSetback || Object.keys(row.setback).length > 0)
    .sort((a, b) => a.od! - b.od!)
  return {
    key: customDeviceKey(device.id),
    manufacturer: '',
    label: device.name.trim(),
    note: 'Eigenes Gerät',
    method: method.key,
    rows,
    custom: true,
  }
}

/** Fehler in den Eingaben als Sätze für die Oberfläche; leer = speicherbar */
export function customDeviceErrors(device: CustomBendDevice, method: PipeBendMethod): string[] {
  const errors: string[] = []
  if (device.name.trim() === '') errors.push('Bitte einen Namen eingeben.')
  if (device.rows.length === 0) errors.push('Bitte mindestens einen Durchmesser anlegen.')
  const invalid = (value: number | undefined) => value !== undefined && (!Number.isFinite(value) || value < 0)
  device.rows.forEach((row, index) => {
    const name = `Durchmesser ${index + 1}`
    const od = toMm(row.d, device.unit)
    if (od === undefined) errors.push(`${name}: Rohr-Ø fehlt.`)
    else if (!Number.isFinite(od) || od <= 0) errors.push(`${name}: Rohr-Ø ist keine gültige Zahl.`)
    if (invalid(toMm(row.radius, device.unit))) errors.push(`${name}: Biegeradius ist keine gültige Zahl.`)
    let anySetback = false
    for (const angle of methodAngles(customMethod(method))) {
      const lr = toMm(row.setback[angle], device.unit)
      const lm = toMm(row.reduction[angle], device.unit)
      if (method.usesSetback && invalid(lr)) errors.push(`${name}: Rückmaß bei ${angle}° ist keine gültige Zahl.`)
      if (invalid(lm)) errors.push(`${name}: Mindermaß bei ${angle}° ist keine gültige Zahl.`)
      if (method.usesSetback && lm !== undefined && lr === undefined) errors.push(`${name}: Mindermaß bei ${angle}° ohne Rückmaß.`)
      if (lr !== undefined) anySetback = true
    }
    if (method.usesSetback && !anySetback) errors.push(`${name}: mindestens ein Rückmaß eingeben.`)
  })
  // Gleiche Durchmesser doppelt: dieselbe Prüfung wie beim Inhalt
  const rows = customToBendDevice(device, method).rows
  if (checkBendRows(customMethod(method), rows, '').some((issue) => issue.includes('doppelt'))) {
    errors.push('Ein Rohr-Ø kommt doppelt vor.')
  }
  return errors
}
