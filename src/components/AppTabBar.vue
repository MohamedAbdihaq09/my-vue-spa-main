<template>
  <nav class="tab-bar" :aria-label="t('shell.navigationLabel')">
    <RouterLink v-for="tab in tabs" :key="tab.name" class="tab-bar-link" :to="{ name: tab.name }">
      <span class="tab-bar-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path :d="tab.icon" />
        </svg>
        <span v-if="tab.name === 'waypoints' && count" class="tab-bar-badge">{{ count > 99 ? '99+' : count }}</span>
      </span>
      <span class="tab-bar-label">{{ t(`app.tabs.${tab.name}`) }}</span>
      <span v-if="tab.name === 'waypoints' && count" class="visually-hidden">({{ count }})</span>
    </RouterLink>
  </nav>
</template>

<script>
import { mapState } from 'pinia'
import { t } from '../i18n.js'
import { useWaypointStore } from '../stores/waypoints.js'

export default {
  name: 'AppTabBar',
  data() {
    return {
      tabs: [
        // Kort: foldet plan
        { name: 'map', icon: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20ZM9 4v13.5M15 6.5V20' },
        // Find: lup
        { name: 'find', icon: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21' },
        // Find museet: bygning
        { name: 'visit', icon: 'M3 20h18M5 20V10M19 20V10M9 20v-6h6v6M2.5 10 12 4l9.5 6Z' },
        // Waypoints: nål
        { name: 'waypoints', icon: 'M12 21s-6.5-6.1-6.5-11A6.5 6.5 0 0 1 18.5 10c0 4.9-6.5 11-6.5 11ZM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z' },
      ],
    }
  },
  computed: {
    ...mapState(useWaypointStore, { allItems: 'items' }),
    // Badge = waypoints, der endnu ikke er set
    count() {
      return this.allItems.filter((item) => !item.visited).length
    },
  },
  methods: { t },
}
</script>
