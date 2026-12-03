import { useMemo } from 'react'
import { isErrorCodeId } from '../modules/errorcodes/errorCodes'
import { errorCodeDocumentsById } from '../modules/errorcodes/errorCodeSearch'
import { useErrorCodes } from '../modules/errorcodes/useErrorCodes'
import type { SearchDocument } from '../search/search'
import { getContentIndex } from '../search/sources'

/**
 * Verzeichnis für Favoriten: alle Inhalte, dazu die gemerkten einzelnen Fehlercodes.
 * Diese werden nur nachgeladen, wenn wirklich welche gemerkt sind.
 */
export function useFavoriteIndex(favoriteIds: ReadonlySet<string>) {
  const hasCodes = [...favoriteIds].some(isErrorCodeId)
  const state = useErrorCodes(hasCodes)
  const index = useMemo<ReadonlyMap<string, SearchDocument>>(() => {
    const base = getContentIndex()
    if (!hasCodes || state.status !== 'ready') return base
    const codes = errorCodeDocumentsById(state.sets, favoriteIds)
    return new Map([...base, ...codes.map((document) => [document.id, document] as const)])
  }, [favoriteIds, hasCodes, state])
  return { index, isPending: (id: string) => state.status !== 'ready' && isErrorCodeId(id) }
}
