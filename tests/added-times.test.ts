import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loadAddedTimes, parseGitAddedLog } from '../tools/added-times'
import { addedTimesPlugin } from '../tools/vite-plugin-added-times'
import { createTempDir } from './helpers/temp-content'

let cleanup: (() => void) | undefined
afterEach(() => cleanup?.())

function git(cwd: string, ...args: string[]) {
  execFileSync('git', args, { cwd, stdio: 'ignore' })
}

describe('Zeitpunkt, zu dem ein Tool hinzugefügt wurde', () => {
  it('liest das git-Log, neueste Commits zuerst', () => {
    const log = '@200\n\nb.json\n@100\n\na.json\nb.json\n'
    expect(parseGitAddedLog(log)).toEqual(
      new Map([
        ['b.json', 200_000],
        ['a.json', 100_000],
      ]),
    )
  })

  // git-Aufrufe brauchen unter Last länger als die Standardgrenze von 5 s
  it('nimmt den Commit für committete und das Dateidatum für neue Tools', { timeout: 30_000 }, () => {
    const dir = createTempDir({
      'tools/alt.json': { id: 'tool.alt' },
    })
    cleanup = dir.cleanup
    git(dir.root, 'init', '-q')
    git(dir.root, 'add', '.')
    execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-q', '-m', 'alt'], {
      cwd: dir.root,
      stdio: 'ignore',
      env: { ...process.env, GIT_COMMITTER_DATE: '2020-01-01T00:00:00Z', GIT_AUTHOR_DATE: '2020-01-01T00:00:00Z' },
    })
    const before = Date.now()
    writeFileSync(path.join(dir.root, 'tools/neu.json'), JSON.stringify({ id: 'tool.neu' }))

    const times = loadAddedTimes(path.join(dir.root, 'tools'))
    expect(times['tool.alt']).toBe(Date.parse('2020-01-01T00:00:00Z'))
    expect(times['tool.neu']).toBeGreaterThanOrEqual(before - 5_000)
  })

  it('bleibt ohne git-Repository leer, statt alle Tools als neu zu melden', { timeout: 30_000 }, () => {
    const dir = createTempDir({ 'tools/a.json': { id: 'tool.a' } })
    cleanup = dir.cleanup
    // GIT_CEILING_DIRECTORIES verhindert, dass git ein Repository weiter oben findet
    const previous = process.env.GIT_CEILING_DIRECTORIES
    process.env.GIT_CEILING_DIRECTORIES = path.dirname(dir.root)
    try {
      expect(loadAddedTimes(path.join(dir.root, 'tools'))).toEqual({})
    } finally {
      if (previous === undefined) delete process.env.GIT_CEILING_DIRECTORIES
      else process.env.GIT_CEILING_DIRECTORIES = previous
    }
  })

  it('liefert im public-Build keine Zeitpunkte', () => {
    const plugin = addedTimesPlugin({ contentDir: path.resolve('content'), dirs: ['tools', 'formulas'], edition: 'public' })
    const load = plugin.load as (id: string) => string | undefined
    expect(load('\0virtual:added-times')).toBe('export default {};')
  })

  it('erfasst im internen Build Tools und Formeln', { timeout: 30_000 }, () => {
    const plugin = addedTimesPlugin({ contentDir: path.resolve('content'), dirs: ['tools', 'formulas'], edition: 'internal' })
    const load = plugin.load as (id: string) => string | undefined
    const times = JSON.parse(load('\0virtual:added-times')!.replace(/^export default /, '').replace(/;$/, '')) as Record<
      string,
      number
    >
    expect(Object.keys(times).some((id) => id.startsWith('tool.'))).toBe(true)
    expect(Object.keys(times).some((id) => id.startsWith('formula.'))).toBe(true)
  })
})
