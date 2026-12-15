// SQLite-adapter: lille lokal database (indbygget i Node 22.5+).
// Bruges kun, hvis MySQL ikke er sat op – fx når man udvikler uden database.
// Gemmer det samme som MySQL, men i én tabel (se schema.sqlite.sql).

import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'

const here = dirname(fileURLToPath(import.meta.url))

function toClient(row) {
  return {
    id: row.id,
    placeId: row.place_id,
    levelId: row.level_id,
    roomNumber: row.room_number,
    objectNumber: row.object_number,
    title: row.title,
    artist: row.artist,
    imageUrl: row.image_url,
    visited: Boolean(row.visited),
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function createSqliteAdapter({ file }) {
  const { DatabaseSync } = await import('node:sqlite')
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(readFileSync(join(here, 'schema.sqlite.sql'), 'utf8'))

  const q = {
    list: db.prepare('SELECT * FROM waypoints WHERE visitor_id = ? ORDER BY created_at'),
    get: db.prepare('SELECT * FROM waypoints WHERE id = ? AND visitor_id = ?'),
    find: db.prepare(
      "SELECT * FROM waypoints WHERE visitor_id = ? AND place_id = ? AND IFNULL(object_number, '') = IFNULL(?, '')",
    ),
    insert: db.prepare(`
      INSERT INTO waypoints (id, visitor_id, place_id, level_id, room_number, object_number,
                             title, artist, image_url, visited, note, created_at, updated_at)
      VALUES (:id, :visitor_id, :place_id, :level_id, :room_number, :object_number,
              :title, :artist, :image_url, :visited, :note, :created_at, :updated_at)`),
    update: db.prepare(
      'UPDATE waypoints SET visited = :visited, note = :note, updated_at = :updated_at WHERE id = :id AND visitor_id = :visitor_id',
    ),
    remove: db.prepare('DELETE FROM waypoints WHERE id = ? AND visitor_id = ?'),
  }

  return {
    name: 'sqlite',
    async list(visitorKey) {
      return q.list.all(visitorKey).map(toClient)
    },
    async get(id, visitorKey) {
      const row = q.get.get(id, visitorKey)
      return row ? toClient(row) : null
    },
    async create(data) {
      const existing = q.find.get(data.visitorKey, data.placeId, data.objectNumber)
      if (existing) return { created: false, item: toClient(existing) }
      const now = new Date().toISOString()
      const id = randomUUID()
      q.insert.run({
        id,
        visitor_id: data.visitorKey,
        place_id: data.placeId,
        level_id: data.levelId,
        room_number: data.roomNumber,
        object_number: data.objectNumber,
        title: data.title,
        artist: data.artists.map((a) => a.name).join(', ') || null,
        image_url: data.imageUrl,
        visited: data.visited ? 1 : 0,
        note: data.note,
        created_at: now,
        updated_at: now,
      })
      return { created: true, item: await this.get(id, data.visitorKey) }
    },
    async update(id, visitorKey, { visited, note }) {
      const result = q.update.run({ id, visitor_id: visitorKey, visited: visited ? 1 : 0, note, updated_at: new Date().toISOString() })
      return result.changes ? this.get(id, visitorKey) : null
    },
    async remove(id, visitorKey) {
      return q.remove.run(id, visitorKey).changes > 0
    },
    // Vejvisning findes kun i MySQL-databasen; appen bruger så sine egne tekster.
    async directions() {
      return []
    },
  }
}
