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
      <nav class="primary-nav" :aria-label="t('shell.navigationLabel')">
        <RouterLink :to="{ name: 'map' }">{{ t('nav.explore') }}</RouterLink>
        <RouterLink :to="{ name: 'find' }">{{ t('nav.find') }}</RouterLink>
      </nav>
    </header>
    <RouterView />
    <footer class="site-footer">
      {{ t('shell.footer') }}
    </footer>
    <VisitorUtilityBar />
  </div>
</template>

<script>
import { mapState, mapActions } from 'pinia'
import VisitorUtilityBar from './VisitorUtilityBar.vue'
import { languages, t } from '../i18n.js'
import { useLanguageStore } from '../stores/language.js'

export default {
  name: 'MuseumShell',
  components: {
    VisitorUtilityBar,
  },
  data() {
    return {
      languages,
    }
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