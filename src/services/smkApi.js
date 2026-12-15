// ─────────────────────────────────────────────────────────────
// smkApi.js
// Henter værker fra SMK's åbne API (https://api.smk.dk) for én sal.
//
// SMK registrerer, hvor et værk hænger, i feltet `current_location_name`
// (fx "Sal 204"). Feltet findes kun, når værket er udstillet.
// Vi filtrerer derfor søgningen på det felt og tjekker resultatet igen
// i browseren, så kun værker fra præcis den sal bliver vist.
//
// Dokumentation: https://www.smk.dk/article/smk-api/
//                https://api.smk.dk/api/v1/docs
// ─────────────────────────────────────────────────────────────

const API_BASE = 'https://api.smk.dk/api/v1'
const ROWS = 100 // en sal har sjældent flere værker end dette
const TIMEOUT_MS = 12000
const CACHE_TTL_MS = 10 * 60 * 1000 // svar gemmes i 10 minutter

const cache = new Map()

// SMK's API kan kun levere tekster på dansk og engelsk.
export function apiLanguage(locale) {
  return locale === 'da' ? 'da' : 'en'
}

// "204" -> "Sal 204", "217A" -> "Sal 217A"
export function roomLocationName(roomNumber) {
  return `Sal ${String(roomNumber).toUpperCase()}`
}

// Sammenligner "Sal 217 A", "sal 217a" og "217A" som det samme rum.
function normalizeLocation(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^sal/, '')
}

// ---------------------------------------------------------------- fetch

// fetch med timeout, der også respekterer et signal udefra (fx når brugeren skifter rum).
async function fetchJson(url, signal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), TIMEOUT_MS)
  const abortFromOutside = () => controller.abort(signal.reason)
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason)
    else signal.addEventListener('abort', abortFromOutside, { once: true })
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`SMK API svarede ${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abortFromOutside)
  }
}

// Bygges med encodeURIComponent (mellemrum = %20, ikke "+"), så filteret
// "[current_location_name:Sal 204]" når frem præcis som skrevet.
function searchUrl({ keys = '*', filters = [], lang }) {
  const params = { keys, offset: 0, rows: ROWS, lang }
  if (filters.length) params.filters = filters.map((f) => `[${f}]`).join(',')
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&')
  return `${API_BASE}/art/search/?${query}`
}

// ---------------------------------------------------------------- normalisering

const year = (value) => {
  const match = String(value ?? '').match(/-?\d{4}/)
  return match ? Number(match[0]) : null
}

function pickTitle(titles, lang) {
  if (!Array.isArray(titles) || !titles.length) return ''
  const wanted = lang === 'da' ? ['da', 'dansk', 'danish'] : ['en', 'engelsk', 'english']
  const match = titles.find((t) => wanted.includes(String(t.language ?? '').toLowerCase()))
  return (match ?? titles[0]).title ?? ''
}

function pickArtists(production) {
  if (!Array.isArray(production)) return []
  return production
    .filter((p) => p?.creator)
    .map((p) => {
      const born = year(p.creator_date_of_birth)
      const died = year(p.creator_date_of_death)
      return {
        name: p.creator,
        lifespan: born && died ? `${born}–${died}` : born ? `f. ${born}` : '',
        nationality: p.creator_nationality ?? '',
        birthYear: born,
        deathYear: died,
      }
    })
}

function pickDate(productionDate) {
  const first = Array.isArray(productionDate) ? productionDate[0] : null
  if (!first) return { label: '', start: null, end: null }
  const start = year(first.start)
  const end = year(first.end)
  let label = first.period ?? ''
  if (!label && start) label = end && end !== start ? `${start}–${end}` : String(start)
  return { label, start, end: end ?? start }
}

function pickTechnique(techniques) {
  if (!Array.isArray(techniques)) return ''
  return techniques
    .map((t) => (typeof t === 'string' ? t : t?.technique))
    .filter(Boolean)
    .join(', ')
}

function pickDimensions(dimensions) {
  if (!Array.isArray(dimensions)) return ''
  const values = dimensions.filter((d) => d?.value != null && d.value !== '').slice(0, 2)
  if (!values.length) return ''
  const unit = values[0].unit ?? ''
  return `${values.map((d) => d.value).join(' × ')}${unit ? ` ${unit}` : ''}`
}

function pickDescription(item) {
  if (Array.isArray(item.content_description) && item.content_description[0]) {
    return item.content_description[0]
  }
  const label = Array.isArray(item.labels) ? item.labels.find((l) => l?.text) : null
  return label?.text ?? ''
}

// SMK's billeder er IIIF-adresser: …/full/<størrelse>/0/default.jpg
// Vi beder om en lille udgave til kortene – serveren skal så regne langt mindre.
function iiifResize(url, size) {
  if (!url) return ''
  return /\/full\/[^/]+\/0\/default\.jpg$/.test(url)
    ? url.replace(/\/full\/[^/]+\/0\/default\.jpg$/, `/full/${size}/0/default.jpg`)
    : url
}

function largeImage(item) {
  // IIIF giver et passende stort billede i stedet for den fulde original.
  if (item.image_iiif_id) return `${item.image_iiif_id}/full/!1200,1200/0/default.jpg`
  return item.image_thumbnail ?? ''
}

export function normalizeArtwork(item, lang) {
  const artists = pickArtists(item.production)
  const date = pickDate(item.production_date)
  const width = Number(item.image_width) || null
  const height = Number(item.image_height) || null
  return {
    objectNumber: item.object_number,
    title: pickTitle(item.titles, lang),
    artists,
    artist: artists.map((a) => a.name).join(' · '),
    date: date.label,
    startYear: date.start,
    endYear: date.end,
    type: item.object_names?.[0]?.name ?? '',
    technique: pickTechnique(item.techniques),
    dimensions: pickDimensions(item.dimensions),
    description: pickDescription(item),
    location: item.current_location_name ?? '',
    // SMK har kun current_location_name på værker, der er udstillet lige nu
    onDisplay: Boolean(item.current_location_name),
    // Lille billede (ca. 400 px) til kortene; det store hentes først i dialogen.
    thumbnail: item.has_image === false ? '' : iiifResize(item.image_thumbnail ?? '', '!400,'),
    // SMK's egen miniature, hvis den lille udgave skulle fejle
    thumbnailFallback: item.has_image === false ? '' : (item.image_thumbnail ?? ''),
    image: item.has_image === false ? '' : largeImage(item),
    aspectRatio: width && height ? width / height : null,
    publicDomain: Boolean(item.public_domain),
    url: item.frontend_url || `https://open.smk.dk/artwork/image/${encodeURIComponent(item.object_number)}`,
  }
}

// ---------------------------------------------------------------- opsummering af rummet

export function summarizeRoom(artworks) {
  const artistCount = new Map()
  const types = new Map()
  let from = null
  let to = null

  for (const art of artworks) {
    for (const a of art.artists) artistCount.set(a.name, (artistCount.get(a.name) ?? 0) + 1)
    if (art.type) types.set(art.type, (types.get(art.type) ?? 0) + 1)
    if (art.startYear) from = from === null ? art.startYear : Math.min(from, art.startYear)
    if (art.endYear) to = to === null ? art.endYear : Math.max(to, art.endYear)
  }

  const byCount = (map) => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))

  return {
    count: artworks.length,
    withImage: artworks.filter((a) => a.thumbnail).length,
    period: from ? (to && to !== from ? `${from}–${to}` : String(from)) : '',
    artists: byCount(artistCount).map(([name, count]) => ({ name, count })),
    types: byCount(types).map(([name, count]) => ({ name, count })),
  }
}

// ---------------------------------------------------------------- offentlig funktion

/**
 * Henter alle udstillede værker i en sal.
 * @param {string} roomNumber  fx "204" eller "217A"
 * @param {{ locale?: string, signal?: AbortSignal, force?: boolean }} options
 * @returns {Promise<{ room: string, artworks: object[], summary: object }>}
 */
export async function fetchRoomArtworks(roomNumber, { locale = 'en', signal, force = false } = {}) {
  const lang = apiLanguage(locale)
  const location = roomLocationName(roomNumber)
  const cacheKey = `${location}|${lang}`
  const cached = cache.get(cacheKey)
  if (!force && cached && Date.now() - cached.time < CACHE_TTL_MS) return cached.value

  const wanted = normalizeLocation(location)
  const inRoom = (item) => normalizeLocation(item.current_location_name) === wanted

  // 1) Filtrér direkte på placeringen.
  let data = await fetchJson(searchUrl({ filters: [`current_location_name:${location}`], lang }), signal)
  let items = (data.items ?? []).filter(inRoom)

  // 2) Gav filteret intet, prøver vi en fritekstsøgning og filtrerer selv.
  if (!items.length) {
    data = await fetchJson(searchUrl({ keys: `"${location}"`, lang }), signal)
    items = (data.items ?? []).filter(inRoom)
  }

  // Samme værk kan i sjældne tilfælde komme to gange.
  const seen = new Set()
  const artworks = items
    .filter((item) => item.object_number && !seen.has(item.object_number) && seen.add(item.object_number))
    .map((item) => normalizeArtwork(item, lang))
    .sort((a, b) => Number(Boolean(b.thumbnail)) - Number(Boolean(a.thumbnail)) || (a.startYear ?? 9999) - (b.startYear ?? 9999))

  const value = { room: location, artworks, summary: summarizeRoom(artworks) }
  cache.set(cacheKey, { time: Date.now(), value })
  return value
}

// ---------------------------------------------------------------- ét værk (bruges ved QR-scanning)

/**
 * Henter ét værk ud fra SMK-nummeret (fx "KMS1") – også hvis det ikke længere
 * hænger i den sal, QR-koden sidder i.
 */
export async function fetchArtwork(objectNumber, { locale = 'en', signal } = {}) {
  const lang = apiLanguage(locale)
  const cacheKey = `art:${objectNumber.toUpperCase()}|${lang}`
  const cached = cache.get(cacheKey)
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) return cached.value

  const url = `${API_BASE}/art/?object_number=${encodeURIComponent(objectNumber)}&lang=${lang}`
  const data = await fetchJson(url, signal)
  const item = data.items?.[0]
  const value = item ? normalizeArtwork(item, lang) : null
  cache.set(cacheKey, { time: Date.now(), value })
  return value
}

// ---------------------------------------------------------------- søgning (siden "Find et kunstværk")

/**
 * Fritekstsøgning i SMK's samling (titel, kunstner, motiv …).
 * Med onlyOnDisplay beder vi først SMK om kun udstillede værker. Forstår API'et ikke
 * det filter, søger vi uden og sorterer selv de udstillede fra.
 */
export async function searchArtworks(query, { locale = 'en', signal, onlyOnDisplay = true } = {}) {
  const lang = apiLanguage(locale)
  const keys = query.trim()
  if (!keys) return []

  let items = []
  if (onlyOnDisplay) {
    try {
      const data = await fetchJson(searchUrl({ keys, filters: ['on_display:true'], lang }), signal)
      items = data.items ?? []
    } catch (error) {
      if (signal?.aborted) throw error
      items = [] // filteret blev ikke accepteret – prøv uden nedenfor
    }
  }
  if (!items.length) {
    const data = await fetchJson(searchUrl({ keys, lang }), signal)
    items = data.items ?? []
  }

  const results = items.filter((item) => item.object_number).map((item) => normalizeArtwork(item, lang))
  // Udstillede værker først – det er dem, gæsten kan gå hen til.
  results.sort((a, b) => Number(b.onDisplay) - Number(a.onDisplay))
  return onlyOnDisplay ? results.filter((art) => art.onDisplay) : results
}
