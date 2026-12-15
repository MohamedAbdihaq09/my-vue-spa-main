<template>
  <dialog
    ref="dialog"
    class="artwork-dialog"
    :aria-labelledby="artwork ? 'artwork-dialog-title' : undefined"
    @close="$emit('close')"
    @click="onBackdropClick"
  >
    <div v-if="artwork" class="artwork-dialog-inner">
      <button class="artwork-dialog-close" type="button" :aria-label="t('art.close')" @click="close">×</button>

      <figure class="artwork-dialog-figure" :style="figureStyle">
        <img
          v-if="imageSrc && !imageFailed"
          :key="imageSrc"
          class="artwork-dialog-image"
          :class="{ 'is-loaded': imageLoaded }"
          :src="imageSrc"
          :alt="artwork.title"
          decoding="async"
          @load="onImageLoad"
          @error="onImageError"
        />
        <div v-else class="artwork-placeholder is-large" aria-hidden="true">
          <span>{{ t('art.noImage') }}</span>
        </div>
      </figure>

      <div class="artwork-dialog-body">
        <p v-if="scanned" class="here-tag">
          <span class="here-banner-dot" aria-hidden="true"></span>{{ t('here.atArtwork') }}
        </p>
        <p class="eyebrow">{{ artwork.location || roomLabel }}</p>
        <h2 id="artwork-dialog-title">{{ artwork.title || t('art.untitled') }}</h2>
        <p class="artwork-dialog-artist">
          <template v-if="artwork.artists.length">
            <span v-for="(a, i) in artwork.artists" :key="a.name">
              {{ a.name }}<span v-if="a.lifespan" class="artwork-lifespan"> ({{ a.lifespan }})</span><span v-if="i < artwork.artists.length - 1"> · </span>
            </span>
          </template>
          <span v-else>{{ t('art.unknownArtist') }}</span>
        </p>

        <dl class="artwork-facts">
          <template v-if="artwork.date">
            <dt>{{ t('art.facts.date') }}</dt>
            <dd>{{ artwork.date }}</dd>
          </template>
          <template v-if="artwork.type || artwork.technique">
            <dt>{{ t('art.facts.technique') }}</dt>
            <dd>{{ [artwork.type, artwork.technique].filter(Boolean).join(' · ') }}</dd>
          </template>
          <template v-if="artwork.dimensions">
            <dt>{{ t('art.facts.dimensions') }}</dt>
            <dd>{{ artwork.dimensions }}</dd>
          </template>
          <dt>{{ t('art.facts.objectNumber') }}</dt>
          <dd>{{ artwork.objectNumber }}</dd>
        </dl>

        <p v-if="artwork.description" class="artwork-description">{{ artwork.description }}</p>

        <div class="artwork-dialog-actions">
          <WaypointButton :target="waypointTarget" />
          <a class="artwork-link" :href="artwork.url" target="_blank" rel="noopener noreferrer">
            {{ t('art.moreOnSmk') }} <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p v-if="artwork.publicDomain" class="artwork-rights">{{ t('art.publicDomain') }}</p>
      </div>
    </div>
  </dialog>
</template>

<script>
import { t } from '../i18n.js'
import WaypointButton from './WaypointButton.vue'
import { artworkWaypoint } from '../utils/places.js'

export default {
  name: 'ArtworkDialog',
  components: { WaypointButton },
  props: {
    artwork: { type: Object, default: null },
    place: { type: Object, required: true }, // { placeId, levelId, roomNumber }
    roomLabel: { type: String, default: '' },
    // true, når gæsten har scannet QR-koden ved netop dette værk
    scanned: { type: Boolean, default: false },
  },
  emits: ['close'],
  data() {
    return { imageSrc: '', imageLoaded: false, imageFailed: false }
  },
  computed: {
    waypointTarget() {
      return artworkWaypoint(this.artwork, this.place)
    },
    // Reserverer billedets plads, før det er hentet, så dialogen ikke hopper.
    figureStyle() {
      const ratio = this.artwork?.aspectRatio
      return ratio ? { aspectRatio: String(Math.min(Math.max(ratio, 0.5), 2.2)) } : null
    },
  },
  watch: {
    artwork: {
      handler(value, previous) {
        if (value?.objectNumber !== previous?.objectNumber) {
          // Vis først det lille billede (som kortet allerede har hentet), og skift
          // til det store, når det er hentet i baggrunden. Så er dialogen aldrig tom.
          this.imageSrc = value ? value.thumbnail || value.image || '' : ''
          this.imageLoaded = false
          this.imageFailed = false
          if (value?.image && value.image !== value.thumbnail) this.preloadLarge(value)
        }
        this.$nextTick(() => {
          const dialog = this.$refs.dialog
          if (!dialog) return
          if (value && !dialog.open) dialog.showModal?.()
          if (!value && dialog.open) dialog.close()
        })
      },
      immediate: true,
    },
  },
  methods: {
    t,
    close() {
      this.$refs.dialog?.close()
    },
    onBackdropClick(event) {
      // Klik uden for indholdet (på selve <dialog>-baggrunden) lukker.
      if (event.target === this.$refs.dialog) this.close()
    },
    preloadLarge(artwork) {
      const img = new Image()
      img.onload = () => {
        // Kun hvis gæsten stadig ser på samme værk
        if (this.artwork?.objectNumber === artwork.objectNumber && img.naturalWidth >= 40) {
          this.imageSrc = artwork.image
          this.imageFailed = false
        }
      }
      img.src = artwork.image
    },
    onImageLoad(event) {
      // Et billede på få pixels er en tom pladsholder fra serveren.
      if (event.target.naturalWidth < 40 || event.target.naturalHeight < 40) return this.onImageError()
      this.imageLoaded = true
    },
    onImageError() {
      // IIIF-billedet fejlede: prøv miniaturen, ellers vis pladsholder.
      const fallback = this.artwork?.thumbnailFallback || this.artwork?.thumbnail
      if (fallback && this.imageSrc !== fallback) {
        this.imageLoaded = false
        this.imageSrc = fallback
        return
      }
      this.imageFailed = true
    },
  },
}
</script>
