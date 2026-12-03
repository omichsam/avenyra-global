import { Fragment, type ReactNode } from 'react'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import PublicShell from './PublicShell'
import changelog from '../../../CHANGELOG.md?raw'
import { parseChangelog } from './changelogParse'
import { longDate } from './portalFormat'
import { usePageMeta } from '../../lib/usePageMeta'

const releases = parseChangelog(changelog)

// **bold**, `code` and [text](link) from the changelog, rendered as text.
function inline(text: string): ReactNode {
  const parts = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((p, i) =>
    p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong>
      : p.startsWith('`') ? <code key={i} className={styles.code}>{p.slice(1, -1)}</code>
        : <Fragment key={i}>{p}</Fragment>)
}

const GROUP_CLASS: Record<string, string> = { Added: common.badgeGreen, Changed: styles.badgePurple, Fixed: common.badgeGold, Removed: common.badgeGray, Security: styles.badgeRed }

// "What's new": every release from CHANGELOG.md, newest first.
export default function WhatsNewPage() {
  usePageMeta({ title: 'What’s new', noindex: true })
  return (
    <PublicShell>
      <div className={styles.pageIntro}>
        <span className={styles.eyebrow}>What’s new</span>
        <h1>Release notes</h1>
        <p>Every change to the Avenyra Global website and portals, by version. Items marked <strong>Preview</strong> run on demo data until the backend supports them.</p>
        <p className={styles.small} style={{ marginTop: 10 }}>
          You’re viewing version <strong>{__APP_VERSION__}</strong> · built {longDate(__BUILD_DATE__)} · commit <code className={styles.code}>{__COMMIT__}</code>
        </p>
      </div>
      <div className={styles.releases}>
        {releases.map((r) => (
          <section key={r.version} className={styles.release} id={`v${r.version}`}>
            <div className={styles.releaseHead}>
              <h2>{r.version === 'Unreleased' ? 'Coming next' : `Version ${r.version}`}</h2>
              {r.version === __APP_VERSION__ && <span className={`${common.badge} ${common.badgeGreen}`}>Current</span>}
              {r.date && <span className={styles.muted}>{longDate(r.date)}</span>}
            </div>
            {r.summary && <p className={styles.releaseSummary}>{inline(r.summary)}</p>}
            {r.groups.filter((g) => g.items.length).map((g) => (
              <div key={g.name} className={styles.releaseGroup}>
                <span className={`${common.badge} ${GROUP_CLASS[g.name] ?? common.badgeGray}`}>{g.name}</span>
                <ul>
                  {g.items.map((item, i) => (
                    <li key={i}>
                      {inline(item.text)}
                      {item.children.length > 0 && <ul>{item.children.map((c, k) => <li key={k}>{inline(c)}</li>)}</ul>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </PublicShell>
  )
}
