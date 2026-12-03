# Versioning and releases

How the Avenyra Global website and portals are versioned, recorded and released.

## Version numbers

Versions follow [Semantic Versioning](https://semver.org/): **MAJOR.MINOR.PATCH**, for example `1.2.0`. The current version is in `package.json` and is shown in the site footer and on the “What’s new” page (`/changelog`).

| Part | Bump it when… | Examples from this project |
| --- | --- | --- |
| **MAJOR** (`2.0.0`) | A change breaks something people or systems rely on: removed or renamed pages and URLs, a changed role or permission model, an API contract the backend must change for, a data migration | Replacing today’s roles with the 29-role model in `docs/ROLES.md`; moving the jobs marketplace from demo data to the real backend |
| **MINOR** (`1.3.0`) | New features or pages that don’t break anything existing | Jobs marketplace preview, interview scheduling, personalised dashboards, sector analysis |
| **PATCH** (`1.2.1`) | Fixes and small improvements with no new features | A layout that overflowed on phones, a typo, a broken link, an accessibility fix |

Rules of thumb:
- **Content-only edits** (FAQ, leadership, legal text through Site settings) are data, not code, and don’t need a version.
- **Preview features** (demo-data only) are released as normal MINOR versions and marked **Preview** in the changelog. Moving a preview feature onto the real backend is its own release: MINOR if nothing breaks, MAJOR if users or the API must change.
- **Several changes in one release** take the highest bump among them: a fix plus a new feature is a MINOR release.
- **Before 1.0.0** anything may change; this project is past that, so these rules apply in full.

## The changelog

`CHANGELOG.md` is the single record of what changed in each version, in [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format. The “What’s new” page in the app reads this same file, so updating it updates the page.

- Add every user-visible change under **`## [Unreleased]`** as you work, in one of these groups: **Added**, **Changed**, **Fixed**, **Removed**, **Security**.
- Write for people using the site, not for developers: “Applicants can save jobs”, not “Add saved-jobs endpoint”.
- Mark demo-only items with **Preview**.

## Releasing a version

1. Make sure everything under `## [Unreleased]` in `CHANGELOG.md` describes the release.
2. Run the release command with the kind of bump:
   ```bash
   npm run release patch    # 1.2.0 → 1.2.1
   npm run release minor    # 1.2.0 → 1.3.0
   npm run release major    # 1.2.0 → 2.0.0
   ```
   It updates the version in `package.json` and `package-lock.json`, turns `[Unreleased]` into the new version with today’s date, adds a fresh empty `[Unreleased]` section and the comparison link, then prints the git commands to finish.
3. Check the tests and both builds pass:
   ```bash
   npm test && npm run build && npm run build:pages
   ```
4. Commit, tag and push (the command prints these with the right version):
   ```bash
   git add -A
   git commit -m "Release v1.3.0"
   git tag -a v1.3.0 -m "v1.3.0"
   git push origin main --follow-tags
   ```
5. Deploy: Vercel builds production from `main`; update GitHub Pages by pushing the `npm run build:pages` output to the `gh-pages` branch.

## Tags and branches

- Every release has an annotated git tag `vMAJOR.MINOR.PATCH` on the release commit.
- `main` always holds the latest release or work towards the next one.
- For larger work, use a short-lived branch (for example `feature/interview-scheduling`) and merge it into `main` before releasing.
- To see what changed between releases: `git log v1.1.0..v1.2.0 --oneline`, or the comparison links at the bottom of `CHANGELOG.md`.

## What a build knows about itself

Each build records its version, build date and git commit (see `vite.config.ts`). The footer shows the version; the “What’s new” page shows all three, which helps when checking which version is deployed where.
