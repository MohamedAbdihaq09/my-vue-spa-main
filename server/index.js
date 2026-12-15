// ─────────────────────────────────────────────────────────────
// SMK Wayfinder – backend (REST API)
//
// Start:  npm run server          (lytter på http://localhost:3001)
//
// Endpoints:
//   GET    /api/health
//   GET    /api/waypoints?visitorId=…&lang=da
//   POST   /api/waypoints                       body: { visitorId, placeId, title, … }
//   PATCH  /api/waypoints/:id?visitorId=…       body: { visited?, note? }
//   DELETE /api/waypoints/:id?visitorId=…
//   GET    /api/places/:placeCode/directions?lang=da
//
// Kun Node's indbyggede http-modul + mysql2 til databasen.
// ─────────────────────────────────────────────────────────────

import { createServer } from 'node:http'
import { createDatabase } from './db/index.js'

// Læs .env, hvis den findes (Node 20.12+).
try {
  process.loadEnvFile?.('.env')
} catch {
  /* ingen .env – fint */
}

const PORT = Number(process.env.PORT) || 3001
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*'
const MAX_BODY = 16 * 1024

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

// Tekst: trimmes og afkortes til databasens feltlængde. Tom tekst bliver null.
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

function year(value) {
  const n = Number(value)
  return Number.isInteger(n) && n > -3000 && n < 3000 ? n : null
}

const language = (url) => (url.searchParams.get('lang') || 'en').slice(0, 2).toLowerCase()
const visitorFrom = (url) => text(url.searchParams.get('visitorId'), 64, { required: true, field: 'visitorId' })

// Body fra frontend -> rent dataobjekt til databasen
function waypointFromBody(body) {
  const imageUrl = text(body.imageUrl, 500, { field: 'imageUrl' })
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) throw new HttpError(400, 'imageUrl skal være en https-adresse')

  const artists = Array.isArray(body.artists) ? body.artists.slice(0, 10) : []
  return {
    visitorKey: text(body.visitorId, 64, { required: true, field: 'visitorId' }),
    lang: text(body.lang, 2, { field: 'lang' }),
    placeId: text(body.placeId, 40, { required: true, field: 'placeId' }),
    levelId: text(body.levelId, 20, { field: 'levelId' }),
    roomNumber: text(body.roomNumber, 10, { field: 'roomNumber' }),
    objectNumber: text(body.objectNumber, 30, { field: 'objectNumber' }),
    title: text(body.title, 300, { required: true, field: 'title' }),
    year: year(body.year),
    imageUrl,
    artists: artists
      .map((a) => ({
        name: text(a?.name, 120, { field: 'artist.name' }),
        nationality: text(a?.nationality, 60, { field: 'artist.nationality' }),
        birthYear: year(a?.birthYear),
        deathYear: year(a?.deathYear),
      }))
      .filter((a) => a.name),
    visited: body.visited === true,
    note: text(body.note, 500, { field: 'note' }),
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
      return send(res, 200, await db.list(visitorFrom(url), language(url)))
    }
    if (req.method === 'POST') {
      const { created, item } = await db.create(waypointFromBody(await readJson(req)))
      return send(res, created ? 201 : 200, item)
    }
  }

  const waypoint = path.match(/^\/api\/waypoints\/([\w-]{1,64})$/)
  if (waypoint) {
    const id = waypoint[1]
    const visitorKey = visitorFrom(url)

    if (req.method === 'PATCH') {
      const current = await db.get(id, visitorKey, language(url))
      if (!current) throw new HttpError(404, 'Waypoint findes ikke')
      const body = await readJson(req)
      if (body.visited !== undefined && typeof body.visited !== 'boolean') {
        throw new HttpError(400, 'visited skal være true eller false')
      }
      const item = await db.update(
        id,
        visitorKey,
        {
          visited: body.visited ?? current.visited,
          note: body.note !== undefined ? text(body.note, 500, { field: 'note' }) : current.note,
        },
        language(url),
      )
      return send(res, 200, item)
    }

    if (req.method === 'DELETE') {
      if (!(await db.remove(id, visitorKey))) throw new HttpError(404, 'Waypoint findes ikke')
      return send(res, 204)
    }
  }

  const directions = path.match(/^\/api\/places\/([\w-]{1,40})\/directions$/)
  if (directions && req.method === 'GET') {
    return send(res, 200, { steps: await db.directions(directions[1], language(url)) })
  }

  throw new HttpError(404, 'Ikke fundet')
}

// ---------------------------------------------------------------- start

const db = await createDatabase()

const server = createServer(async (req, res) => {
  try {
    await handle(db, req, res)
  } catch (error) {
    const status = error.status || 500
    if (status === 500) console.error(error)
    send(res, status, { error: status === 500 ? 'Serverfejl' : error.message })
  }
})

server.listen(PORT, () => {
  console.log(`SMK Wayfinder API kører på http://localhost:${PORT}/api (database: ${db.name})`)
})
