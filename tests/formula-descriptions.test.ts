import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Jede Formelbeschreibung folgt dem Schema aus content/README.md (Abschnitt Formeln):
// 1. was berechnet wird und woraus, 2. optional ein kurzer Hinweis zur Funktionsweise,
// 3. optional „**Wichtig:** …“, 4. „**Praxis:** …“.
// Gilt auch für Umstellungen mit eigener Beschreibung.

const dir = join(__dirname, '..', 'content', 'formulas')

type Entry = { id: string; description: string; rearrangements?: { symbol: string; description?: string }[] }

const descriptions = readdirSync(dir)
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => {
    const entry = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Entry
    return [
      { name: file, text: entry.description },
      ...(entry.rearrangements ?? [])
        .filter((item) => item.description !== undefined)
        .map((item) => ({ name: `${file} (nach ${item.symbol})`, text: item.description as string })),
    ]
  })

describe('Formelbeschreibungen nach Schema', () => {
  it('findet Formeln', () => {
    expect(descriptions.length).toBeGreaterThan(0)
  })

  it.each(descriptions)('$name', ({ text }) => {
    const paragraphs = text.split(/\n\s*\n/)
    const praxis = paragraphs.pop()
    expect(praxis, 'letzter Absatz').toMatch(/^\*\*Praxis:\*\* \S/)
    if (paragraphs.at(-1)?.startsWith('**')) expect(paragraphs.pop(), 'vor Praxis nur Wichtig').toMatch(/^\*\*Wichtig:\*\* \S/)
    // übrig: Was und womit, optional ein Hinweis zur Funktionsweise
    expect(paragraphs.length, 'Was und womit, optional ein Hinweis').toBeGreaterThanOrEqual(1)
    expect(paragraphs.length).toBeLessThanOrEqual(2)
    for (const paragraph of paragraphs) expect(paragraph).not.toMatch(/^\*\*(Wichtig|Praxis):/)
  })
})
