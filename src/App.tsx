import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import LandingPage from './components/LandingPage'
import PartnersPage from './components/PartnersPage'
import ProtectedRoute, { PublicOnlyRoute } from './components/ProtectedRoute'
import NotFoundPage from './pages/NotFoundPage'
import LegalPage from './pages/LegalPage'

// Public marketing pages ship in the main bundle (and are prerendered); every
// signed-in screen loads on demand so visitors don't download the portal.
const AdminLayout = lazy(() => import('./components/AdminLayout'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const ApplicationPage = lazy(() => import('./pages/ApplicationPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'))
const ApplicantsPage = lazy(() => import('./pages/admin/ApplicantsPage'))
const ApplicantDetailPage = lazy(() => import('./pages/admin/ApplicantDetailPage'))
const CareerBuilderPage = lazy(() => import('./pages/admin/CareerBuilderPage'))
const UsersPage = lazy(() => import('./pages/superadmin/UsersPage'))
const SiteSettingsPage = lazy(() => import('./pages/superadmin/SiteSettingsPage'))
// Demo screens exist only when demo mode is on (see lib/demoFlag.ts); with it
// off, __DEMO__ is false and these imports are removed from the build.
const WhatsNewPage = lazy(() => import('./pages/portal/WhatsNewPage'))
const DemoPage = __DEMO__ ? lazy(() => import('./pages/DemoPage')) : null
const DemoBanner = __DEMO__ ? lazy(() => import('./components/DemoBanner')) : null
// Jobs marketplace prototype (employers, job ads, payments, analytics). It's
// served by demo data until the backend supports it, so it's demo-only too.
const M = __DEMO__ ? {
  JobBoard: lazy(() => import('./pages/portal/JobBoardPage')),
  JobDetail: lazy(() => import('./pages/portal/JobDetailPage')),
  Employers: lazy(() => import('./pages/portal/EmployersLandingPage')),
  HowItWorks: lazy(() => import('./pages/portal/HowItWorksPage')),
  JobManage: lazy(() => import('./pages/portal/JobManagePage')),
  EmployerLayout: lazy(() => import('./components/EmployerLayout')),
  EmployerDashboard: lazy(() => import('./pages/employer/EmployerDashboardPage')),
  EmployerJobs: lazy(() => import('./pages/employer/EmployerJobsPage')),
  PostJob: lazy(() => import('./pages/employer/PostJobPage')),
  Checkout: lazy(() => import('./pages/employer/CheckoutPage')),
  Billing: lazy(() => import('./pages/employer/BillingPage')),
  Company: lazy(() => import('./pages/employer/CompanyPage')),
  AdminJobs: lazy(() => import('./pages/admin/AdminJobsPage')),
  Sectors: lazy(() => import('./pages/admin/SectorInsightsPage')),
  Journeys: lazy(() => import('./pages/admin/JourneysPage')),
  Journey: lazy(() => import('./pages/admin/JourneyDetailPage')),
  Revenue: lazy(() => import('./pages/superadmin/RevenuePage')),
  EmployersAdmin: lazy(() => import('./pages/superadmin/EmployersAdminPage')),
  Onboarding: lazy(() => import('./pages/portal/OnboardingPage')),
  Placements: lazy(() => import('./pages/admin/PlacementsPage')),
  Overview: lazy(() => import('./pages/superadmin/SuperadminOverviewPage')),
} : null

function App() {
  return (
    <Suspense fallback={<p className="route-loading">Loading…</p>}>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/partners" element={<PartnersPage />} />
        <Route path="/legal/:slug" element={<LegalPage />} />
        <Route path="/changelog" element={<WhatsNewPage />} />
        {/* Portal demo with sample data; only in dev and demo builds. */}
        {DemoPage && <Route path="/demo" element={<DemoPage />} />}
        {M && <>
          <Route path="/jobs" element={<M.JobBoard />} />
          <Route path="/jobs/:id" element={<M.JobDetail />} />
          <Route path="/employers" element={<M.Employers />} />
          <Route path="/how-it-works" element={<M.HowItWorks />} />
        </>}

        {/* Public-only — logged-in users get bounced to their own home instead */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Reset password stays reachable regardless of auth state, since the
            link comes from an email and shouldn't assume which browser/session
            opens it. */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Applicant-only */}
        <Route element={<ProtectedRoute requireRole="applicant" />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/apply" element={<ApplicationPage />} />
          {M && <Route path="/onboarding" element={<M.Onboarding />} />}
        </Route>

        {/* Employer (job advertiser) portal: prototype, demo builds only */}
        {M && (
          <Route element={<ProtectedRoute requireRole="employer" />}>
            <Route element={<M.EmployerLayout />}>
              <Route path="/employer/dashboard" element={<M.EmployerDashboard />} />
              <Route path="/employer/jobs" element={<M.EmployerJobs />} />
              <Route path="/employer/jobs/new" element={<M.PostJob />} />
              <Route path="/employer/jobs/:id" element={<M.JobManage />} />
              <Route path="/employer/jobs/:id/edit" element={<M.PostJob />} />
              <Route path="/employer/checkout" element={<M.Checkout />} />
              <Route path="/employer/billing" element={<M.Billing />} />
              <Route path="/employer/company" element={<M.Company />} />
            </Route>
          </Route>
        )}

        {/* Any authenticated user, any role */}
        <Route element={<ProtectedRoute />}>
          <Route path="/account" element={<AccountPage />} />
        </Route>

        {/* Admin + Superadmin — superadmins can reach everything an admin can */}
        <Route element={<ProtectedRoute requireRole={['admin', 'superadmin']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/applicants" element={<ApplicantsPage />} />
            <Route path="/admin/applicants/:id" element={<ApplicantDetailPage />} />
            <Route path="/admin/builder" element={<CareerBuilderPage />} />
            {M && <>
              <Route path="/admin/jobs" element={<M.AdminJobs />} />
              <Route path="/admin/jobs/:id" element={<M.JobManage />} />
              <Route path="/admin/insights" element={<M.Sectors />} />
              <Route path="/admin/journeys" element={<M.Journeys />} />
              <Route path="/admin/journeys/:id" element={<M.Journey />} />
              <Route path="/admin/placements" element={<M.Placements />} />
            </>}

            {/* Superadmin-only, nested so it shares the same sidebar layout */}
            <Route element={<ProtectedRoute requireRole="superadmin" />}>
              <Route path="/superadmin/users" element={<UsersPage />} />
              <Route path="/superadmin/settings" element={<SiteSettingsPage />} />
              {M && <>
                <Route path="/superadmin/overview" element={<M.Overview />} />
                <Route path="/superadmin/revenue" element={<M.Revenue />} />
                <Route path="/superadmin/employers" element={<M.EmployersAdmin />} />
              </>}
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {DemoBanner && <Suspense fallback={null}><DemoBanner /></Suspense>}
    </Suspense>
  )
}

export default App
