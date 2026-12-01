import path from 'node:path'
import type { Plugin } from 'vite'
import type { Edition } from '../src/config/editions.ts'
import { loadToolAddedTimes } from './tool-added-times.ts'

const VIRTUAL_ID = 'virtual:tool-added'
const RESOLVED_ID = '\0virtual:tool-added'

interface ToolAddedPluginOptions {
  /** Ordner mit den Tool-Dateien (content/tools) */
  toolsDir: string
  edition: Edition
}

/**
 * Stellt als "virtual:tool-added" bereit, wann jedes Tool hinzugefügt wurde (Tool-id → ms).
 * Dient nur dazu, neue Tools zum Prüfen hervorzuheben, daher nur in der internen Edition;
 * im public-Build ist das Modul leer.
 */
export function toolAddedPlugin(options: ToolAddedPluginOptions): Plugin {
  return {
    name: 'shk-tool-added',

    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },

    load(id) {
      if (id !== RESOLVED_ID) return undefined
      const times = options.edition === 'internal' ? loadToolAddedTimes(options.toolsDir) : {}
      return `export default ${JSON.stringify(times)};`
    },

    // Dev-Server: neues oder gelöschtes Tool → Zeitpunkte neu ermitteln
    configureServer(server) {
      const toolsDir = path.resolve(options.toolsDir)
      const onFileEvent = (file: string) => {
        if (!path.resolve(file).startsWith(toolsDir + path.sep)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
      }
      server.watcher.on('add', onFileEvent)
      server.watcher.on('unlink', onFileEvent)
    },
  }
}
