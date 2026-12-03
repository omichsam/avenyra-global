import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

// What each build knows about itself (shown in the footer and on /changelog).
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
function gitCommit() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'unknown'
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.API_PROXY_TARGET || 'https://avenyar-global-server.onrender.com'

  return {
    // Served from the domain root by default. scripts/build-pages.mjs sets
    // BASE_PATH (e.g. /avenyra-global/) for the GitHub Pages subfolder build.
    base: process.env.BASE_PATH || '/',
    // Portal demo with sample data (src/lib/demoFlag.ts): on in dev and when
    // VITE_ENABLE_DEMO=true (the GitHub Pages build). A literal constant, so
    // builds without the demo strip its code and sample data entirely.
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
      __COMMIT__: JSON.stringify(gitCommit()),
      __DEMO__: JSON.stringify(mode === 'development' || (process.env.VITE_ENABLE_DEMO ?? env.VITE_ENABLE_DEMO) === 'true'),
    },
    plugins: [react()],
    server: {
      // The backend's CORS allow-list only covers the production domains, so in
      // dev the browser talks to /api on the Vite server and Vite forwards it.
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
  }
})
