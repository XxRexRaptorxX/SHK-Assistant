import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// „optional“ steht überall gleich: nur über die Komponente OptionalTag (grau, kursiv, rechtsbündig), nie in Klammern
// und nie als Platzhalter im Eingabefeld.

/** Alle Komponenten-Dateien unter src, ohne Tests */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return entry.name.endsWith('.tsx') && !entry.name.includes('.test.') ? [path] : []
  })
}

describe('„optional“ überall gleich', () => {
  it('kommt im Code nicht in Klammern oder als Platzhalter vor', () => {
    const offenders = sourceFiles('src').flatMap((file) =>
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .map((line, index) => ({ line, index }))
        // Kommentare ausgenommen
        .filter(({ line }) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
        .filter(({ line }) => /\(optional\)|placeholder=\{?["'`][^"'`]*optional|[?:] 'optional'/i.test(line))
        .map(({ index }) => `${file}:${index + 1}`),
    )
    expect(offenders).toEqual([])
  })
})
