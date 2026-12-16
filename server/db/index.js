// Vælger database ud fra DB_DRIVER:
//   mysql   – vores database smk_wayfinder (database/01-06). Standard, når DB_HOST er sat.
//   sqlite  – lille lokal fil, når man udvikler uden MySQL (kræver Node 22.5+)
//   memory  – kun til test
//
// Alle adaptere har de samme funktioner:
//   list(visitorKey, lang)  create(data)  get(id, visitorKey, lang)
//   update(id, visitorKey, changes, lang)  remove(id, visitorKey)  directions(placeCode, lang)

import { join } from 'node:path'
import { createMemoryAdapter } from './memory.js'

export async function createDatabase(env = process.env) {
  const driver = (env.DB_DRIVER || (env.DB_HOST ? 'mysql' : 'sqlite')).toLowerCase()

  if (driver === 'mysql') {
    try {
      const { createMysqlAdapter } = await import('./mysql.js')
      return await createMysqlAdapter(env)
    } catch (error) {
      // Serveren skal ikke gå ned, fordi MySQL ikke svarer (fx på Render).
      // Fejlen skrives i loggen, og vi bruger hukommelse i stedet.
      console.error(`[db] Kunne ikke forbinde til MySQL på ${env.DB_HOST}:${env.DB_PORT || 3306} – ${error.code || ''} ${error.message}`)
      console.error('[db] Bruger hukommelse i stedet (data forsvinder ved genstart).')
      return createMemoryAdapter()
    }
  }

  if (driver === 'memory') return createMemoryAdapter()

  try {
    const { createSqliteAdapter } = await import('./sqlite.js')
    return await createSqliteAdapter({ file: env.SQLITE_FILE || join(process.cwd(), 'server', 'data', 'waypoints.db') })
  } catch (error) {
    console.warn(`[db] SQLite kunne ikke startes (${error.message}). Bruger hukommelse i stedet.`)
    return createMemoryAdapter()
  }
}
