// Prepares a release: bumps the version and dates the changelog.
//
//   npm run release patch|minor|major
//
// 1. Bumps "version" in package.json and package-lock.json.
// 2. Renames "## [Unreleased]" in CHANGELOG.md to "## [x.y.z] - YYYY-MM-DD",
//    adds a fresh empty "## [Unreleased]" above it, and updates the
//    comparison links at the bottom.
// 3. Prints the git commands to commit, tag and push. It never runs git itself.
// See docs/VERSIONING.md.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const kind = process.argv[2]
if (!['patch', 'minor', 'major'].includes(kind)) {
  console.error('Usage: npm run release patch|minor|major')
  process.exit(1)
}

const CRLF = '\r\n'
const LF = '\n'

const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const [major, minor, patch] = pkg.version.split('.').map(Number)
const next = kind === 'major' ? `${major + 1}.0.0` : kind === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`

// Work with LF internally and keep the file's own line endings, since Git on
// Windows may check the changelog out with CRLF.
const changelogPath = path.join(root, 'CHANGELOG.md')
const rawChangelog = fs.readFileSync(changelogPath, 'utf8')
const eol = rawChangelog.includes(CRLF) ? CRLF : LF
let changelog = rawChangelog.split(CRLF).join(LF)

const unreleased = changelog.match(/## \[Unreleased\]\n([\s\S]*?)(?=\n## \[)/)
if (!unreleased) {
  console.error('CHANGELOG.md has no "## [Unreleased]" section followed by a release.')
  process.exit(1)
}
if (!unreleased[1].trim()) {
  console.error('Nothing under "## [Unreleased]" in CHANGELOG.md. Describe the changes first.')
  process.exit(1)
}

const today = new Date().toISOString().slice(0, 10)
changelog = changelog.replace('## [Unreleased]\n', `## [Unreleased]\n\n## [${next}] - ${today}\n`)
const repo = 'https://github.com/omichsam/avenyra-global'
changelog = changelog.replace(
  /\[Unreleased\]: .*\n/,
  `[Unreleased]: ${repo}/compare/v${next}...HEAD\n[${next}]: ${repo}/compare/v${pkg.version}...v${next}\n`,
)
fs.writeFileSync(changelogPath, changelog.split(LF).join(eol))

pkg.version = next
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + LF)
const lockPath = path.join(root, 'package-lock.json')
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
  lock.version = next
  if (lock.packages?.['']) lock.packages[''].version = next
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + LF)
}

console.log(`Prepared v${next} (${kind}). Review CHANGELOG.md, run the tests and builds, then:\n`)
console.log('  git add -A')
console.log(`  git commit -m "Release v${next}"`)
console.log(`  git tag -a v${next} -m "v${next}"`)
console.log('  git push origin main --follow-tags\n')
