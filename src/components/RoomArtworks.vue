<template>
  <div class="room-art" :aria-busy="status === 'loading'">
    <!-- Kort overblik over salen fra SMK's data -->
    <div v-if="status === 'ready' && artworks.length" class="art-summary">
      <p class="art-summary-line">
        <strong>{{ summary.count }} {{ summary.count === 1 ? t('art.countOne') : t('art.count') }}</strong>
        <span v-if="summary.period"> · {{ summary.period }}</span>
        <span> · {{ summary.artists.length }} {{ summary.artists.length === 1 ? t('art.artistsOne') : t('art.artists') }}</span>
      </p>
      <div class="chip-scroller" :aria-label="t('art.artistsLabel')">
        <span v-for="artist in summary.artists.slice(0, 10)" :key="artist.name" class="room-chip">
          {{ artist.name }}<b v-if="artist.count > 1">{{ artist.count }}</b>
        </span>
      </div>
    </div>

    <div v-if="status === 'loading'" class="art-grid" aria-hidden="true">
      <div v-for="n in 4" :key="n" class="art-card is-skeleton">
        <div class="art-card-media"></div>
        <div class="art-card-body">
          <span class="skeleton-line is-big"></span>
          <span class="skeleton-line"></span>
        </div>
      </div>
      <span class="visually-hidden" role="status">{{ t('art.loading') }}</span>
    </div>

    <div v-else-if="status === 'error'" class="art-state" role="alert">
      <p class="art-state-title">{{ t('art.errorTitle') }}</p>
      <p class="muted-copy">{{ t('art.errorBody') }}</p>
      <button class="primary-button" type="button" @click="load(true)">{{ t('art.retry') }}</button>
    </div>

    <div v-else-if="status === 'ready' && !artworks.length" class="art-state">
      <p class="art-state-title">{{ t('art.emptyTitle') }}</p>
      <p class="muted-copy">{{ t('art.emptyBody', { room: roomLabel }) }}</p>
    </div>

    <ul v-else-if="status === 'ready'" class="art-grid" role="list">
      <li v-for="art in visibleArtworks" :key="art.objectNumber" class="art-card">
        <button class="art-card-open" type="button" @click="activeArtwork = art">
          <span class="art-card-media">
            <img
              v-if="art.thumbnail && !failed[art.objectNumber]"
              class="art-card-image"
              :class="{ 'is-loaded': loadedImages[art.objectNumber] }"
              :src="art.thumbnail"
              alt=""
              loading="lazy"
              decoding="async"
              @load="markLoaded(art.objectNumber)"
              @error="markFailed(art.objectNumber)"
            />
            <span v-else class="artwork-placeholder"><span>{{ t('art.noImage') }}</span></span>
          </span>
          <span class="art-card-body">
            <span class="art-card-title">{{ art.title || t('art.untitled') }}</span>
            <span class="art-card-meta">{{ art.artist || t('art.unknownArtist') }}</span>
            <span v-if="art.date" class="art-card-meta is-date">{{ art.date }}</span>
          </span>
        </button>
        <WaypointButton class="art-card-save" compact :target="targetFor(art)" />
      </li>
    </ul>

    <div v-if="status === 'ready' && artworks.length > visibleCount" class="art-more">
      <button class="secondary-button" type="button" @click="visibleCount += PAGE_SIZE">
        {{ t('art.showMore', { count: Math.min(PAGE_SIZE, artworks.length - visibleCount) }) }}
      </button>
    </div>

    <p class="art-source">
      {{ t('art.source') }}
      <a :href="searchUrl" target="_blank" rel="noopener noreferrer">{{ t('art.seeAll') }} ↗</a>
    </p>

    <ArtworkDialog :artwork="activeArtwork" :place="place" :room-label="roomLabel" @close="activeArtwork = null" />
  </div>
</template>

<script>
import { t, locale } from '../i18n.js'
import { fetchRoomArtworks, roomLocationName } from '../services/smkApi.js'
import { artworkWaypoint } from '../utils/places.js'
import ArtworkDialog from './ArtworkDialog.vue'
import WaypointButton from './WaypointButton.vue'

const PAGE_SIZE = 8

export default {
  name: 'RoomArtworks',
  components: { ArtworkDialog, WaypointButton },
  props: {
    roomNumber: { type: String, required: true },
    placeId: { type: String, required: true },
    levelId: { type: String, default: null },
  },
  emits: ['count'],
  data() {
    return {
      PAGE_SIZE,
      status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
      artworks: [],
      summary: null,
      activeArtwork: null,
      visibleCount: PAGE_SIZE,
      loadedImages: {},
      failed: {},
    }
  },
  computed: {
    roomLabel() {
      return t('map.roomName', { number: this.roomNumber })
    },
    place() {
      return { placeId: this.placeId, levelId: this.levelId, roomNumber: this.roomNumber }
    },
    visibleArtworks() {
      return this.artworks.slice(0, this.visibleCount)
    },
    searchUrl() {
      return `https://open.smk.dk/art?q=${encodeURIComponent(roomLocationName(this.roomNumber))}`
    },
    lang() {
      return locale.value
    },
  },
  watch: {
    roomNumber: { handler: 'reset', immediate: true },
    lang() {
      this.load()
    },
  },
  beforeUnmount() {
    this.controller?.abort()
  },
  methods: {
    t,
    reset() {
      this.activeArtwork = null
      this.visibleCount = PAGE_SIZE
      this.loadedImages = {}
      this.failed = {}
      this.load()
    },
    async load(force = false) {
      // Afbryd en tidligere forespørgsel, så et langsomt svar fra en anden sal aldrig vises.
      this.controller?.abort()
      const controller = new AbortController()
      this.controller = controller
      this.status = 'loading'
      this.$emit('count', null)

      try {
        const result = await fetchRoomArtworks(this.roomNumber, { locale: this.lang, signal: controller.signal, force })
        if (controller.signal.aborted) return
        this.artworks = result.artworks
        this.summary = result.summary
        this.status = 'ready'
        this.$emit('count', result.artworks.length)
      } catch (error) {
        if (controller.signal.aborted) return
        console.warn('[SMK API]', error)
        this.status = 'error'
      }
    },
    targetFor(art) {
      return artworkWaypoint(art, this.place)
    },
    markLoaded(id) {
      this.loadedImages = { ...this.loadedImages, [id]: true }
    },
    markFailed(id) {
      this.failed = { ...this.failed, [id]: true }
    },
  },
}
</script>
