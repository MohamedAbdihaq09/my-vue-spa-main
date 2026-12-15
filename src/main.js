import { createApp, watch } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { locale } from './i18n.js'
import router from './router'
import './assets/map-additions.css'
import './assets/features.css'
import './assets/app.css'

watch(
  locale,
  (value) => {
    document.documentElement.lang = value
    document.documentElement.dir = value === 'ar' ? 'rtl' : 'ltr'
  },
  { immediate: true },
)

const pinia = createPinia()

createApp(App).use(pinia).use(router).mount('#app')