// Vælger database ud fra DB_DRIVER:
//   sqlite (standard) – lokal SQL-fil, virker uden installation
//   mssql             – jeres SQL Server, når den er klar
//   memory            – kun til test

import { join } from 'node:path'
import { createMemoryAdapter } from './memory.js'

export async function createDatabase(env = process.env) {
  const driver = (env.DB_DRIVER || 'sqlite').toLowerCase()

  if (driver === 'mssql') {
    const { createMssqlAdapter } = await import('./mssql.js')
    return createMssqlAdapter({ connectionString: env.DB_CONNECTION })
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
