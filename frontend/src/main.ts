import { createApp } from 'vue'
import App from './App.vue'
import { createTheme } from '@codex-proxy/ui/theme'
import '@codex-proxy/ui/styles.css'
import './style.css'

// Low-priority defaults: inline host tokens always win; legacy variables stay live.
if (!document.documentElement.dataset.theme && window.codexProxyPlugin?.theme === 'dark') {
  document.documentElement.dataset.theme = 'dark'
}
const defaults = document.createElement('style')
defaults.textContent = (['light', 'dark'] as const).map(scheme => {
  const vars = Object.entries(createTheme({ scheme }).tokens)
    .map(([name, value]) => `--z-${name}:var(--cp-${name},${value});`).join('')
  return `@layer defaults { :where(:root${scheme === 'dark' ? '[data-theme=dark]' : ':not([data-theme=dark])'}) {${vars}} }`
}).join('')
document.head.append(defaults)
createApp(App).mount('#app')
