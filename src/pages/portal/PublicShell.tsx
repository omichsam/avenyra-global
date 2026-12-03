import type { ReactNode } from 'react'
import landing from '../../components/LandingPage.module.css'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import styles from './portal.module.css'

// Marketing header and footer around a public jobs-marketplace page.
export default function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className={landing.page}>
      <Header />
      <main className={styles.publicMain}>{children}</main>
      <Footer />
    </div>
  )
}
