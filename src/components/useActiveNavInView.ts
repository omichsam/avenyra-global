import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// On narrow screens the portal nav is one horizontally scrolling row (see
// .admin-header in index.css). Scroll it so the current page's link is
// visible, without moving the page itself.
export default function useActiveNavInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    const nav = ref.current
    const active = nav?.querySelector<HTMLElement>('a.active')
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return
    const left = active.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft
    nav.scrollLeft = left - (nav.clientWidth - active.offsetWidth) / 2
  }, [pathname])

  return ref
}
