import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// The build output lands in frontend/dist, which the FastAPI backend serves
// via its StaticFiles mount. Relative base so assets resolve under any path.
export default defineConfig({
  plugins: [vue()],
  base: './',
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['web-tree-sitter'],
  },
  build: {
    outDir: 'dist',
  },
  server: {
    // dev proxy: forward API + WS calls to the FastAPI backend
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // Exclude Playwright e2e specs — these are run via `npx playwright test`,
    // not via Vitest. Without this exclusion Vitest picks them up and errors
    // because @playwright/test's `test()` is not a Vitest global.
    exclude: ['tests/e2e/**', '**/node_modules/**'],
  },
})
