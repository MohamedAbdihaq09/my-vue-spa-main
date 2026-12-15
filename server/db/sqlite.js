// SQLite-adapter (indbygget i Node 22.5+ som `node:sqlite`).
// Bruges som lokal SQL-database, indtil jeres SQL Server er klar.

import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export async function createSqliteAdapter({ file }) {
  const { DatabaseSync } = await import('node:sqlite')
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(readFileSync(join(here, 'schema.sqlite.sql'), 'utf8'))

  const statements = {
    list: db.prepare('SELECT * FROM waypoints WHERE visitor_id = ? ORDER BY created_at'),
    get: db.prepare('SELECT * FROM waypoints WHERE id = ? AND visitor_id = ?'),
    find: db.prepare(
      'SELECT * FROM waypoints WHERE visitor_id = ? AND place_id = ? AND IFNULL(object_number, \'\') = IFNULL(?, \'\')',
    ),
    insert: db.prepare(`
      INSERT INTO waypoints (id, visitor_id, place_id, level_id, room_number, object_number,
                             title, artist, image_url, visited, note, created_at, updated_at)
      VALUES (:id, :visitor_id, :place_id, :level_id, :room_number, :object_number,
              :title, :artist, :image_url, :visited, :note, :created_at, :updated_at)`),
    update: db.prepare(`
      UPDATE waypoints SET visited = :visited, note = :note, updated_at = :updated_at
      WHERE id = :id AND visitor_id = :visitor_id`),
    remove: db.prepare('DELETE FROM waypoints WHERE id = ? AND visitor_id = ?'),
  }

  return {
    name: 'sqlite',
    async list(visitorId) {
      return statements.list.all(visitorId)
    },
    async get(id, visitorId) {
      return statements.get.get(id, visitorId) ?? null
    },
    async find(visitorId, placeId, objectNumber) {
      return statements.find.get(visitorId, placeId, objectNumber ?? null) ?? null
    },
    async insert(row) {
      statements.insert.run({ ...row, visited: row.visited ? 1 : 0 })
      return this.get(row.id, row.visitor_id)
    },
    async update(id, visitorId, { visited, note, updated_at }) {
      const result = statements.update.run({ id, visitor_id: visitorId, visited: visited ? 1 : 0, note, updated_at })
      return result.changes ? this.get(id, visitorId) : null
    },
    async remove(id, visitorId) {
      return statements.remove.run(id, visitorId).changes > 0
    },
  }
}
