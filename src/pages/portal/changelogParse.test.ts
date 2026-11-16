import { describe, expect, it } from 'vitest'
import realChangelog from '../../../CHANGELOG.md?raw'
import { parseChangelog } from './changelogParse'

const sample = `# Changelog

Intro text.

## [Unreleased]

## [1.1.0] - 2026-11-06

Short summary.

### Added
- First thing with **bold**.
- Parent item.
  - Child one.
  - Child two.

### Fixed
- A fix.

## [1.0.0] - 2026-11-05

### Added
- Launch.

[Unreleased]: https://example.com/compare/v1.1.0...HEAD
`

describe('parseChangelog', () => {
  it('reads releases, dates, summaries, groups and nested items', () => {
    const releases = parseChangelog(sample)
    expect(releases.map((r) => r.version)).toEqual(['1.1.0', '1.0.0'])
    const [latest] = releases
    expect(latest.date).toBe('2026-11-06')
    expect(latest.summary).toBe('Short summary.')
    expect(latest.groups.map((g) => g.name)).toEqual(['Added', 'Fixed'])
    expect(latest.groups[0].items[1]).toEqual({ text: 'Parent item.', children: ['Child one.', 'Child two.'] })
  })

  it('keeps an Unreleased section only when it has items', () => {
    const withItems = sample.replace('## [Unreleased]\n', '## [Unreleased]\n\n### Added\n- Coming soon.\n')
    expect(parseChangelog(withItems)[0].version).toBe('Unreleased')
  })

  it('parses the real CHANGELOG.md, newest first, matching the app version', () => {
    const releases = parseChangelog(realChangelog)
    expect(releases[0].version).toBe(__APP_VERSION__)
    expect(releases.every((r) => r.date && r.groups.length > 0)).toBe(true)
  })
})
