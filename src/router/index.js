import { createRouter, createWebHistory } from 'vue-router'
import MuseumShell from '../components/MuseumShell.vue'
import MuseumMapView from '../views/MuseumMapView.vue'
import QuoteView from '../views/QuoteView.vue'
import WayfinderView from '../views/WayfinderView.vue'
import WaypointsView from '../views/WaypointsView.vue'
import VisitView from '../views/VisitView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: MuseumShell,
      children: [
        {
          path: '',
          name: 'map',
          component: MuseumMapView,
        },
        {
          path: 'find',
          name: 'find',
          component: WayfinderView,
        },
        {
          path: 'find-museum',
          name: 'visit',
          component: VisitView,
        },
        {
          path: 'waypoints',
          name: 'waypoints',
          component: WaypointsView,
        },
        {
          path: 'quote',
          name: 'quote',
          component: QuoteView,
        },
      ],
    },
  ],
  // Ny side starter i toppen; samme side med ny ?place= bliver hvor den er.
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.name !== from.name) return { top: 0 }
    return false
  },
})

export default router
