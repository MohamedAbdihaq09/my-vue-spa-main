<template>
  <section class="waypoints" :aria-label="t('waypoints.title')">
    <div class="waypoints-panel">
      <div class="waypoints-top">
        <span v-if="items.length" class="waypoints-count">
          {{ t('waypoints.progress', { done: visitedCount, total: items.length }) }}
        </span>
        <span class="sync-pill" :class="`is-${syncStatus}`" role="status">
          <span class="sync-dot" aria-hidden="true"></span>
          {{ t(`waypoints.status.${syncStatus}`) }}
        </span>
      </div>
      <div v-if="items.length" class="waypoints-progress">
        <span class="progress-track" aria-hidden="true">
          <span class="progress-fill" :style="{ width: `${(visitedCount / items.length) * 100}%` }"></span>
        </span>
      </div>

      <TransitionGroup v-if="items.length" name="waypoint" tag="ol" class="waypoint-list">
        <li
          v-for="item in sortedItems"
          :key="item.id"
          class="waypoint-item"
          :class="{ 'is-visited': item.visited }"
        >
          <span class="waypoint-thumb" aria-hidden="true">
            <img v-if="item.imageUrl" :src="item.imageUrl" alt="" loading="lazy" decoding="async" />
            <span v-else>{{ item.roomNumber || '•' }}</span>
          </span>

          <span class="waypoint-text">
            <span class="waypoint-title">{{ placeTitle(item) }}</span>
            <span class="waypoint-meta">
              {{ describe(item) }}
              <span v-if="item.pending" class="waypoint-local">· {{ t('waypoints.notSynced') }}</span>
            </span>
          </span>

          <label class="waypoint-visited">
            <input
              type="checkbox"
              :checked="item.visited"
              @change="setVisited(item.id, $event.target.checked)"
            />
            <span>{{ t('waypoints.visited') }}</span>
          </label>

          <span class="waypoint-actions">
            <button class="text-button" type="button" @click="$emit('select', item.placeId)">
              {{ t('waypoints.showOnMap') }}
            </button>
            <button
              class="icon-button"
              type="button"
              :aria-label="t('waypoints.removeLabel', { name: placeTitle(item) })"
              :title="t('waypoints.remove')"
              @click="remove(item.id)"
            >
              ×
            </button>
          </span>
        </li>
      </TransitionGroup>

      <div v-else class="waypoints-empty">
        <p class="art-state-title">{{ t('waypoints.emptyTitle') }}</p>
        <p class="muted-copy">{{ t('waypoints.emptyBody') }}</p>
        <RouterLink class="primary-button" :to="{ name: 'map' }">{{ t('waypoints.goToMap') }}</RouterLink>
      </div>

      <p v-if="syncStatus === 'local'" class="waypoints-note">{{ t('waypoints.localNote') }}</p>
    </div>
  </section>
</template>

<script>
import { mapState, mapActions } from 'pinia'
import { t } from '../i18n.js'
import { useWaypointStore } from '../stores/waypoints.js'

export default {
  name: 'WaypointList',
  props: {
    // (placeId) => tekst som "Sal 204 · 2. sal"
    describePlace: { type: Function, required: true },
    // (waypoint) => navn at vise
    placeTitle: { type: Function, default: (item) => item.title },
  },
  emits: ['select'],
  computed: {
    ...mapState(useWaypointStore, ['items', 'visitedCount', 'syncStatus']),
    // Ikke-sete først, derefter i den rækkefølge de blev gemt.
    sortedItems() {
      return [...this.items].sort(
        (a, b) => Number(a.visited) - Number(b.visited) || String(a.createdAt).localeCompare(String(b.createdAt)),
      )
    },
  },
  methods: {
    t,
    ...mapActions(useWaypointStore, ['remove', 'setVisited']),
    describe(item) {
      const place = this.describePlace(item.placeId)
      return item.objectNumber && item.artist ? `${item.artist} · ${place}` : place
    },
  },
}
</script>
