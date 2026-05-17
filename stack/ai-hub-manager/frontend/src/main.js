// SPA entrypoint — Vue 3 + vue-router, design tokens loaded globally.
import { createApp } from 'vue'

import App from './App.vue'
import { router } from './router.js'
import './assets/antonio-tokens.css'
import './assets/base.css'

createApp(App).use(router).mount('#app')
