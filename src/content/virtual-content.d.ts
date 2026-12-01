// Wird beim Build vom Content-Plugin (tools/vite-plugin-content.ts) erzeugt:
// validierte Inhalte, bereits nach Edition gefiltert.
declare module 'virtual:content' {
  const content: import('./collections').ContentData
  export default content
}

// Vom Plugin tools/vite-plugin-tool-added.ts: Tool-id → Zeitpunkt des Hinzufügens (ms).
// Nur in der internen Edition gefüllt.
declare module 'virtual:tool-added' {
  const toolAddedTimes: Readonly<Record<string, number>>
  export default toolAddedTimes
}
