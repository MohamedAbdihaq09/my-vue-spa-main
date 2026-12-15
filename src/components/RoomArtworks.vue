<template>
  <section class="room-art" aria-labelledby="room-art-title" :aria-busy="status === 'loading'">
    <div class="section-heading">
      <div>
        <p class="eyebrow">{{ t('art.eyebrow') }}</p>
        <h2 id="room-art-title">{{ t('art.title', { room: roomLabel }) }}</h2>
      </div>
      <span class="section-kicker">{{ levelName }}</span>
    </div>

    <!-- Overblik over rummet: hvad SMK's data siger om salen. -->
    <div
      v-if="status === 'loading' || (status === 'ready' && artworks.length)"
      class="room-summary"
      :class="{ 'is-loading': status === 'loading' }"
    >
      <template v-if="status === 'ready'">
        <div class="room-stat">
          <span class="room-stat-value">{{ summary.count }}</span>
          <span class="room-stat-label">{{ summary.count === 1 ? t('art.countOne') : t('art.count') }}</span>
        </div>
        <div v-if="summary.period" class="room-stat">
          <span class="room-stat-value">{{ summary.period }}</span>
          <span class="room-stat-label">{{ t('art.period') }}</span>
        </div>
        <div class="room-stat">
          <span class="room-stat-value">{{ summary.artists.length }}</span>
          <span class="room-stat-label">{{ summary.artists.length === 1 ? t('art.artistsOne') : t('art.artists') }}</span>
        </div>
        <div v-if="summary.types.length" class="room-stat is-wide">
          <span class="room-stat-label">{{ t('art.types') }}</span>
          <span class="room-chip-row">
            <span v-for="type in summary.types.slice(0, 4)" :key="type.name" class="room-chip">
              {{ type.name }} <b>{{ type.count }}</b>
            </span>
          </span>
        </div>
        <div v-if="summary.artists.length" class="room-stat is-full">
          <span class="room-stat-label">{{ t('art.artistsLabel') }}</span>
          <span class="room-chip-row">
            <span v-for="artist in summary.artists.slice(0, 8)" :key="artist.name" class="room-chip">
              {{ artist.name }}<b v-if="artist.count > 1">{{ artist.count }}</b>
            </span>
            <span v-if="summary.artists.length > 8" class="room-chip is-more">
              +{{ summary.artists.length - 8 }}
            </span>
          </span>
        </div>
      </template>
      <template v-else-if="status === 'loading'">
        <div v-for="n in 3" :key="n" class="room-stat is-skeleton" aria-hidden="true">
          <span class="skeleton-line is-big"></span>
          <span class="skeleton-line"></span>
        </div>
        <span class="visually-hidden" role="status">{{ t('art.loading') }}</span>
      </template>
    </div>

    <!-- Værkerne -->
    <div v-if="status === 'loading'" class="art-grid" aria-hidden="true">
      <div v-for="n in 6" :key="n" class="art-card is-skeleton">
        <div class="art-card-media"></div>
        <div class="art-card-body">
          <span class="skeleton-line is-big"></span>
          <span class="skeleton-line"></span>
        </div>
      </div>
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
        <button class="art-card-open" type="button" @click="open(art)">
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

    <ArtworkDialog
      :artwork="activeArtwork"
      :place="place"
      :room-label="roomLabel"
      @close="activeArtwork = null"
    />
  </section>
</template>

<script>
import { t, locale } from '../i18n.js'
import { fetchRoomArtworks, roomLocationName } from '../services/smkApi.js'
import ArtworkDialog from './ArtworkDialog.vue'
import WaypointButton from './WaypointButton.vue'

const PAGE_SIZE = 12

export default {
  name: 'RoomArtworks',
  components: { ArtworkDialog, WaypointButton },
  props: {
    roomNumber: { type: String, required: true },
    placeId: { type: String, required: true },
    levelId: { type: String, default: null },
    levelName: { type: String, default: '' },
  },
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
    // Samme søgning på SMK's egen side, så gæsten kan se mere.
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
      // Afbryd en tidligere forespørgsel, så et langsomt svar fra et andet rum aldrig vises.
      this.controller?.abort()
      const controller = new AbortController()
      this.controller = controller
      this.status = 'loading'

      try {
        const result = await fetchRoomArtworks(this.roomNumber, {
          locale: this.lang,
          signal: controller.signal,
          force,
        })
        if (controller.signal.aborted) return
        this.artworks = result.artworks
        this.summary = result.summary
        this.status = 'ready'
      } catch (error) {
        if (controller.signal.aborted) return
        console.warn('[SMK API]', error)
        this.status = 'error'
      }
    },
    open(art) {
      this.activeArtwork = art
    },
    targetFor(art) {
      return {
        ...this.place,
        objectNumber: art.objectNumber,
        title: art.title || t('art.untitled'),
        artist: art.artist || null,
        imageUrl: art.thumbnail || null,
      }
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
