// ─────────────────────────────────────────────────────────────
// SMK Wayfinder – backend (REST API til waypoints)
//
// Start:  npm run server          (lytter på http://localhost:3001)
//
// Endpoints:
//   GET    /api/health
//   GET    /api/waypoints?visitorId=...
//   POST   /api/waypoints                 body: { visitorId, placeId, title, ... }
//   PATCH  /api/waypoints/:id?visitorId=  body: { visited?, note? }
//   DELETE /api/waypoints/:id?visitorId=
//
// Ingen eksterne pakker: kun Node's indbyggede http-modul.
// ─────────────────────────────────────────────────────────────

import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { createDatabase } from './db/index.js'

// Læs .env, hvis den findes (Node 20.12+). Ellers bruges standardværdierne.
try {
  process.loadEnvFile?.('.env')
} catch {
  /* ingen .env – fint */
}

const PORT = Number(process.env.PORT) || 3001
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*'
const MAX_BODY = 16 * 1024 // 16 KB er rigeligt til et waypoint

// ---------------------------------------------------------------- hjælpere

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function send(res, status, data) {
  const headers = {
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
  if (data === undefined) {
    res.writeHead(status, headers)
    return res.end()
  }
  res.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function readJson(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'Forespørgslen er for stor')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Ugyldig JSON')
  }
}

// Tekst: trimmes og afkortes. Tom tekst bliver null.
function text(value, max, { required = false, field } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} er påkrævet`)
    return null
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} skal være tekst`)
  const trimmed = value.trim().slice(0, max)
  if (required && !trimmed) throw new HttpError(400, `${field} er påkrævet`)
  return trimmed || null
}

function visitorFrom(url) {
  return text(url.searchParams.get('visitorId'), 64, { required: true, field: 'visitorId' })
}

// Database-række -> JSON til frontend (camelCase).
function toClient(row) {
  const iso = (value) => (value ? new Date(value).toISOString() : null)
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
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

// ---------------------------------------------------------------- routes

async function handle(db, req, res) {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname.replace(/\/+$/, '')

  if (req.method === 'OPTIONS') return send(res, 204)

  if (path === '/api/health' && req.method === 'GET') {
    return send(res, 200, { ok: true, database: db.name })
  }

  if (path === '/api/waypoints') {
    if (req.method === 'GET') {
      const rows = await db.list(visitorFrom(url))
      return send(res, 200, rows.map(toClient))
    }

    if (req.method === 'POST') {
      const body = await readJson(req)
      const visitorId = text(body.visitorId, 64, { required: true, field: 'visitorId' })
      const placeId = text(body.placeId, 64, { required: true, field: 'placeId' })
      const objectNumber = text(body.objectNumber, 64, { field: 'objectNumber' })

      // Samme sal/værk to gange giver det eksisterende waypoint tilbage.
      const existing = await db.find(visitorId, placeId, objectNumber)
      if (existing) return send(res, 200, toClient(existing))

      const imageUrl = text(body.imageUrl, 1000, { field: 'imageUrl' })
      if (imageUrl && !/^https:\/\//i.test(imageUrl)) throw new HttpError(400, 'imageUrl skal være en https-adresse')

      const now = new Date().toISOString()
      const row = await db.insert({
        id: randomUUID(),
        visitor_id: visitorId,
        place_id: placeId,
        level_id: text(body.levelId, 16, { field: 'levelId' }),
        room_number: text(body.roomNumber, 16, { field: 'roomNumber' }),
        object_number: objectNumber,
        title: text(body.title, 300, { required: true, field: 'title' }),
        artist: text(body.artist, 300, { field: 'artist' }),
        image_url: imageUrl,
        visited: body.visited === true,
        note: text(body.note, 1000, { field: 'note' }),
        created_at: now,
        updated_at: now,
      })
      return send(res, 201, toClient(row))
    }
  }

  const match = path.match(/^\/api\/waypoints\/([\w-]{1,64})$/)
  if (match) {
    const id = match[1]
    const visitorId = visitorFrom(url)

    if (req.method === 'PATCH') {
      const current = await db.get(id, visitorId)
      if (!current) throw new HttpError(404, 'Waypoint findes ikke')
      const body = await readJson(req)
      if (body.visited !== undefined && typeof body.visited !== 'boolean') {
        throw new HttpError(400, 'visited skal være true eller false')
      }
      const row = await db.update(id, visitorId, {
        visited: body.visited ?? Boolean(current.visited),
        note: body.note !== undefined ? text(body.note, 1000, { field: 'note' }) : current.note,
        updated_at: new Date().toISOString(),
      })
      return send(res, 200, toClient(row))
    }

    if (req.method === 'DELETE') {
      const removed = await db.remove(id, visitorId)
      if (!removed) throw new HttpError(404, 'Waypoint findes ikke')
      return send(res, 204)
    }
  }

  throw new HttpError(404, 'Ikke fundet')
}

// ---------------------------------------------------------------- start

const db = await createDatabase()

const server = createServer(async (req, res) => {
  try {
    await handle(db, req, res)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (status === 500) console.error(error)
    send(res, status, { error: status === 500 ? 'Serverfejl' : error.message })
  }
})

server.listen(PORT, () => {
  console.log(`SMK Wayfinder API kører på http://localhost:${PORT}/api (database: ${db.name})`)
})
