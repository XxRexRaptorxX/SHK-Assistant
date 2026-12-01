import path from 'node:path'
import type { Plugin } from 'vite'
import type { Edition } from '../src/config/editions.ts'
import { loadAddedTimes, type AddedTimes } from './added-times.ts'

const VIRTUAL_ID = 'virtual:added-times'
const RESOLVED_ID = '\0virtual:added-times'

interface AddedTimesPluginOptions {
  contentDir: string
  /** Unterordner von content/, deren Einträge erfasst werden (z. B. tools, formulas) */
  dirs: readonly string[]
  edition: Edition
}

/**
 * Stellt als "virtual:added-times" bereit, wann jeder Eintrag der genannten Ordner hinzugefügt
 * wurde (id → ms). Dient nur dazu, neue Einträge zum Prüfen hervorzuheben, daher nur in der
 * internen Edition; im public-Build ist das Modul leer.
 */
export function addedTimesPlugin(options: AddedTimesPluginOptions): Plugin {
  const dirs = options.dirs.map((dir) => path.resolve(options.contentDir, dir))
  return {
    name: 'shk-added-times',

    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },

    load(id) {
      if (id !== RESOLVED_ID) return undefined
      const times: AddedTimes = {}
      if (options.edition === 'internal') {
        for (const dir of dirs) Object.assign(times, loadAddedTimes(dir))
      }
      return `export default ${JSON.stringify(times)};`
    },

    // Dev-Server: neuer oder gelöschter Eintrag → Zeitpunkte neu ermitteln
    configureServer(server) {
      const onFileEvent = (file: string) => {
        const resolved = path.resolve(file)
        if (!dirs.some((dir) => resolved.startsWith(dir + path.sep))) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
      }
      server.watcher.on('add', onFileEvent)
      server.watcher.on('unlink', onFileEvent)
    },
  }
}
