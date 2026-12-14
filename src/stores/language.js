import { defineStore } from 'pinia'
import { locale } from '../i18n.js'

export const useLanguageStore = defineStore('language', {
  state: () => ({
    current: locale.value,
  }),
  actions: {
    setLanguage(code) {
      this.current = code
      locale.value = code
    },
  },
})