// Hukommelses-adapter: bruges kun, hvis Node er for gammel til node:sqlite.
// Data forsvinder, når serveren genstartes.

export function createMemoryAdapter() {
  const rows = new Map()
  const mine = (visitorId) => [...rows.values()].filter((r) => r.visitor_id === visitorId)

  return {
    name: 'memory',
    async list(visitorId) {
      return mine(visitorId).sort((a, b) => a.created_at.localeCompare(b.created_at))
    },
    async get(id, visitorId) {
      const row = rows.get(id)
      return row && row.visitor_id === visitorId ? { ...row } : null
    },
    async find(visitorId, placeId, objectNumber) {
      return (
        mine(visitorId).find(
          (r) => r.place_id === placeId && (r.object_number ?? '') === (objectNumber ?? ''),
        ) ?? null
      )
    },
    async insert(row) {
      rows.set(row.id, { ...row })
      return { ...row }
    },
    async update(id, visitorId, changes) {
      const row = rows.get(id)
      if (!row || row.visitor_id !== visitorId) return null
      Object.assign(row, changes)
      return { ...row }
    },
    async remove(id, visitorId) {
      const row = rows.get(id)
      if (!row || row.visitor_id !== visitorId) return false
      return rows.delete(id)
    },
  }
}
