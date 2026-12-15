// Hukommelses-adapter: kun til test, eller hvis Node er for gammel til node:sqlite.
// Data forsvinder, når serveren genstartes.

import { randomUUID } from 'node:crypto'

export function createMemoryAdapter() {
  const rows = new Map()
  const mine = (visitorKey) => [...rows.values()].filter((r) => r.visitorKey === visitorKey)
  const out = ({ visitorKey, ...item }) => ({ ...item })

  return {
    name: 'memory',
    async list(visitorKey) {
      return mine(visitorKey).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(out)
    },
    async get(id, visitorKey) {
      const row = rows.get(id)
      return row && row.visitorKey === visitorKey ? out(row) : null
    },
    async create(data) {
      const existing = mine(data.visitorKey).find(
        (r) => r.placeId === data.placeId && (r.objectNumber ?? '') === (data.objectNumber ?? ''),
      )
      if (existing) return { created: false, item: out(existing) }
      const now = new Date().toISOString()
      const row = {
        id: randomUUID(),
        visitorKey: data.visitorKey,
        placeId: data.placeId,
        levelId: data.levelId,
        roomNumber: data.roomNumber,
        objectNumber: data.objectNumber,
        title: data.title,
        artist: data.artists.map((a) => a.name).join(', ') || null,
        imageUrl: data.imageUrl,
        visited: data.visited,
        note: data.note,
        createdAt: now,
        updatedAt: now,
      }
      rows.set(row.id, row)
      return { created: true, item: out(row) }
    },
    async update(id, visitorKey, { visited, note }) {
      const row = rows.get(id)
      if (!row || row.visitorKey !== visitorKey) return null
      Object.assign(row, { visited, note, updatedAt: new Date().toISOString() })
      return out(row)
    },
    async remove(id, visitorKey) {
      const row = rows.get(id)
      return Boolean(row && row.visitorKey === visitorKey && rows.delete(id))
    },
    async directions() {
      return []
    },
  }
}
