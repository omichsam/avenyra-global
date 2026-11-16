/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_CONTACT_ENDPOINT?: string
}

// Build-time switch for the portal demo; see vite.config.ts and lib/demoFlag.ts.
declare const __DEMO__: boolean

// Build stamp (vite.config.ts): package.json version, build date, git commit.
declare const __APP_VERSION__: string
declare const __BUILD_DATE__: string
declare const __COMMIT__: string
