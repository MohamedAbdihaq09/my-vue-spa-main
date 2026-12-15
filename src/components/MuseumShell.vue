<template>
  <div class="museum-shell">
    <header class="site-header">
      <div class="header-topline">
        <RouterLink
          class="brand-lockup"
          :to="{ name: 'map' }"
          :aria-label="t('shell.homeLabel')"
        >
          <span class="brand-mark">SMK</span>
          <span class="brand-name">{{ t('shell.brandName') }}</span>
        </RouterLink>
        <div class="header-tools">
          <span class="header-note">{{ t('shell.headerNote') }}</span>
          <select
            class="language-select"
            :value="currentLocale"
            :aria-label="t('shell.languageLabel')"
            @change="changeLocale"
          >
            <option v-for="language in languages" :key="language.code" :value="language.code">
              {{ language.label }}
            </option>
          </select>
        </div>
      </div>
      <!-- Fanerne i toppen vises kun på store skærme; på mobil bruges bundnavigationen. -->
      <nav class="primary-nav" :aria-label="t('shell.navigationLabel')">
        <RouterLink :to="{ name: 'map' }">{{ t('nav.explore') }}</RouterLink>
        <RouterLink :to="{ name: 'find' }">{{ t('nav.find') }}</RouterLink>
        <RouterLink :to="{ name: 'visit' }">{{ t('visit.title') }}</RouterLink>
        <RouterLink :to="{ name: 'waypoints' }">{{ t('waypoints.title') }}</RouterLink>
      </nav>
    </header>
    <RouterView />
    <footer class="site-footer">
      <nav class="footer-links" :aria-label="t('utility.heading')">
        <a href="https://www.smk.dk/en/section/visit-smk/" target="_blank" rel="noopener noreferrer">
          {{ t('utility.openingHours') }} ↗
        </a>
        <a href="https://www.smk.dk/en/?s=audio+guide" target="_blank" rel="noopener noreferrer">
          {{ t('utility.audioGuides') }} ↗
        </a>
      </nav>
      <p>{{ t('shell.footer') }}</p>
    </footer>
    <AppTabBar />
  </div>
</template>

<script>
import { mapState, mapActions } from 'pinia'
import AppTabBar from './AppTabBar.vue'
import { languages, t } from '../i18n.js'
import { useLanguageStore } from '../stores/language.js'
import { useWaypointStore } from '../stores/waypoints.js'

export default {
  name: 'MuseumShell',
  components: {
    AppTabBar,
  },
  data() {
    return {
      languages,
    }
  },
  mounted() {
    // Hent gemte waypoints (lokalt og fra databasen), så de er klar på alle sider.
    useWaypointStore().init()
  },
  computed: {
    // Henter det valgte sprog fra Pinia-storen
    ...mapState(useLanguageStore, { currentLocale: 'current' }),
  },
  methods: {
    t,
    // Henter funktionen setLanguage fra Pinia-storen
    ...mapActions(useLanguageStore, ['setLanguage']),
    changeLocale(event) {
      this.setLanguage(event.target.value)
    },
  },
}
</script>