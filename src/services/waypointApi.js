// ─────────────────────────────────────────────────────────────
// waypointApi.js
// Snakker med vores egen backend (server/), som gemmer waypoints i SQL.
//
// Adressen kommer fra VITE_API_URL (se .env.example). Under udvikling
// sender Vite alle kald til /api videre til backend (se vite.config.js).
// ─────────────────────────────────────────────────────────────

const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')
const TIMEOUT_MS = 6000

// Fejl, der betyder "serveren er ikke klar" (ingen forbindelse, timeout, 404, 5xx).
// Så gemmer appen lokalt i stedet og prøver igen senere.
export class ServerUnavailableError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ServerUnavailableError'
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    throw new ServerUnavailableError(error?.message || 'Ingen forbindelse til serveren')
  } finally {
    clearTimeout(timer)
  }

  // Vite svarer med HTML (index.html), når der ikke kører en backend bag /api.
  const isJson = response.headers.get('content-type')?.includes('application/json')
  if (response.status === 404 && !isJson) throw new ServerUnavailableError('API ikke fundet')
  if (response.status >= 500) throw new ServerUnavailableError(`Serverfejl ${response.status}`)
  if (response.status === 204) return null

  const data = isJson ? await response.json() : null
  if (!isJson) throw new ServerUnavailableError('Serveren svarede ikke med JSON')
  if (!response.ok) {
    const error = new Error(data?.error || `Fejl ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

const q = (visitorId) => `visitorId=${encodeURIComponent(visitorId)}`

export const waypointApi = {
  health: () => request('/health'),
  list: (visitorId) => request(`/waypoints?${q(visitorId)}`),
  create: (waypoint) => request('/waypoints', { method: 'POST', body: waypoint }),
  update: (id, visitorId, changes) =>
    request(`/waypoints/${encodeURIComponent(id)}?${q(visitorId)}`, { method: 'PATCH', body: changes }),
  remove: (id, visitorId) =>
    request(`/waypoints/${encodeURIComponent(id)}?${q(visitorId)}`, { method: 'DELETE' }),
}
