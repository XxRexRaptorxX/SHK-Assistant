import { describe, expect, it } from 'vitest'
import { content } from '../../content'
import { loadErrorCodes } from './load'
import { checkErrorCodeSet } from './schema'

const errorCodes = await loadErrorCodes()

describe('Fehlercodes', () => {
  it('stecken nicht in den gemeinsamen Inhalten', () => {
    expect(errorCodes.length).toBeGreaterThan(0)
    expect(content).not.toHaveProperty('errorCodes')
  })

  it('jeder Code kommt je Satz nur einmal vor', () => {
    for (const entry of errorCodes) {
      expect(checkErrorCodeSet(entry), entry.id).toEqual([])
    }
  })

  it('meldet doppelte Codes, unterscheidet aber Zusatzcodes', () => {
    const entry = errorCodes[0]!
    const code = { ...entry.codes[0]!, code: 'X1', subCode: undefined }
    expect(checkErrorCodeSet({ ...entry, codes: [code, code] })).toHaveLength(1)
    expect(
      checkErrorCodeSet({
        ...entry,
        codes: [
          { ...code, subCode: '1' },
          { ...code, subCode: '2' },
        ],
      }),
    ).toEqual([])
  })

  // Ursachen und Maßnahmen sind gekürzter Herstellertext: erst nach Umformulierung öffentlich
  it('alle Sätze bleiben intern', () => {
    expect(errorCodes.filter((entry) => entry.visibility !== 'internal').map((entry) => entry.id)).toEqual([])
  })
})
