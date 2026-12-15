// ─────────────────────────────────────────────────────────────
// waypoints.js (Pinia-store)
// Gæstens gemte waypoints: sale og værker, de vil se.
//
// Alt gemmes straks i browseren (localStorage), så appen virker, selvom
// SQL-serveren ikke er klar. Når serveren svarer, sendes ændringerne
// dertil ("sync"), og serverens data bliver de gældende.
//
// Gæsten er anonym (ingen login, ingen tracking): et tilfældigt id i
// browseren binder waypoints til samme telefon.
// ─────────────────────────────────────────────────────────────

import { defineStore } from 'pinia'
import { waypointApi, ServerUnavailableError } from '../services/waypointApi.js'
import { locale } from '../i18n.js'

const STORAGE_KEY = 'smk-waypoints-v1'
const VISITOR_KEY = 'smk-visitor-id'
const RETRY_MS = 30000

function randomId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// localStorage kan være slået fra (privat vindue) – så kører vi kun i hukommelsen.
const storage = {
  get(key) {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value)
    } catch {
      /* ignorer */
    }
  },
}

function visitorId() {
  let id = storage.get(VISITOR_KEY)
  if (!id) {
    id = randomId()
    storage.set(VISITOR_KEY, id)
  }
  return id
}

// Et waypoint er entydigt ud fra sal + evt. værk.
export function waypointKey({ placeId, objectNumber }) {
  return `${placeId}|${objectNumber ?? ''}`
}

// Kun de felter, serveren skal have.
function toServer(item, visitor) {
  return {
    visitorId: visitor,
    lang: locale.value,
    placeId: item.placeId,
    levelId: item.levelId ?? null,
    roomNumber: item.roomNumber ?? null,
    objectNumber: item.objectNumber ?? null,
    title: item.title,
    artist: item.artist ?? null,
    // Bruges af MySQL til at gemme værket og kunstnerne (Artwork, Artist, ArtworkArtist)
    year: item.year ?? null,
    artists: item.artists ?? [],
    imageUrl: item.imageUrl ?? null,
    visited: Boolean(item.visited),
    note: item.note ?? null,
  }
}

let retryTimer = 0
let listening = false

export const useWaypointStore = defineStore('waypoints', {
  state: () => ({
    visitorId: visitorId(),
    items: [],
    pendingDeletes: [], // server-id'er, der skal slettes, når serveren er tilbage
    server: 'unknown', // 'unknown' | 'online' | 'offline'
    syncing: false,
    loaded: false,
  }),

  getters: {
    byKey: (state) => new Map(state.items.map((item) => [waypointKey(item), item])),
    isSaved() {
      return (target) => this.byKey.has(waypointKey(target))
    },
    // Sale med mindst ét waypoint – bruges til markering på kortet.
    placeIds: (state) => new Set(state.items.map((item) => item.placeId)),
    visitedCount: (state) => state.items.filter((item) => item.visited).length,
    hasUnsynced: (state) => state.pendingDeletes.length > 0 || state.items.some((item) => item.pending),
    // Til visning: 'synced' | 'local' | 'syncing' | 'checking'
    syncStatus(state) {
      if (state.syncing) return 'syncing'
      if (state.server === 'online' && !this.hasUnsynced) return 'synced'
      if (state.server === 'unknown') return 'checking'
      return 'local'
    },
  },

  actions: {
    // Kaldes én gang, når appen starter.
    init() {
      if (this.loaded) return
      this.loaded = true
      this.loadLocal()
      this.refresh()

      if (!listening && typeof window !== 'undefined') {
        listening = true
        window.addEventListener('online', () => this.refresh())
      }
    },

    loadLocal() {
      try {
        const saved = JSON.parse(storage.get(STORAGE_KEY) ?? 'null')
        if (saved) {
          this.items = Array.isArray(saved.items) ? saved.items : []
          this.pendingDeletes = Array.isArray(saved.pendingDeletes) ? saved.pendingDeletes : []
        }
      } catch {
        this.items = []
      }
    },

    persist() {
      storage.set(STORAGE_KEY, JSON.stringify({ items: this.items, pendingDeletes: this.pendingDeletes }))
    },

    markOffline() {
      this.server = 'offline'
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => this.refresh(), RETRY_MS)
    },

    // Send lokale ændringer til serveren og hent serverens liste.
    async refresh() {
      if (this.syncing) return
      this.syncing = true
      try {
        await this.pushPending()
        const serverItems = await waypointApi.list(this.visitorId, locale.value)
        // Behold lokale waypoints, som (af en eller anden grund) stadig ikke er sendt.
        const stillLocal = this.items.filter((item) => item.pending === 'create')
        const keys = new Set(serverItems.map(waypointKey))
        this.items = [...serverItems, ...stillLocal.filter((item) => !keys.has(waypointKey(item)))]
        this.server = 'online'
        clearTimeout(retryTimer)
      } catch (error) {
        if (error instanceof ServerUnavailableError) this.markOffline()
        else console.warn('[waypoints]', error)
      } finally {
        this.syncing = false
        this.persist()
      }
    },

    // Sender ventende oprettelser, ændringer og sletninger. Stopper ved første netværksfejl.
    async pushPending() {
      for (const id of [...this.pendingDeletes]) {
        try {
          await waypointApi.remove(id, this.visitorId)
        } catch (error) {
          if (error instanceof ServerUnavailableError) throw error
          // 404 = allerede slettet; andre fejl: giv op på denne
        }
        this.pendingDeletes = this.pendingDeletes.filter((d) => d !== id)
      }

      for (const item of this.items.filter((i) => i.pending)) {
        try {
          if (item.pending === 'create') {
            const saved = await waypointApi.create(toServer(item, this.visitorId))
            this.replaceItem(item.id, saved)
          } else if (item.pending === 'update') {
            const saved = await waypointApi.update(item.id, this.visitorId, {
              visited: item.visited,
              note: item.note ?? null,
            })
            this.replaceItem(item.id, saved)
          }
        } catch (error) {
          if (error instanceof ServerUnavailableError) throw error
          console.warn('[waypoints] kunne ikke synkronisere', item, error)
          this.replaceItem(item.id, { ...item, pending: null })
        }
      }
    },

    replaceItem(id, next) {
      const index = this.items.findIndex((item) => item.id === id)
      if (index !== -1) this.items.splice(index, 1, next)
    },

    // ------------------------------------------------------------ handlinger fra UI

    async add(target) {
      if (this.isSaved(target)) return
      const item = {
        id: `local-${randomId()}`,
        placeId: target.placeId,
        levelId: target.levelId ?? null,
        roomNumber: target.roomNumber ?? null,
        objectNumber: target.objectNumber ?? null,
        title: target.title,
        artist: target.artist ?? null,
        year: target.year ?? null,
        artists: target.artists ?? [],
        imageUrl: target.imageUrl ?? null,
        visited: false,
        note: null,
        createdAt: new Date().toISOString(),
        pending: 'create',
      }
      this.items.push(item)
      this.persist()

      if (this.server === 'offline') return
      try {
        const saved = await waypointApi.create(toServer(item, this.visitorId))
        this.replaceItem(item.id, saved)
        this.server = 'online'
      } catch (error) {
        if (error instanceof ServerUnavailableError) this.markOffline()
        else console.warn('[waypoints]', error)
      } finally {
        this.persist()
      }
    },

    async remove(id) {
      const item = this.items.find((i) => i.id === id)
      if (!item) return
      this.items = this.items.filter((i) => i.id !== id)

      // Aldrig sendt til serveren? Så er det nok at fjerne det lokalt.
      if (item.pending === 'create') return this.persist()

      try {
        if (this.server === 'offline') throw new ServerUnavailableError('offline')
        await waypointApi.remove(id, this.visitorId)
      } catch (error) {
        if (error instanceof ServerUnavailableError) {
          this.pendingDeletes.push(id)
          this.markOffline()
        }
      } finally {
        this.persist()
      }
    },

    async toggle(target) {
      const existing = this.byKey.get(waypointKey(target))
      if (existing) await this.remove(existing.id)
      else await this.add(target)
    },

    async setVisited(id, visited) {
      const item = this.items.find((i) => i.id === id)
      if (!item) return
      item.visited = visited
      if (item.pending !== 'create') item.pending = 'update'
      this.persist()

      if (item.pending === 'create' || this.server === 'offline') return
      try {
        const saved = await waypointApi.update(id, this.visitorId, { visited, note: item.note ?? null })
        this.replaceItem(id, saved)
      } catch (error) {
        if (error instanceof ServerUnavailableError) this.markOffline()
      } finally {
        this.persist()
      }
    },
  },
})
