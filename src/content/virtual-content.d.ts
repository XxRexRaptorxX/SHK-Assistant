// Wird beim Build vom Content-Plugin (tools/vite-plugin-content.ts) erzeugt:
// validierte Inhalte, bereits nach Edition gefiltert.
declare module 'virtual:content' {
  const content: import('./collections').ContentData
  export default content
}

// Nachladbare Sammlung (lazyCollections in collections.ts), nur per import() einbinden
declare module 'virtual:content/errorCodes' {
  const entries: import('./collections').CollectionEntries<'errorCodes'>
  export default entries
}

// Vom Plugin tools/vite-plugin-added-times.ts: id → Zeitpunkt des Hinzufügens (ms)
// für Tools und Formeln. Nur in der internen Edition gefüllt.
declare module 'virtual:added-times' {
  const addedTimes: Readonly<Record<string, number>>
  export default addedTimes
}
