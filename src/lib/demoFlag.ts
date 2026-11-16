// Demo mode switch, kept separate from the sample data (lib/demo.ts) so that
// builds without the demo don't include any of it.
//
// On in development and in builds with VITE_ENABLE_DEMO=true (the GitHub
// Pages build). __DEMO__ is a literal written in at build time (vite.config.ts),
// so with the demo off every `if (__DEMO__ ...)` branch is removed. Code that
// must vanish from such builds checks __DEMO__ directly.

export const DEMO_ENABLED: boolean = __DEMO__;

export const DEMO_ROLE_KEY = 'demoRole';
export const DEMO_TOKEN = 'demo-token';

export function isDemoSession(): boolean {
  if (!DEMO_ENABLED || typeof window === 'undefined') return false;
  try {
    return !!localStorage.getItem(DEMO_ROLE_KEY);
  } catch {
    return false;
  }
}

export function endDemo() {
  try {
    localStorage.removeItem(DEMO_ROLE_KEY);
  } catch {
    // storage unavailable; nothing to clear
  }
}

// Public jobs-marketplace requests (job board, job pages, pricing, sectors,
// employer sign-up). The real backend doesn't serve these yet, so in demo
// builds they're answered by demo data even for signed-out visitors.
export function isPublicMarketplacePath(path: string): boolean {
  return /^\/(jobs(\/[^/?]+)?|plans|categories|employer\/register)(\?|$)/.test(path) && !path.startsWith('/jobs/recommended');
}
