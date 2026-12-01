import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/** Zuordnung Tool-id → Zeitpunkt (ms seit 1970), zu dem das Tool hinzugefügt wurde */
export type ToolAddedTimes = Record<string, number>

/**
 * Liest die Ausgabe von `git log --diff-filter=A --format=@%ct --name-only --relative`:
 * Zeilen "@<Unix-Sekunden>" gefolgt von den in diesem Commit neu angelegten Dateien.
 * Rückgabe: Dateiname → Zeitpunkt in ms. git listet die neuesten Commits zuerst;
 * wurde eine Datei mehrfach angelegt (gelöscht und neu), zählt das jüngste Anlegen.
 */
export function parseGitAddedLog(output: string): Map<string, number> {
  const added = new Map<string, number>()
  let current: number | undefined
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '') continue
    if (line.startsWith('@')) {
      const seconds = Number(line.slice(1))
      current = Number.isFinite(seconds) ? seconds * 1000 : undefined
      continue
    }
    if (current !== undefined && !added.has(line)) added.set(line, current)
  }
  return added
}

function runGit(cwd: string, args: string[]): string | undefined {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return undefined
  }
}

/**
 * Ermittelt, wann jedes Tool in `toolsDir` hinzugefügt wurde: aus dem Commit, der die Datei
 * angelegt hat, bei noch nicht committeten Dateien aus dem Anlegedatum der Datei.
 * Ohne git (z. B. Build aus einem Archiv) bleibt die Liste leer, damit nicht alle Tools
 * als „neu“ gelten.
 */
export function loadToolAddedTimes(toolsDir: string): ToolAddedTimes {
  const log = runGit(toolsDir, ['log', '--diff-filter=A', '--format=@%ct', '--name-only', '--relative', '--', '.'])
  const tracked = runGit(toolsDir, ['ls-files', '--', '.'])
  if (log === undefined || tracked === undefined) return {}

  const addedByFile = parseGitAddedLog(log)
  const trackedFiles = new Set(tracked.split(/\r?\n/).map((line) => line.trim()))
  const result: ToolAddedTimes = {}

  for (const file of readdirSync(toolsDir)) {
    if (!file.endsWith('.json')) continue
    const fullPath = path.join(toolsDir, file)
    let addedAt = addedByFile.get(file)
    if (addedAt === undefined && !trackedFiles.has(file)) {
      // Neu angelegt, noch nicht committet
      const stats = statSync(fullPath)
      addedAt = stats.birthtimeMs > 0 ? stats.birthtimeMs : stats.mtimeMs
    }
    if (addedAt === undefined) continue
    let id: unknown
    try {
      id = (JSON.parse(readFileSync(fullPath, 'utf8')) as { id?: unknown }).id
    } catch {
      continue // Ungültiges JSON meldet bereits die Inhaltsprüfung
    }
    if (typeof id === 'string') result[id] = Math.round(addedAt)
  }
  return result
}
