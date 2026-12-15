<template>
  <main class="page-content app-page">
    <header class="app-intro">
      <p class="eyebrow">{{ t('waypoints.eyebrow') }}</p>
      <h1 class="app-title">{{ t('waypoints.title') }}</h1>
      <p class="page-intro">{{ t('waypoints.intro') }}</p>
    </header>

    <WaypointList :describe-place="describePlace" :place-title="placeTitle" @select="showOnMap" />
  </main>
</template>

<script>
import { t } from '../i18n.js'
import WaypointList from '../components/WaypointList.vue'
import { describePlace, placeName } from '../utils/places.js'

export default {
  name: 'WaypointsView',
  components: { WaypointList },
  methods: {
    t,
    describePlace,
    // Hele sale vises med appens oversatte navn; værker med deres titel.
    placeTitle(item) {
      return item.objectNumber ? item.title : placeName(item.placeId)
    },
    showOnMap(placeId) {
      this.$router.push({ name: 'map', query: { place: placeId } })
    },
  },
}
</script>
