import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getNotifications, markNotificationsRead } from '../lib/jobsApi'
import type { AppNotification } from '../lib/jobsTypes'

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}

// Bell with unread count and a dropdown of the latest notifications.
// Prototype: notifications are served by demo mode.
export default function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([])
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  const load = useCallback(() => { getNotifications().then(setItems).catch(() => {}) }, [])
  useEffect(() => { load() }, [load, pathname])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const unread = items.filter((n) => !n.read).length
  async function readAll() {
    await markNotificationsRead()
    load()
  }

  return (
    <div className="bell" ref={ref}>
      <button type="button" className="bell-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} onClick={() => { setOpen((o) => !o); load() }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        {unread > 0 && <span className="bell-count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread > 0 && <button type="button" onClick={readAll}>Mark all read</button>}
          </div>
          {items.length === 0 && <p className="bell-empty">You’re all caught up.</p>}
          <ul>
            {items.slice(0, 12).map((n) => (
              <li key={n.id} className={n.read ? '' : 'unread'}>
                <Link to={n.href} onClick={() => setOpen(false)}>
                  <strong>{n.title}</strong>
                  <span>{n.body}</span>
                  <time>{ago(n.at)}</time>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
