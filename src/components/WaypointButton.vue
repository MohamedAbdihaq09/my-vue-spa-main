<template>
  <button
    class="waypoint-button"
    :class="{ 'is-saved': saved, 'is-compact': compact }"
    type="button"
    :aria-pressed="saved"
    :aria-label="compact ? label : undefined"
    :title="compact ? label : undefined"
    @click.stop="toggle(target)"
  >
    <svg class="waypoint-button-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 21s-6.5-6.1-6.5-11A6.5 6.5 0 0 1 18.5 10c0 4.9-6.5 11-6.5 11Z"
        :class="{ 'is-filled': saved }"
      />
      <path v-if="saved" class="waypoint-check" d="M9 10.2l2 2 4-4" />
      <path v-else class="waypoint-plus" d="M12 7.5v5M9.5 10h5" />
    </svg>
    <span v-if="!compact">{{ label }}</span>
  </button>
</template>

<script>
import { mapActions } from 'pinia'
import { t } from '../i18n.js'
import { useWaypointStore } from '../stores/waypoints.js'

export default {
  name: 'WaypointButton',
  props: {
    // { placeId, levelId, roomNumber, objectNumber?, title, artist?, imageUrl? }
    target: { type: Object, required: true },
    compact: { type: Boolean, default: false },
  },
  computed: {
    saved() {
      return useWaypointStore().isSaved(this.target)
    },
    label() {
      return this.saved ? t('waypoints.saved') : t('waypoints.save')
    },
  },
  methods: {
    ...mapActions(useWaypointStore, ['toggle']),
  },
}
</script>
