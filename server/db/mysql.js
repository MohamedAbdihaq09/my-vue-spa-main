// MySQL-adapter til vores database "smk_wayfinder" (database/01-06).
//
// Opsætning:
//   1. Kør database/01_ … 06_ i rækkefølge i MySQL Workbench (eller mysql-klienten).
//   2. npm install            (mysql2 står i package.json)
//   3. Opret .env med DB_DRIVER=mysql, DB_HOST, DB_USER, DB_PASSWORD (se .env.example)
//   4. npm run server
//
// Alle værdier sendes som parametre (?), så der ikke kan ske SQL-injection.

const LANGUAGES = new Set(['da', 'en', 'de', 'it', 'sv', 'es', 'ru'])

// Række fra sp_GetWaypoints / SELECT_ONE -> JSON til frontend
function toClient(row) {
  const iso = (value) => (value ? new Date(value).toISOString() : null)
  return {
    id: String(row.WaypointID),
    placeId: row.PlaceCode,
    levelId: row.LevelCode,
    roomNumber: row.RoomNumber,
    objectNumber: row.SmkObjectNumber,
    title: row.Title,
    artist: row.Artists,
    imageUrl: row.ImageUrl,
    visited: Boolean(row.Visited),
    note: row.Note,
    createdAt: iso(row.CreatedAt),
    updatedAt: iso(row.UpdatedAt),
  }
}

// Samme kolonner som sp_GetWaypoints, men for ét waypoint
const SELECT_ONE = `
  SELECT w.WaypointID, w.PlaceCode, w.RoomNumber, w.LevelCode, w.SmkObjectNumber,
         COALESCE(w.ArtworkTitle, ptl.Name, pte.Name, w.PlaceCode) AS Title,
         w.Artists, w.ImageUrl, w.Visited, w.Note, w.CreatedAt, w.UpdatedAt
  FROM vw_Waypoint w
  LEFT JOIN PlaceText ptl ON ptl.PlaceID = w.PlaceID AND ptl.LanguageCode = ?
  LEFT JOIN PlaceText pte ON pte.PlaceID = w.PlaceID AND pte.LanguageCode = 'en'
  WHERE w.WaypointID = ? AND w.VisitorKey = ?`

export async function createMysqlAdapter(env) {
  let mysql
  try {
    mysql = (await import('mysql2/promise')).default
  } catch {
    throw new Error('Pakken "mysql2" er ikke installeret. Kør: npm install')
  }

  const pool = mysql.createPool({
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'smk_wayfinder',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: false,
    // Hosted MySQL (fx Simply) kræver krypteret forbindelse. Slå til med DB_SSL=true.
    // DB_SSL=skip-verify krypterer stadig, men tjekker ikke serverens certifikat.
    ...(env.DB_SSL === 'true' && { ssl: { rejectUnauthorized: true } }),
    ...(env.DB_SSL === 'skip-verify' && { ssl: { rejectUnauthorized: false } }),
  })

  // Tjek forbindelsen med det samme, så fejl ses ved opstart.
  await pool.query('SELECT 1')

  const lang = (value) => (LANGUAGES.has(value) ? value : 'en')

  async function getOne(conn, id, visitorKey, language) {
    const [rows] = await conn.query(SELECT_ONE, [lang(language), id, visitorKey])
    return rows[0] ? toClient(rows[0]) : null
  }

  return {
    name: 'mysql',

    async list(visitorKey, language) {
      // CALL giver [resultat, info] tilbage – selve rækkerne ligger i første element.
      const [results] = await pool.query('CALL sp_GetWaypoints(?, ?)', [visitorKey, lang(language)])
      return results[0].map(toClient)
    },

    // Gemmer gæst, værk, kunstnere og waypoint i én transaktion.
    async create(data) {
      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()

        // 1) Gæsten (oprettes første gang, ellers genbruges den)
        const [visitor] = await conn.query(
          `INSERT INTO Visitor (VisitorKey, LanguageCode) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE VisitorID = LAST_INSERT_ID(VisitorID), LanguageCode = VALUES(LanguageCode)`,
          [data.visitorKey, LANGUAGES.has(data.lang) ? data.lang : null],
        )
        const visitorId = visitor.insertId

        // 2) Stedet skal findes i Place-tabellen
        const [places] = await conn.query('SELECT PlaceID, CollectionID FROM Place WHERE PlaceCode = ?', [data.placeId])
        if (!places.length) {
          const error = new Error(`Stedet "${data.placeId}" findes ikke i databasen`)
          error.status = 400
          throw error
        }
        const { PlaceID: placeId, CollectionID: collectionId } = places[0]

        // 3) Værket fra SMK gemmes/opdateres. Flytter det sal, logger triggeren det.
        let artworkId = null
        if (data.objectNumber) {
          const [artwork] = await conn.query(
            `INSERT INTO Artwork (SmkObjectNumber, Title, ProductionYear, ImageUrl, CollectionID, PlaceID)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE ArtworkID      = LAST_INSERT_ID(ArtworkID),
                                     Title          = VALUES(Title),
                                     ProductionYear = COALESCE(VALUES(ProductionYear), ProductionYear),
                                     ImageUrl       = COALESCE(VALUES(ImageUrl), ImageUrl),
                                     CollectionID   = COALESCE(CollectionID, VALUES(CollectionID)),
                                     PlaceID        = VALUES(PlaceID)`,
            [data.objectNumber, data.title, data.year, data.imageUrl, collectionId, placeId],
          )
          artworkId = artwork.insertId

          for (const artist of data.artists) {
            const [saved] = await conn.query(
              `INSERT INTO Artist (Name, Nationality, BirthYear, DeathYear) VALUES (?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE ArtistID    = LAST_INSERT_ID(ArtistID),
                                       Nationality = COALESCE(Nationality, VALUES(Nationality)),
                                       BirthYear   = COALESCE(BirthYear, VALUES(BirthYear)),
                                       DeathYear   = COALESCE(DeathYear, VALUES(DeathYear))`,
              [artist.name, artist.nationality, artist.birthYear, artist.deathYear],
            )
            await conn.query('INSERT IGNORE INTO ArtworkArtist (ArtworkID, ArtistID) VALUES (?, ?)', [
              artworkId,
              saved.insertId,
            ])
          }
        }

        // 4) Findes waypointet allerede, gives det eksisterende tilbage
        const [existing] = await conn.query(
          'SELECT WaypointID FROM Waypoint WHERE VisitorID = ? AND PlaceID = ? AND ArtworkID <=> ?',
          [visitorId, placeId, artworkId],
        )
        let waypointId = existing[0]?.WaypointID
        const created = !waypointId
        if (created) {
          const [inserted] = await conn.query(
            'INSERT INTO Waypoint (VisitorID, PlaceID, ArtworkID, Visited, Note) VALUES (?, ?, ?, ?, ?)',
            [visitorId, placeId, artworkId, data.visited, data.note],
          )
          waypointId = inserted.insertId
        }

        await conn.commit()
        return { created, item: await getOne(conn, waypointId, data.visitorKey, data.lang) }
      } catch (error) {
        await conn.rollback()
        throw error
      } finally {
        conn.release()
      }
    },

    async update(id, visitorKey, { visited, note }, language) {
      const [result] = await pool.query(
        `UPDATE Waypoint w JOIN Visitor v ON v.VisitorID = w.VisitorID
         SET w.Visited = ?, w.Note = ?
         WHERE w.WaypointID = ? AND v.VisitorKey = ?`,
        [visited, note, id, visitorKey],
      )
      if (!result.affectedRows) return null
      return getOne(pool, id, visitorKey, language)
    },

    async get(id, visitorKey, language) {
      return getOne(pool, id, visitorKey, language)
    },

    async remove(id, visitorKey) {
      const [result] = await pool.query(
        `DELETE w FROM Waypoint w JOIN Visitor v ON v.VisitorID = w.VisitorID
         WHERE w.WaypointID = ? AND v.VisitorKey = ?`,
        [id, visitorKey],
      )
      return result.affectedRows > 0
    },

    // Trin-for-trin-vejledning fra databasen (sp_GetDirections i 05_smk_procedures.sql)
    async directions(placeCode, language) {
      const [results] = await pool.query('CALL sp_GetDirections(?, ?)', [placeCode, lang(language)])
      return results[0].map((row) => ({ step: row.StepNo, text: row.Instruction, language: row.LanguageCode }))
    },
  }
}
