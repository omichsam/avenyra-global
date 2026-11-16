// Shared chart colours and number formats (see Charts.tsx).

// Validated together (colour-blind separation, normal vision, contrast on
// white): all checks pass. Fixed order: purple first, orange second.
export const SERIES = ['#7149CC', '#DF6E28'] as const;

export const fmt = (n: number) => n.toLocaleString();
export const kes = (n: number) => `KES ${Math.round(n).toLocaleString()}`;
export const kesCompact = (n: number) => (n >= 1_000_000 ? `KES ${(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `KES ${Math.round(n / 1000)}K` : kes(n));
