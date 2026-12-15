// Fælles hjælpere til navne på steder og til waypoint-data.
// Bruges af kortet, waypoint-siden og værk-komponenterne.

import { t } from '../i18n.js'
import { places } from '../data/smkFloorPlans.js'

const byId = new Map(places.map((place) => [place.id, place]))

export function getPlace(id) {
  return byId.get(id) ?? null
}

// i18n-opslag med reserve, når nøglen mangler (t() giver så nøglen tilbage).
function tx(key, fallback, params) {
  const value = t(key, params)
  return typeof value === 'string' && value !== key && value !== '' ? value : fallback
}

export function levelName(levelId) {
  return levelId ? t(`map.levels.${levelId}`) : ''
}

export function placeName(id) {
  const place = byId.get(id)
  if (!place) return id
  const fallback = place.number ? t('map.roomName', { number: place.number }) : place.name
  return tx(`places.${id}.name`, fallback)
}

// "Sal 204 · 1. sal"
export function describePlace(id) {
  const place = byId.get(id)
  if (!place) return ''
  const level = levelName(place.levelId)
  return level ? `${placeName(id)} · ${level}` : placeName(id)
}

// Data til et waypoint for et værk fra SMK's API.
export function artworkWaypoint(art, place) {
  return {
    ...place, // { placeId, levelId, roomNumber }
    objectNumber: art.objectNumber,
    title: art.title || t('art.untitled'),
    artist: art.artist || null,
    year: art.startYear ?? null,
    artists: art.artists.map(({ name, nationality, birthYear, deathYear }) => ({
      name,
      nationality: nationality || null,
      birthYear: birthYear ?? null,
      deathYear: deathYear ?? null,
    })),
    imageUrl: art.thumbnail || null,
  }
}

// SMK's placering ("Sal 217A", "Skulpturgaden") -> sted på vores plantegning, hvis det findes.
export function placeIdForLocation(location) {
  if (!location) return null
  const room = String(location).match(/^\s*sal\s*([0-9]+[a-z]?)\s*$/i)
  if (room) {
    const id = `room-${room[1].toLowerCase()}`
    return byId.has(id) ? id : null
  }
  const name = String(location).toLowerCase()
  for (const place of byId.values()) {
    if (place.kind !== 'room' && place.levelId && name.includes(place.name.toLowerCase())) return place.id
    if (place.kind !== 'room' && place.levelId && name.includes(place.id)) return place.id
  }
  return null
}
