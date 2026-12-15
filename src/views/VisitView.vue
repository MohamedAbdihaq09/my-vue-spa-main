<template>
  <main class="page-content app-page visit-page">
    <header class="app-intro">
      <p class="eyebrow">{{ t('visit.eyebrow') }}</p>
      <h1 class="app-title">{{ t('visit.title') }}</h1>
      <p class="page-intro">{{ t('visit.intro') }}</p>
    </header>

    <div class="visit-layout">
      <!-- OpenStreetMap-kortet med steder omkring SMK (Overpass API) -->
      <GettingHereMap :show-title="false" />

      <aside class="visit-card" :aria-label="t('visit.addressTitle')">
        <h2>{{ t('visit.addressTitle') }}</h2>
        <address>
          SMK – Statens Museum for Kunst<br />
          Sølvgade 48–50<br />
          1307 København K
        </address>
        <a class="primary-button" :href="directionsUrl" target="_blank" rel="noopener noreferrer">
          {{ t('visit.directions') }} ↗
        </a>
        <a class="text-button" href="https://www.smk.dk/en/section/visit-smk/" target="_blank" rel="noopener noreferrer">
          {{ t('utility.openingHours') }} ↗
        </a>
        <RouterLink class="text-button" :to="{ name: 'map' }">{{ t('visit.toFloorPlan') }} →</RouterLink>
      </aside>
    </div>
  </main>
</template>

<script>
import { t } from '../i18n.js'
import GettingHereMap from '../components/GettingHereMap.vue'

// Samme punkt som markøren i GettingHereMap
const SMK_LAT = 55.6886
const SMK_LON = 12.5783

export default {
  name: 'VisitView',
  components: { GettingHereMap },
  computed: {
    // Åbner rutevejledning i telefonens kort-app (Google Maps eller browseren)
    directionsUrl() {
      return `https://www.google.com/maps/dir/?api=1&destination=${SMK_LAT},${SMK_LON}`
    },
  },
  methods: { t },
}
</script>
