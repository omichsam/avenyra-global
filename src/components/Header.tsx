import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import styles from './LandingPage.module.css';
import { useAuth } from '../context/AuthContext';
import { ArrowRightIcon, EnvelopeIcon, LogoMark, PhoneIcon } from './icons';
import { CONTACT } from './content';

// All in-app links: anchors like /#faq are scrolled to by LandingPage, so
// navigating from /partners or a legal page doesn't reload the whole site.
const NAV_LINKS: { label: string; href: string }[] = __DEMO__
  ? [
      // Demo builds add the jobs marketplace prototype; to keep the menu on one
      // line, How We Work and Why Kenya are left to the footer there.
      { label: 'Solutions', href: '/#solutions' },
      { label: 'Who We Serve', href: '/#who-we-serve' },
      { label: 'Jobs', href: '/jobs' },
      { label: 'For Employers', href: '/employers' },
      { label: 'Partners', href: '/partners' },
      { label: 'FAQ', href: '/#faq' },
    ]
  : [
      { label: 'Solutions', href: '/#solutions' },
      { label: 'Who We Serve', href: '/#who-we-serve' },
      { label: 'How We Work', href: '/#how-we-work' },
      { label: 'Why Kenya', href: '/#why-kenya' },
      { label: 'Partners', href: '/partners' },
      { label: 'FAQ', href: '/#faq' },
    ];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const { pathname, hash } = useLocation();
  const homePath = user?.role === 'admin' || user?.role === 'superadmin' ? '/admin/dashboard' : user?.role === 'employer' ? '/employer/dashboard' : '/dashboard';
  const drawerRef = useRef<HTMLElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const close = () => setMenuOpen(false);

  // While the drawer is open: Escape closes it, Tab stays inside it, and the
  // page behind doesn't scroll. Focus moves in on open and back on close.
  useEffect(() => {
    if (!menuOpen) {
      if (wasOpen.current) burgerRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const drawer = drawerRef.current;
    drawer?.querySelector<HTMLElement>('button, a')?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { setMenuOpen(false); return; }
      if (event.key !== 'Tab' || !drawer) return;
      const items = [...drawer.querySelectorAll<HTMLElement>('a, button')];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [menuOpen]);

  // Close if the screen grows past the phone/tablet layout while open.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 901px)');
    const onChange = () => { if (wide.matches) setMenuOpen(false); };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  const isCurrent = (href: string) => (href.startsWith('/#') ? pathname === '/' && hash === href.slice(1) : pathname === href);

  return (
    <>
    <header className={styles.header}>
      <div className={styles.wrap}>
        <nav className={styles.nav}>
          <Link to="/" className={styles.brand} aria-label="Avenyra Global home">
            <LogoMark />
            <span className={styles.brandWord}>
              Avenyra
              <span>Global</span>
            </span>
          </Link>

          <ul className={styles.navlinks}>
            {NAV_LINKS.map((link) => (
              <li key={link.href}><Link to={link.href}>{link.label}</Link></li>
            ))}
          </ul>

          <div className={styles.navcta}>
            {isAuthenticated ? (
              <Link to={homePath} className={styles.navBtnPrimary}>
                {user?.role === 'applicant' ? 'My Application' : 'Dashboard'}
              </Link>
            ) : (
              <>
                <Link to="/login" className={styles.navBtnGhost}>
                  Log In
                </Link>
                <Link to="/login" state={{ mode: 'signup' }} className={styles.navBtnPrimary}>
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <button
            ref={burgerRef}
            className={styles.burger}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen(true)}
          >
            <span /><span /><span />
          </button>
        </nav>
      </div>
    </header>

    {/* Phone/tablet menu: a drawer that slides in from the left. It sits
        outside <header> because the header's backdrop-filter would otherwise
        trap this fixed-position panel inside the header bar. */}
    <div className={`${styles.drawerBackdrop} ${menuOpen ? styles.drawerOpen : ''}`} onClick={close} aria-hidden="true" />
    <aside
      id="mobile-navigation"
      ref={drawerRef}
      className={`${styles.drawer} ${menuOpen ? styles.drawerOpen : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      aria-hidden={!menuOpen}
    >
      <div className={styles.drawerHead}>
        <Link to="/" className={styles.brand} onClick={close} aria-label="Avenyra Global home">
          <LogoMark />
          <span className={styles.brandWord}>
            Avenyra
            <span>Global</span>
          </span>
        </Link>
        <button type="button" className={styles.drawerClose} onClick={close} aria-label="Close menu">
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <nav className={styles.drawerNav} aria-label="Main">
        {NAV_LINKS.map((link) => (
          <Link key={link.href} to={link.href} onClick={close} aria-current={isCurrent(link.href) ? 'page' : undefined}>
            {link.label}
            <ArrowRightIcon size={14} />
          </Link>
        ))}
      </nav>

      <div className={styles.drawerFoot}>
        {isAuthenticated ? (
          <Link to={homePath} onClick={close} className={`${styles.btn} ${styles.btnGhost}`}>
            {user?.role === 'applicant' ? 'My Application' : 'Dashboard'}
          </Link>
        ) : (
          <div className={styles.drawerAuth}>
            <Link to="/login" onClick={close} className={`${styles.btn} ${styles.btnGhost}`}>Log In</Link>
            <Link to="/login" state={{ mode: 'signup' }} onClick={close} className={`${styles.btn} ${styles.btnGhost}`}>Sign Up</Link>
          </div>
        )}
        <Link to="/#contact" onClick={close} className={`${styles.btn} ${styles.btnPrimary}`}>
          Discuss Your Workforce Needs
        </Link>
        <div className={styles.drawerContact}>
          <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}><PhoneIcon /> {CONTACT.phone}</a>
          <a href={`mailto:${CONTACT.email}`}><EnvelopeIcon /> {CONTACT.email}</a>
        </div>
      </div>
    </aside>
    </>
  );
}
