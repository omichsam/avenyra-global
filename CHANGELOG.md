# Changelog

All notable changes to the Avenyra Global website and portals. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/); see [docs/VERSIONING.md](docs/VERSIONING.md) for how versions are chosen and released.

Items marked **Preview** run on demo data only (development and the GitHub Pages build) and are not in the production build until the backend supports them.

## [Unreleased]

## [1.2.0] - 2026-11-08

Portal demo, a jobs marketplace preview, the full hiring process after shortlisting, and a personalised dashboard for every user.

### Added
- Portal demo at `/demo`: pick Applicant, Employer, Admin or Superadmin and explore with sample data; a floating bar switches roles or exits. Linked from the login page.
- Comprehensive admin dashboard: date range filter (7, 30, 90 days, all time), headline figures with period comparisons, applications over time, application pipeline, top locations, applicants by career field, recent activity and a needs-attention row.
- Shared chart kit (stat tiles, ranked and stacked bars, column chart with hover readout and data table, stage stepper) using a colour-blind-checked palette.
- Preview: jobs marketplace with a new Employer role.
  - Public jobs board with search and filters, and a job page personalised for visitors, applicants, the employer who posted it and Avenyra staff.
  - “Advertise jobs” page with pricing and self-service employer portal sign-up.
  - Employer portal: dashboard, post jobs, my jobs, checkout (Standard KES 7,500, Featured KES 15,000, 10% off three or more; M-Pesa or card, simulated), billing and company profile.
  - Job insights for employers and staff: views, hiring funnel, applicant sources and a candidate pipeline board.
  - Admin: job ad approval queue, sector analysis, and user journeys (how each person arrived and every step since).
  - Superadmin: revenue and employer accounts.
  - “How the portal works” page: interaction map, handoffs between users, each role’s steps with “Try it” links, and a process library.
- Preview: hiring processes after shortlisting.
  - Interview scheduling with confirm or reschedule by the applicant.
  - Offers with salary and start date; accepting marks the candidate hired.
  - Onboarding after hire: a shared checklist for the new hire (ID, KRA PIN, NSSF, SHA, bank details, contract signature), Avenyra (verification, contract, payroll) and the employer (start date, equipment), with steps that unlock in order.
  - Saved jobs and job alerts for applicants.
  - Notifications for every user, with a bell and unread count in each portal.
- Preview: personalised dashboards.
  - Applicant: next steps, profile strength, offers, interviews, onboarding, applications with progress, saved jobs, alerts and recommendations.
  - Employer: next steps, upcoming interviews, offers and new hires being onboarded.
  - Admin: personal work queue, interviews in the next two days, own week and team activity; new Onboarding page for every new hire.
  - Superadmin: business overview with revenue growth, sign-ups, hiring funnel, users by role, decisions waiting and team activity.
- Versioning: this changelog, the version shown in the site footer, a “What’s new” page at `/changelog`, and `npm run release`.
- `docs/ROLES.md`: proposed 29-role model for recruitment, HR outsourcing, EOR, payroll and billing.

### Changed
- Superadmins land on the business overview in demo builds.
- Dashboards greet users by time of day.
- In demo builds the site menu shows Jobs and For Employers; How We Work and Why Kenya move to the footer.

### Fixed
- Demo responses are now fresh copies, as from a real server, so pages update straight after a save (for example ticking an onboarding step).
- Signed-out visitors could not load the jobs board in demo builds.
- The admin job ads page overflowed on phones.
- Sample payment references and other generated values looked patterned.

## [1.1.0] - 2026-11-06

Search engine optimisation and process documentation.

### Added
- Structured data: business details with services and contact point, website entry, and breadcrumbs on inner pages.
- Twitter/X and locale tags, kept in step per page.
- `docs/PROCESSES.md`: every portal and backend process, API endpoint reference and go-live checklist.

### Changed
- Page titles and descriptions now name the services people search for (recruitment, staffing and payroll in Kenya).
- Key photos are real images with alt text so search engines can index them.
- Heading outline fixed: one h1 per page and no skipped levels.
- `robots.txt` also skips `/login` and `/forgot-password`.

## [1.0.0] - 2026-11-05

First release of the redesigned website, with the existing applicant and admin portals.

### Added
- Redesigned homepage: service panel hero, photo-led sections, solutions tabs, who-we-serve cards, numbered process timeline, Why Kenya mosaic, and contact with FAQ.
- Corporate typography (Plus Jakarta Sans and Inter) and a modernised logo.
- Redesigned footer with consultation panel, contact details and back-to-top.
- GitHub Pages build (`npm run build:pages`) served from `/avenyra-global/`.

### Removed
- Photo credits on images, dash characters in copy, and the duplicate “Why Avenyra” and call-to-action sections.

[Unreleased]: https://github.com/omichsam/avenyra-global/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/omichsam/avenyra-global/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/omichsam/avenyra-global/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/omichsam/avenyra-global/releases/tag/v1.0.0
