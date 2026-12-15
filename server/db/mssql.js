// Microsoft SQL Server-adapter.
//
// Klar til brug, når jeres SQL Server er sat op:
//   1. npm install mssql
//   2. Kør server/db/schema.mssql.sql på databasen
//   3. Start backend med DB_DRIVER=mssql og DB_CONNECTION=<connection string>
//      fx "Server=localhost,1433;Database=smk;User Id=sa;Password=...;Encrypt=true;TrustServerCertificate=true"
//
// Alle værdier sendes som parametre (request.input), så der ikke kan ske SQL-injection.

export async function createMssqlAdapter({ connectionString }) {
  if (!connectionString) throw new Error('DB_CONNECTION mangler (connection string til SQL Server)')

  let sql
  try {
    sql = (await import('mssql')).default
  } catch {
    throw new Error('Pakken "mssql" er ikke installeret. Kør: npm install mssql')
  }

  const pool = await sql.connect(connectionString)

  const request = (params) => {
    const r = pool.request()
    for (const [name, [type, value]] of Object.entries(params)) r.input(name, type, value)
    return r
  }

  const id = (value) => [sql.VarChar(36), value]
  const visitor = (value) => [sql.VarChar(64), value]

  return {
    name: 'mssql',
    async list(visitorId) {
      const result = await request({ visitor_id: visitor(visitorId) }).query(
        'SELECT * FROM dbo.waypoints WHERE visitor_id = @visitor_id ORDER BY created_at',
      )
      return result.recordset
    },
    async get(wpId, visitorId) {
      const result = await request({ id: id(wpId), visitor_id: visitor(visitorId) }).query(
        'SELECT * FROM dbo.waypoints WHERE id = @id AND visitor_id = @visitor_id',
      )
      return result.recordset[0] ?? null
    },
    async find(visitorId, placeId, objectNumber) {
      const result = await request({
        visitor_id: visitor(visitorId),
        place_id: [sql.VarChar(64), placeId],
        object_number: [sql.VarChar(64), objectNumber ?? null],
      }).query(`
        SELECT * FROM dbo.waypoints
        WHERE visitor_id = @visitor_id AND place_id = @place_id
          AND ISNULL(object_number, '') = ISNULL(@object_number, '')`)
      return result.recordset[0] ?? null
    },
    async insert(row) {
      await request({
        id: id(row.id),
        visitor_id: visitor(row.visitor_id),
        place_id: [sql.VarChar(64), row.place_id],
        level_id: [sql.VarChar(16), row.level_id],
        room_number: [sql.VarChar(16), row.room_number],
        object_number: [sql.VarChar(64), row.object_number],
        title: [sql.NVarChar(300), row.title],
        artist: [sql.NVarChar(300), row.artist],
        image_url: [sql.NVarChar(1000), row.image_url],
        visited: [sql.Bit, row.visited],
        note: [sql.NVarChar(1000), row.note],
        created_at: [sql.DateTime2, new Date(row.created_at)],
        updated_at: [sql.DateTime2, new Date(row.updated_at)],
      }).query(`
        INSERT INTO dbo.waypoints (id, visitor_id, place_id, level_id, room_number, object_number,
                                   title, artist, image_url, visited, note, created_at, updated_at)
        VALUES (@id, @visitor_id, @place_id, @level_id, @room_number, @object_number,
                @title, @artist, @image_url, @visited, @note, @created_at, @updated_at)`)
      return this.get(row.id, row.visitor_id)
    },
    async update(wpId, visitorId, { visited, note, updated_at }) {
      const result = await request({
        id: id(wpId),
        visitor_id: visitor(visitorId),
        visited: [sql.Bit, visited],
        note: [sql.NVarChar(1000), note],
        updated_at: [sql.DateTime2, new Date(updated_at)],
      }).query(`
        UPDATE dbo.waypoints SET visited = @visited, note = @note, updated_at = @updated_at
        WHERE id = @id AND visitor_id = @visitor_id`)
      return result.rowsAffected[0] ? this.get(wpId, visitorId) : null
    },
    async remove(wpId, visitorId) {
      const result = await request({ id: id(wpId), visitor_id: visitor(visitorId) }).query(
        'DELETE FROM dbo.waypoints WHERE id = @id AND visitor_id = @visitor_id',
      )
      return result.rowsAffected[0] > 0
    },
  }
}
