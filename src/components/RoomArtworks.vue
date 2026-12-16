<template>
  <div class="room-art" :aria-busy="status === 'loading'">
    <!-- Kort overblik over salen fra SMK's data -->
    <div v-if="status === 'ready' && artworks.length" class="art-summary">
      <p class="art-summary-line">
        <strong>{{ summary.count }} {{ summary.count === 1 ? t('art.countOne') : t('art.count') }}</strong>
        <span v-if="withoutImage.length"> · {{ t('art.withImageCount', { count: withImage.length }) }}</span>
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

    <ul v-else-if="status === 'ready' && withImage.length" class="art-grid" role="list">
      <li v-for="(art, index) in visibleArtworks" :key="art.objectNumber" class="art-card">
        <button class="art-card-open" type="button" @click="activeArtwork = art">
          <!-- Skinner (is-waiting), indtil billedet er hentet – SMK's billedserver kan være langsom -->
          <span class="art-card-media" :class="{ 'is-waiting': !loaded[art.objectNumber] }">
            <img
              class="art-card-image"
              :src="useFallback[art.objectNumber] ? art.thumbnailFallback : art.thumbnail"
              alt=""
              :loading="index < 4 ? 'eager' : 'lazy'"
              decoding="async"
              @load="checkImage(art.objectNumber, $event)"
              @error="onImageError(art)"
            />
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

    <div v-if="status === 'ready' && withImage.length > visibleCount" class="art-more">
      <button class="secondary-button" type="button" @click="visibleCount += PAGE_SIZE">
        {{ t('art.showMore', { count: Math.min(PAGE_SIZE, withImage.length - visibleCount) }) }}
      </button>
    </div>

    <!-- Værker uden foto: en rolig liste i stedet for tomme kort -->
    <section v-if="status === 'ready' && withoutImage.length" class="art-nophoto" aria-labelledby="art-nophoto-title">
      <h3 id="art-nophoto-title">{{ t('art.withoutImageTitle', { count: withoutImage.length }) }}</h3>
      <p class="muted-copy">{{ t('art.withoutImageBody') }}</p>
      <ul class="art-nophoto-list" role="list">
        <li v-for="art in withoutImage" :key="art.objectNumber" class="art-nophoto-item">
          <button class="art-nophoto-open" type="button" @click="activeArtwork = art">
            <span class="art-nophoto-title">{{ art.title || t('art.untitled') }}</span>
            <span class="art-card-meta">
              {{ art.artist || t('art.unknownArtist') }}<template v-if="art.date"> · {{ art.date }}</template>
            </span>
          </button>
          <WaypointButton compact :target="targetFor(art)" />
        </li>
      </ul>
    </section>

    <p class="art-source">
      {{ t('art.source') }}
      <a :href="searchUrl" target="_blank" rel="noopener noreferrer">{{ t('art.seeAll') }} ↗</a>
    </p>

    <ArtworkDialog
      :artwork="activeArtwork"
      :place="place"
      :room-label="roomLabel"
      :scanned="focusFromScan && isFocus(activeArtwork)"
      @close="onDialogClose"
    />
  </div>
</template>

<script>
import { t, locale } from '../i18n.js'
import { fetchArtwork, fetchRoomArtworks, roomLocationName } from '../services/smkApi.js'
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
    // SMK-nummer fra qr kode, som gæsten lige har scannet. Hvis det matcher et værk i listen, åbnes dialogen automatisk
    focusObject: { type: String, default: '' },
    // true = værket kommer fra en scannet QR-kode (viser "Du står ved dette værk")
    focusFromScan: { type: Boolean, default: false },
  },
  emits: ['count', 'focus-closed'],
  data() {
    return {
      PAGE_SIZE,
      status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
      artworks: [],
      summary: null,
      activeArtwork: null,
      visibleCount: PAGE_SIZE,
      failed: {},
      loaded: {},
      useFallback: {},
    }
  },
  computed: {
    roomLabel() {
      return t('map.roomName', { number: this.roomNumber })
    },
    place() {
      return { placeId: this.placeId, levelId: this.levelId, roomNumber: this.roomNumber }
    },
    // Værker med et foto, der rent faktisk kan vises
    withImage() {
      return this.artworks.filter((art) => art.thumbnail && !this.failed[art.objectNumber])
    },
    // Værker uden foto, eller hvor fotoet fejlede eller var tomt
    withoutImage() {
      return this.artworks.filter((art) => !art.thumbnail || this.failed[art.objectNumber])
    },
    visibleArtworks() {
      return this.withImage.slice(0, this.visibleCount)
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
    focusObject(value) {
      if (!value) this.focusedFor = '' // klar til at samme QR-kode kan scannes igen
      this.applyFocus()
    },
  },
  beforeUnmount() {
    this.controller?.abort()
  },
  methods: {
    t,
    reset() {
      this.activeArtwork = null
      this.focusedFor = ''
      this.visibleCount = PAGE_SIZE
      this.failed = {}
      this.loaded = {}
      this.useFallback = {}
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
        this.applyFocus()
      } catch (error) {
        if (controller.signal.aborted) return
        console.warn('[SMK API]', error)
        this.status = 'error'
      }
    },
    // Åbn værket fra QR-koden. Findes det ikke i salens liste (fx flyttet),
    // hentes det direkte fra SMK, så gæsten altid ser det maleri, de scannede.
    async applyFocus() {
      const wanted = this.focusObject?.trim()
      if (!wanted || this.status !== 'ready' || this.focusedFor === wanted) return
      this.focusedFor = wanted
      const inRoom = this.artworks.find((art) => art.objectNumber.toLowerCase() === wanted.toLowerCase())
      if (inRoom) {
        this.activeArtwork = inRoom
        return
      }
      try {
        const art = await fetchArtwork(wanted, { locale: this.lang })
        if (art && this.focusObject === wanted) this.activeArtwork = art
      } catch (error) {
        console.warn('[SMK API] kunne ikke hente det scannede værk', error)
      }
    },
    // Er dette værket fra QR-koden, gæsten lige har scannet?
    isFocus(art) {
      return Boolean(this.focusObject && art?.objectNumber?.toLowerCase() === this.focusObject.toLowerCase())
    },
    onDialogClose() {
      const wasFocus = this.isFocus(this.activeArtwork)
      this.activeArtwork = null
      if (wasFocus) this.$emit('focus-closed')
    },
    targetFor(art) {
      return artworkWaypoint(art, this.place)
    },
    // Et "billede" på få pixels er en tom pladsholder – behandl det som manglende foto.
    checkImage(id, event) {
      const img = event.target
      if (img.naturalWidth < 40 || img.naturalHeight < 40) this.markFailed(id)
      else this.loaded = { ...this.loaded, [id]: true }
    },
    // Fejler den lille udgave, prøver vi SMK's egen miniature, før værket ryger på listen.
    onImageError(art) {
      const id = art.objectNumber
      if (!this.useFallback[id] && art.thumbnailFallback && art.thumbnailFallback !== art.thumbnail) {
        this.useFallback = { ...this.useFallback, [id]: true }
        return
      }
      this.markFailed(id)
    },
    markFailed(id) {
      this.failed = { ...this.failed, [id]: true }
    },
  },
}
</script>
