import path from 'node:path'
import type { Plugin } from 'vite'
import { loadContent, type LoadContentOptions, type LoadedContent } from './content-loader.ts'

const VIRTUAL_ID = 'virtual:content'
const RESOLVED_ID = '\0virtual:content'

interface ContentPluginOptions extends LoadContentOptions {
  /** Sammlungen, die statt in "virtual:content" als "virtual:content/<name>" bereitstehen */
  lazy?: readonly string[]
  /** Zusätzliche Felder in "virtual:content": Kurzfassung je Eintrag einer (nachgeladenen) Sammlung */
  summaries?: Readonly<Record<string, { collection: string; summarize: (entry: never) => unknown }>>
}

/**
 * Stellt die validierten, nach Edition gefilterten Inhalte als Modul "virtual:content" bereit.
 * Interne Einträge werden im public-Build gar nicht erst ins Bundle geschrieben.
 */
export function contentPlugin(options: ContentPluginOptions): Plugin {
  const lazy = options.lazy ?? []
  const lazyIds = new Map(lazy.map((name) => [`${RESOLVED_ID}/${name}`, name]))
  let isBuild = false
  let cached: LoadedContent | undefined

  return {
    name: 'shk-content',

    configResolved(config) {
      isBuild = config.command === 'build'
    },

    // Im Build immer validieren, auch wenn (noch) kein Code die Inhalte importiert.
    buildStart() {
      if (isBuild) cached = loadContent(options)
    },

    resolveId(id) {
      const resolved = `\0${id}`
      return id === VIRTUAL_ID || lazyIds.has(resolved) ? resolved : undefined
    },

    load(id) {
      const lazyName = lazyIds.get(id)
      if (id !== RESOLVED_ID && lazyName === undefined) return undefined
      const { data } = isBuild && cached ? cached : loadContent(options)
      const value =
        lazyName === undefined
          ? Object.fromEntries([
              ...Object.entries(data).filter(([name]) => !lazy.includes(name)),
              ...Object.entries(options.summaries ?? {}).map(([name, { collection, summarize }]) => [
                name,
                (data[collection] ?? []).map((entry) => summarize(entry as never)),
              ]),
            ])
          : (data[lazyName] ?? [])
      return `export default ${JSON.stringify(value)};`
    },

    // Dev-Server: bei Änderungen in content/ neu laden (auch neue/gelöschte Dateien).
    configureServer(server) {
      const contentDir = path.resolve(options.contentDir)
      server.watcher.add(contentDir)
      const onFileEvent = (file: string) => {
        if (!path.resolve(file).startsWith(contentDir + path.sep)) return
        for (const id of [RESOLVED_ID, ...lazyIds.keys()]) {
          const mod = server.moduleGraph.getModuleById(id)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', onFileEvent)
      server.watcher.on('change', onFileEvent)
      server.watcher.on('unlink', onFileEvent)
    },
  }
}
