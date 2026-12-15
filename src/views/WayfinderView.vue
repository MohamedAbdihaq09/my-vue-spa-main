<template>
  <main class="page-content app-page">
    <header class="app-intro">
      <p class="eyebrow">{{ t('search.eyebrow') }}</p>
      <h1 class="app-title">{{ t('nav.find') }}</h1>
      <p class="page-intro">{{ t('search.intro') }}</p>
    </header>

    <!-- Søgefelt -->
    <form class="search-box" role="search" @submit.prevent="search(true)">
      <label class="visually-hidden" for="artwork-search">{{ t('search.label') }}</label>
      <input
        id="artwork-search"
        v-model="query"
        class="search-input"
        type="search"
        :placeholder="t('search.placeholder')"
        autocomplete="off"
        enterkeyhint="search"
        @input="onInput"
      />
      <button class="primary-button" type="submit">{{ t('search.button') }}</button>
    </form>

    <label class="search-toggle">
      <input v-model="onlyOnDisplay" type="checkbox" @change="search(true)" />
      <span>{{ t('search.onlyOnDisplay') }}</span>
    </label>

    <!-- Forslag, før man har søgt -->
    <div v-if="status === 'idle'" class="search-suggestions">
      <p class="muted-copy">{{ t('search.tryThese') }}</p>
      <div class="chip-scroller">
        <button v-for="term in suggestions" :key="term" class="quick-chip" type="button" @click="useSuggestion(term)">
          {{ term }}
        </button>
      </div>
    </div>

    <div v-else-if="status === 'loading'" class="search-results" aria-hidden="true">
      <div v-for="n in 4" :key="n" class="search-result is-skeleton">
        <span class="search-thumb"></span>
        <span class="search-text"><span class="skeleton-line is-big"></span><span class="skeleton-line"></span></span>
      </div>
    </div>

    <div v-else-if="status === 'error'" class="art-state" role="alert">
      <p class="art-state-title">{{ t('art.errorTitle') }}</p>
      <p class="muted-copy">{{ t('art.errorBody') }}</p>
      <button class="primary-button" type="button" @click="search(true)">{{ t('art.retry') }}</button>
    </div>

    <div v-else-if="status === 'ready' && !results.length" class="art-state" role="status">
      <p class="art-state-title">{{ t('search.noResultsTitle') }}</p>
      <p class="muted-copy">{{ onlyOnDisplay ? t('search.noResultsOnDisplay') : t('search.noResults') }}</p>
    </div>

    <template v-else-if="status === 'ready'">
      <p class="search-count" role="status">{{ t('search.count', { count: results.length }) }}</p>
      <ul class="search-results" role="list">
        <li v-for="art in results" :key="art.objectNumber" class="search-result">
          <span class="search-thumb">
            <img v-if="art.thumbnail" :src="art.thumbnail" alt="" loading="lazy" decoding="async" />
          </span>

          <span class="search-text">
            <span class="search-title">{{ art.title || t('art.untitled') }}</span>
            <span class="art-card-meta">
              {{ art.artist || t('art.unknownArtist') }}<template v-if="art.date"> · {{ art.date }}</template>
            </span>
            <span v-if="placeFor(art)" class="search-location is-on-plan">
              {{ describePlace(placeFor(art)) }}
            </span>
            <span v-else-if="art.onDisplay" class="search-location">{{ art.location }}</span>
            <span v-else class="search-location is-away">{{ t('search.notOnDisplay') }}</span>
          </span>

          <span class="search-actions">
            <RouterLink
              v-if="placeFor(art)"
              class="secondary-button"
              :to="{ name: 'map', query: { place: placeFor(art), show: art.objectNumber } }"
            >
              {{ t('search.showOnMap') }}
            </RouterLink>
            <a v-else class="text-button" :href="art.url" target="_blank" rel="noopener noreferrer">
              {{ t('art.moreOnSmk') }} ↗
            </a>
            <WaypointButton
              v-if="placeFor(art)"
              compact
              :target="artworkWaypoint(art, { placeId: placeFor(art), levelId: levelOf(art), roomNumber: roomOf(art) })"
            />
          </span>
        </li>
      </ul>
      <p class="art-source">{{ t('art.source') }}</p>
    </template>
  </main>
</template>

<script>
import { t, locale } from '../i18n.js'
import { searchArtworks } from '../services/smkApi.js'
import { artworkWaypoint, describePlace, getPlace, placeIdForLocation } from '../utils/places.js'
import WaypointButton from '../components/WaypointButton.vue'

const DEBOUNCE_MS = 450

export default {
  name: 'WayfinderView',
  components: { WaypointButton },
  data() {
    return {
      query: typeof this.$route.query.q === 'string' ? this.$route.query.q : '',
      onlyOnDisplay: true,
      status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
      results: [],
      // Kendte navne i SMK's samling, så man kan prøve søgningen med ét tryk
      suggestions: ['Eckersberg', 'Købke', 'Hammershøi', 'Matisse', 'Rembrandt', 'Mantegna'],
    }
  },
  watch: {
    currentLang() {
      if (this.query.trim()) this.search(true)
    },
  },
  computed: {
    currentLang() {
      return locale.value
    },
  },
  mounted() {
    if (this.query.trim()) this.search(true)
  },
  beforeUnmount() {
    clearTimeout(this.timer)
    this.controller?.abort()
  },
  methods: {
    t,
    describePlace,
    artworkWaypoint,
    placeFor(art) {
      return art.onDisplay ? placeIdForLocation(art.location) : null
    },
    levelOf(art) {
      return getPlace(this.placeFor(art))?.levelId ?? null
    },
    roomOf(art) {
      return getPlace(this.placeFor(art))?.number ?? null
    },
    // Søg automatisk, når man holder en lille pause i skrivningen
    onInput() {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => this.search(), DEBOUNCE_MS)
    },
    useSuggestion(term) {
      this.query = term
      this.search(true)
    },
    async search(force = false) {
      clearTimeout(this.timer)
      const query = this.query.trim()
      if (query.length < 2) {
        if (force || !query) {
          this.status = 'idle'
          this.results = []
        }
        return
      }
      // Søgeordet gemmes i adressen, så "tilbage" fra kortet viser samme resultater.
      if (this.$route.query.q !== query) this.$router.replace({ query: { q: query } })

      this.controller?.abort()
      const controller = new AbortController()
      this.controller = controller
      this.status = 'loading'
      try {
        const results = await searchArtworks(query, {
          locale: locale.value,
          signal: controller.signal,
          onlyOnDisplay: this.onlyOnDisplay,
        })
        if (controller.signal.aborted) return
        this.results = results
        this.status = 'ready'
      } catch (error) {
        if (controller.signal.aborted) return
        console.warn('[SMK API]', error)
        this.status = 'error'
      }
    },
  },
}
</script>
