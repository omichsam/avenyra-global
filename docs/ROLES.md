# Avenyra Global: roles and processes (proposed design)

**Status: proposal.** This describes the full role model the portal should grow into to cover recruitment, HR outsourcing, employer of record (EOR), payroll and billing. It is not how the system works today. For the current system (four roles: visitor, applicant, admin, superadmin), see [PROCESSES.md](PROCESSES.md). Section 9 maps today's roles onto this design and suggests an order to build it in.

## Contents

1. [Design principles](#1-design-principles)
2. [All roles at a glance](#2-all-roles-at-a-glance)
3. [The person lifecycle](#3-the-person-lifecycle)
4. [Roles and their processes](#4-roles-and-their-processes)
5. [End-to-end business processes](#5-end-to-end-business-processes)
6. [Approval workflows](#6-approval-workflows)
7. [Permission matrix](#7-permission-matrix)
8. [Security and compliance rules](#8-security-and-compliance-rules)
9. [From today's system to this design](#9-from-todays-system-to-this-design)

## 1. Design principles

1. **Roles are bundles of permissions, and both are editable.** A superadmin can create new roles or adjust existing ones (for example a "Senior Recruiter") without code changes. Permissions are fine-grained, such as `candidates.view`, `payroll.approve`, `invoices.send`.
2. **Every permission has a scope** that limits which records it covers:

   | Scope | Covers | Typical holder |
   | --- | --- | --- |
   | All | Every record in the system | Super Admin, Managing Director, Auditor |
   | Team | Records owned by the user's team or branch | Recruitment Manager |
   | Assigned | Records assigned to the user | Recruiter, Account Manager, HR Officer |
   | Organisation | Records belonging to the user's client company | Client roles |
   | Own | The user's own records only | Applicant, Worker, Employee |

3. **One person, many roles.** A user can hold several roles at once (for example Recruiter and Recruitment Coordinator). A worker who later joins Avenyra staff keeps one account.
4. **Client data is walled off.** Every client-related record carries its client company. Client users can never see another client's data.
5. **Segregation of duties.** Whoever prepares money-related work (payroll, invoices, rate changes) cannot approve it. Nobody can approve their own request.
6. **Everything sensitive is logged.** Views of personal data, edits, exports, approvals and role changes go into an audit log.
7. **The backend enforces all of this.** The website only hides what a user can't use; the API must check role, permission and scope on every request.

## 2. All roles at a glance

29 roles in five groups. Codes are used in the tables below.

### Avenyra staff (internal)

| Code | Role | Purpose |
| --- | --- | --- |
| SA | Super Admin | Owns the system: roles, permissions, users, business settings |
| SYS | System Administrator | Technical set-up: integrations, email, storage, backups |
| MD | Managing Director | Oversight, high-value approvals, company-wide reports |
| AM | Account Manager | Owns client relationships, contracts, rates and service levels |
| RM | Recruitment Manager | Leads recruiters, assigns requisitions, reviews shortlists |
| REC | Recruiter | Sources, screens and interviews candidates; builds shortlists |
| RC | Recruitment Coordinator | Schedules interviews and assessments; candidate logistics |
| ONB | Onboarding Specialist | Offer letters, contracts, documents, background checks |
| HRO | HR Officer | Day-to-day HR for deployed staff: records, leave, cases, performance |
| PAY | Payroll Officer | Prepares payroll, statutory deductions, payslips |
| FIN | Finance Manager | Approves payroll, invoices, payments and rate changes |
| BIL | Billing Officer | Raises client invoices, tracks payments, reconciles accounts |
| CMP | Compliance Officer | Labour law, statutory filings, contracts, document expiry |
| DPO | Data Protection Officer | Consent, retention, data requests, breach handling |
| MKT | Content Manager | Website content, job adverts, FAQ, leadership, news |
| SUP | Support Agent | Helpdesk for candidates, workers and clients |
| AUD | Auditor | Read-only access to everything, including the audit log |

### Client organisations (external)

| Code | Role | Purpose |
| --- | --- | --- |
| CAO | Client Account Owner | Signs the contract, manages the client's users, approves requisitions |
| CHM | Client Hiring Manager | Raises job requests, reviews shortlists, approves offers |
| CLM | Client Line Manager | Supervises deployed staff: approves timesheets and leave, gives feedback |
| CFN | Client Finance Contact | Receives invoices and statements, records payments, raises billing queries |
| CVW | Client Viewer | Read-only view of the client's workforce and reports |

### Workforce (people Avenyra recruits or employs)

| Code | Role | Purpose |
| --- | --- | --- |
| APP | Applicant / Candidate | Job seeker; applies and goes through selection |
| OSW | Outsourced Worker | Placed with a client on an assignment managed by Avenyra |
| EOR | EOR Employee | Legally employed by Avenyra on a client's behalf |
| ALU | Alumni | Former worker or employee; keeps access to their documents |

### Partners (external)

| Code | Role | Purpose |
| --- | --- | --- |
| PAG | Partner Agency | Sub-contracted recruiter that submits candidates to openings |
| SVP | Service Provider | Background checks, medical exams, training; completes assigned tasks |

### Public

| Code | Role | Purpose |
| --- | --- | --- |
| VIS | Visitor | Anyone on the public website, not signed in |

## 3. The person lifecycle

People move through stages, and their role changes with them, on the **same account**:

```
Visitor → Applicant → Candidate (in a pipeline) → Offered → Onboarding
        → Outsourced Worker  or  EOR Employee  → Offboarded → Alumni
```

| Stage | Role held | What changes |
| --- | --- | --- |
| Visitor | VIS | Not signed in |
| Applicant | APP | Has an account and profile; may have applications |
| Candidate | APP | Application is in a pipeline for an opening |
| Offered | APP | Offer issued, awaiting acceptance |
| Onboarding | APP | Accepted; documents and checks in progress |
| Active | OSW or EOR | Deployed; gets timesheets, leave, payslips |
| Offboarded | OSW or EOR | Exit in progress; final dues being processed |
| Alumni | ALU | Gone; keeps read access to payslips, P9 forms and certificate of service |

Client companies have their own lifecycle: **Prospect → Contracting → Active → Renewal → Ended.**

## 4. Roles and their processes

### 4.1 Avenyra staff

#### Super Admin (SA)
1. Create, edit, deactivate and delete user accounts of any role.
2. Create and edit roles and the permissions inside them.
3. Configure business settings: career fields, pipeline stages, leave types, approval chains, email templates, statutory rates.
4. Approve privileged role changes (a second Super Admin must confirm any new Super Admin or Finance role).
5. View the audit log and all reports.

#### System Administrator (SYS)
1. Set up integrations: email sending, file storage, e-signature, accounting software, payment gateways.
2. Manage API keys and webhooks.
3. Monitor system health, backups and error reports.
4. No access to personal data beyond what troubleshooting requires, and that access is logged.

#### Managing Director (MD)
1. View company-wide dashboards: revenue, placements, headcount, payroll cost, margins.
2. Approve new client contracts and rate cards.
3. Approve high-value payroll runs and invoices above a set limit.
4. Sign off disciplinary outcomes and terminations where policy requires it.

#### Account Manager (AM)
1. Register prospects and convert them into clients.
2. Draft contracts, rate cards and service levels; send them for signature.
3. Set up the client's portal users (Account Owner first).
4. Accept job requisitions from clients and pass them to Recruitment.
5. Check offer rates against the agreed margin before offers go to the client.
6. Handle contract renewals, extensions and client escalations.
7. Track service-level performance (time to shortlist, time to fill).

#### Recruitment Manager (RM)
1. Receive accepted requisitions and assign them to recruiters.
2. Monitor pipelines and recruiter workloads.
3. Review shortlists before they go to clients.
4. Manage partner agencies and their submissions.
5. Report on time to fill, source of hire and pipeline health.

#### Recruiter (REC)
1. Publish job adverts for assigned openings (with Content Manager approval if required).
2. Search the candidate database; source and invite candidates.
3. Screen applications; review answers and CVs.
4. Move candidates through pipeline stages; add notes, tags and ratings.
5. Run interviews and record feedback.
6. Build and submit shortlists.
7. Draft offers for approval.

#### Recruitment Coordinator (RC)
1. Schedule interviews and assessments between candidates, recruiters and client managers.
2. Send invitations, reminders and joining instructions.
3. Book assessment slots with service providers.
4. Update candidate logistics (venue, link, documents to bring).

#### Onboarding Specialist (ONB)
1. Generate offer letters and employment or assignment contracts from templates.
2. Send documents for e-signature and track acceptance.
3. Collect onboarding documents: national ID, KRA PIN, NSSF and SHA (SHIF) numbers, bank details, certificates.
4. Order background, reference and medical checks from service providers.
5. Track document completeness and check results.
6. Activate the worker or employee record once everything is cleared.

#### HR Officer (HRO)
1. Maintain workforce records: job details, salary, contract dates, emergency contacts.
2. Manage leave policies and balances; record approved leave.
3. Open and manage HR cases: grievances, disciplinary matters, investigations.
4. Run performance reviews and probation confirmations.
5. Process contract changes: promotions, salary reviews, transfers, extensions.
6. Process exits: resignation, end of contract, termination; issue certificates of service.
7. Send payroll changes (new starters, leavers, salary changes, unpaid leave) to Payroll.

#### Payroll Officer (PAY)
1. Lock approved timesheets and payroll changes for the period.
2. Prepare the monthly payroll: gross pay, allowances, overtime, deductions.
3. Calculate statutory deductions: PAYE, NSSF, SHIF, Affordable Housing Levy; employer contributions such as NITA. Rates are settings, never hard-coded, because they change.
4. Submit the payroll for approval.
5. After approval: publish payslips, generate bank payment files, prepare statutory returns.
6. Produce annual P9 forms and payroll reports.
7. Calculate final dues for leavers.

#### Finance Manager (FIN)
1. Approve or reject payroll runs (cannot approve one they prepared).
2. Approve invoices, credit notes and write-offs.
3. Approve changes to pay rates and client rate cards.
4. Release salary payments and statutory payments.
5. View financial reports: receivables, payroll cost, margin per client.

#### Billing Officer (BIL)
1. Generate client invoices from approved timesheets, payroll or placement fees.
2. Submit invoices for approval, then send them to clients.
3. Record payments and reconcile client accounts.
4. Chase overdue invoices and send statements.
5. Respond to client billing queries.

#### Compliance Officer (CMP)
1. Verify onboarding documents and work permits.
2. Track expiring documents (contracts, permits, certifications) and trigger renewals.
3. Confirm statutory returns are filed and paid on time (KRA, NSSF, SHA, Housing Levy).
4. Keep contract templates and policies aligned with Kenyan labour law.
5. Prepare for audits and inspections.

#### Data Protection Officer (DPO)
1. Manage consent records and privacy notices.
2. Handle data-access, correction and deletion requests within the legal time limits.
3. Set and enforce data-retention rules (for example, delete unsuccessful applications after a set period).
4. Record and respond to data breaches.
5. Maintain Avenyra's registration and records with the Office of the Data Protection Commissioner (ODPC), as required under Kenya's Data Protection Act, 2019.

#### Content Manager (MKT)
1. Edit website content: homepage sections, services, FAQ, leadership, partners.
2. Publish and unpublish job adverts.
3. Write news and insights posts.
4. Manage page titles and descriptions for search engines.

#### Support Agent (SUP)
1. Receive and answer helpdesk tickets from candidates, workers and clients.
2. Help with account issues (resend invitations, unlock accounts) without seeing pay or HR case details.
3. Route tickets to HR, Payroll, Billing or Recruitment.
4. Track response and resolution times.

#### Auditor (AUD)
1. Read-only access to all modules, including the audit log.
2. Export reports for audits (exports are themselves logged).
3. No create, edit, approve or delete actions anywhere.

### 4.2 Client organisations

#### Client Account Owner (CAO)
1. Review and sign the service contract and rate card.
2. Add and remove the company's portal users and assign their client roles.
3. Approve job requisitions raised by hiring managers.
4. View all of the company's openings, workforce, invoices and reports.
5. Approve or request terminations of deployed staff.

#### Client Hiring Manager (CHM)
1. Raise job requisitions (role, number of people, budget, start date).
2. Review shortlisted candidates and their CVs.
3. Give interview feedback; accept or decline candidates.
4. Approve offers for their openings.

#### Client Line Manager (CLM)
1. View the deployed staff who report to them.
2. Approve or reject timesheets and overtime.
3. Approve or reject leave requests.
4. Give performance feedback; raise concerns or HR cases.

#### Client Finance Contact (CFN)
1. Receive invoices and statements.
2. Record or confirm payments.
3. Raise billing queries and download tax documents.

#### Client Viewer (CVW)
1. Read-only view of the company's openings, workforce and reports.

### 4.3 Workforce

#### Applicant / Candidate (APP)
1. Register, manage profile and reusable CV.
2. Browse and apply to job openings; answer screening questions.
3. Track application status at each stage.
4. Book or confirm interview slots.
5. Accept or decline offers; sign contracts electronically.
6. Upload onboarding documents.
7. Withdraw applications; request deletion of their data.

#### Outsourced Worker (OSW)
1. View assignment details: client, role, supervisor, contract dates.
2. Submit timesheets and overtime.
3. Request leave and see balances.
4. Download payslips and P9 forms.
5. Update personal and bank details (changes reviewed by HR).
6. Raise HR or support tickets.
7. Complete performance self-reviews; acknowledge policies.
8. Resign or confirm end-of-assignment details.

#### EOR Employee (EOR)
Everything an Outsourced Worker can do, plus:
1. View the employment contract with Avenyra as legal employer.
2. View statutory contributions and benefits (for example medical cover, pension).
3. Receive and acknowledge employer letters (confirmations, salary reviews).

#### Alumni (ALU)
1. Download past payslips, P9 forms and the certificate of service.
2. Update contact details.
3. Opt in to hear about new openings (which turns them back into an Applicant if they apply).

### 4.4 Partners

#### Partner Agency (PAG)
1. View openings shared with the agency.
2. Submit candidates (with candidate consent recorded).
3. Track the status of their submissions.
4. View placement fees owed to them.

#### Service Provider (SVP)
1. Receive assigned tasks: background check, medical exam, training session.
2. Upload results and certificates.
3. Invoice Avenyra for completed tasks.
4. Sees only the minimum candidate details needed for the task.

### 4.5 Visitor (VIS)
1. Browse the public website and job adverts.
2. Send an enquiry or request a consultation.
3. Register as an applicant, or request a client account (reviewed by an Account Manager).

## 5. End-to-end business processes

Each process lists its steps and who does each one.

### 5.1 Client onboarding and contracting
1. Visitor enquires, or Account Manager registers a prospect (AM).
2. Needs assessment and proposal (AM).
3. Contract and rate card drafted (AM), approved internally (MD), signed by the client (CAO).
4. Client portal set up: Account Owner invited, who then adds colleagues (AM, CAO).

### 5.2 Job requisition
1. Hiring manager raises a requisition (CHM).
2. Client approves it (CAO).
3. Avenyra accepts it and confirms the fee or rate (AM).
4. Assigned to a recruiter (RM).

### 5.3 Sourcing and applications
1. Job advert published (REC, MKT).
2. Candidates apply, are invited, or are submitted by partner agencies (APP, REC, PAG).
3. Duplicate check and automatic knockout-question screening (system).

### 5.4 Screening and shortlisting
1. Applications screened; notes and ratings added (REC).
2. Interviews scheduled (RC) and held (REC, CHM).
3. Shortlist reviewed (RM) and shared with the client (REC).
4. Client accepts or declines candidates (CHM).

### 5.5 Offer
1. Offer drafted (REC).
2. Rate checked against the agreed margin (AM).
3. Offer approved (CHM; FIN if the rate is outside the rate card).
4. Offer letter sent and accepted electronically (ONB, APP).

### 5.6 Onboarding and checks
1. Contract generated and signed (ONB, APP).
2. Documents collected: ID, KRA PIN, NSSF, SHA, bank details (APP, ONB).
3. Background, reference and medical checks ordered and completed (ONB, SVP).
4. Documents verified (CMP).
5. Worker or employee activated; payroll record created (ONB, HRO, PAY).

### 5.7 Deployment
1. Assignment created with client, line manager, dates and pay rate (HRO).
2. Worker gets portal access as OSW or EOR (system).
3. Line manager confirms the start (CLM).

### 5.8 Time and attendance
1. Worker submits a weekly or monthly timesheet (OSW, EOR).
2. Line manager approves or returns it (CLM).
3. Payroll locks approved timesheets for the period (PAY).

### 5.9 Leave
1. Worker requests leave (OSW, EOR).
2. Line manager approves (CLM).
3. HR records it and updates balances (HRO).

### 5.10 Monthly payroll
1. Cut-off: timesheets and HR changes locked (PAY).
2. Payroll calculated with statutory deductions (PAY).
3. Changes verified (HRO).
4. Payroll approved (FIN; MD above the set limit).
5. Payments released; payslips published (FIN, PAY).
6. Statutory returns filed and paid; filing confirmed (PAY, CMP).

### 5.11 Billing
1. Invoices generated from approved timesheets, payroll or placement fees (BIL).
2. Invoices approved (FIN).
3. Invoices sent; client receives them (BIL, CFN).
4. Payment recorded and reconciled; overdue invoices chased (BIL, CFN).

### 5.12 HR cases
1. Case raised by a worker, line manager or HR (OSW, EOR, CLM, HRO).
2. Investigation and hearing as policy requires (HRO).
3. Outcome decided; serious outcomes signed off (HRO, MD, CAO where the contract requires).
4. Outcome communicated and recorded (HRO).

### 5.13 Performance
1. Review cycle opened (HRO).
2. Self-review (OSW, EOR) and manager review (CLM).
3. Outcome agreed; probation confirmed or extended (HRO).

### 5.14 Offboarding
1. Exit started by resignation, end of contract or termination (OSW, EOR, CAO, HRO).
2. Exit checklist: handover, equipment, final timesheet (HRO, CLM).
3. Final dues calculated and approved (PAY, FIN).
4. Certificate of service issued (HRO).
5. Account changed to Alumni (system).

### 5.15 Compliance and document expiry
1. System tracks expiry dates for contracts, permits and certificates.
2. Alerts sent 60, 30 and 7 days before expiry (system to CMP, HRO).
3. Renewal handled and new document verified (HRO, CMP).

### 5.16 Data protection requests
1. Person submits an access, correction or deletion request (APP, OSW, EOR, ALU).
2. Identity verified; request fulfilled within the legal time limit (DPO).
3. Retention rules applied automatically (system, DPO).

### 5.17 Support
1. Ticket raised from any portal (all external roles).
2. Answered or routed to the right team (SUP).
3. Resolved and closed; satisfaction recorded (SUP).

### 5.18 Website content
1. Content drafted (MKT).
2. Published, optionally after approval (SA or MD).

## 6. Approval workflows

| Workflow | Prepared by | Approved by | Rule |
| --- | --- | --- | --- |
| Client contract and rate card | AM | MD, then CAO signs | No client goes live without both |
| Job requisition | CHM | CAO, then AM accepts | Client-side approval first |
| Shortlist to client | REC | RM | Optional per client |
| Offer | REC | AM (margin), CHM | FIN too if outside the rate card |
| Worker activation | ONB | CMP | All documents and checks cleared |
| Timesheet | OSW / EOR | CLM | Locked once in a payroll run |
| Leave | OSW / EOR | CLM | HRO can override with a reason |
| Payroll run | PAY | FIN (MD above limit) | Preparer cannot approve |
| Invoice / credit note | BIL | FIN | Preparer cannot approve |
| Pay or rate change | HRO / AM | FIN | Logged with effective date |
| Disciplinary outcome / termination | HRO | MD (and CAO if contract requires) | Documented hearing required |
| New Super Admin or Finance role | SA | A second SA | Nobody grants themselves privileges |
| Data deletion request | DPO | DPO (logged) | Legal holds override deletion |

## 7. Permission matrix

**Key:** F = full (create, edit, delete) · A = approve · E = edit · V = view · O = own records only · · = no access. Scope rules from section 1 still apply (for example a Recruiter's V on candidates covers assigned openings only).

### 7.1 Avenyra staff

| Module | SA | SYS | MD | AM | RM | REC | RC | ONB | HRO | PAY | FIN | BIL | CMP | DPO | MKT | SUP | AUD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Clients and contracts | F | · | A | F | V | V | · | V | V | V | V | V | V | · | · | V | V |
| Requisitions | F | · | V | A | F | E | V | V | · | · | · | · | · | · | · | · | V |
| Candidates and pipeline | F | · | V | V | F | E | E | V | V | · | · | · | V | V | · | V | V |
| Interviews | F | · | V | V | E | E | F | V | · | · | · | · | · | · | · | · | V |
| Offers | F | · | V | A | V | E | · | E | V | · | A | · | · | · | · | · | V |
| Onboarding and documents | F | · | V | V | V | V | · | F | E | V | · | · | A | V | · | · | V |
| Workforce records | F | · | V | V | · | · | · | E | F | V | V | · | V | V | · | V | V |
| Timesheets | F | · | V | V | · | · | · | · | E | E | V | V | · | · | · | · | V |
| Leave | F | · | V | V | · | · | · | · | F | V | · | · | · | · | · | · | V |
| Payroll | F | · | A | · | · | · | · | · | V | F | A | V | V | · | · | · | V |
| Statutory remittances | F | · | V | · | · | · | · | · | · | F | A | · | E | · | · | · | V |
| Billing and invoices | F | · | A | V | · | · | · | · | · | V | A | F | · | · | · | · | V |
| HR cases | F | · | A | V | · | · | · | · | F | · | · | · | V | V | · | · | V |
| Performance | F | · | V | V | · | · | · | · | F | · | · | · | · | · | · | · | V |
| Offboarding | F | · | A | V | · | · | · | E | F | E | A | V | V | · | · | · | V |
| Compliance and expiry | F | · | V | · | · | · | · | E | E | · | · | · | F | V | · | · | V |
| Data protection requests | V | · | V | · | · | · | · | · | V | · | · | · | V | F | · | · | V |
| Website content | F | · | A | · | · | V | · | · | · | · | · | · | · | · | F | · | V |
| Support tickets | F | · | V | V | V | V | V | V | E | E | · | E | · | E | · | F | V |
| Reports and dashboards | F | · | V | V | V | O | · | · | V | V | V | V | V | V | V | V | V |
| Users and roles | F | · | V | E | E | · | · | · | · | · | · | · | · | · | · | E | V |
| System settings and integrations | F | F | · | · | · | · | · | · | · | · | · | · | · | · | · | · | V |
| Audit log | V | V | V | · | · | · | · | · | · | · | · | · | · | V | · | · | V |

Notes: AM's E on users and roles covers client users only. RM's E covers recruiters and partner agencies. SUP's E covers account unlocks and invitation resends, not roles.

### 7.2 External roles

| Module | CAO | CHM | CLM | CFN | CVW | APP | OSW | EOR | ALU | PAG | SVP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Contract and rate card | A | · | · | V | V | · | · | · | · | · | · |
| Requisitions | A | F | V | · | V | · | · | · | · | V | · |
| Candidates and shortlists | V | E | · | · | V | O | · | · | · | O | O |
| Offers | V | A | · | · | · | O | · | · | · | · | · |
| Onboarding documents | · | · | · | · | · | O | O | O | · | · | E |
| Workforce records | V | V | V | · | V | · | O | O | O | · | · |
| Timesheets | V | · | A | V | V | · | O | O | · | · | · |
| Leave | V | · | A | · | V | · | O | O | · | · | · |
| Payslips and P9 | · | · | · | · | · | · | O | O | O | · | · |
| Invoices | V | · | · | E | V | · | · | · | · | O | O |
| HR cases | V | · | E | · | · | · | O | O | · | · | · |
| Performance | V | · | E | · | V | · | O | O | · | · | · |
| Support tickets | O | O | O | O | O | O | O | O | O | O | O |
| Client users | F | · | · | · | · | · | · | · | · | · | · |

## 8. Security and compliance rules

1. **Two-factor sign-in** is mandatory for all Avenyra staff and for client Account Owners and Finance contacts.
2. **Sessions** expire after inactivity: 30 minutes for staff, longer for workforce users. Tokens are kept in secure httpOnly cookies, not browser storage.
3. **Least privilege:** new staff start with the smallest role they need; extra access is requested and approved.
4. **Sensitive fields** (salary, bank details, national ID, medical results, HR case notes) are visible only to roles that need them, and every view is logged.
5. **Exports** of personal data require a permission of their own and are logged.
6. **Data residency and retention:** retention periods are set per record type, with automatic deletion or anonymisation when they end, unless a legal hold applies.
7. **Consent** is recorded with date and wording at signup, at partner-agency submission and for marketing.
8. **Statutory rates** (PAYE bands, NSSF tiers, SHIF, Housing Levy, NITA) are configuration with effective dates, so history stays correct when rates change.

## 9. From today's system to this design

### 9.1 How today's roles map

| Today | Becomes |
| --- | --- |
| Visitor | Visitor (VIS) |
| Applicant | Applicant / Candidate (APP) |
| Admin | Split into Recruitment Manager (RM) and Recruiter (REC) to start |
| Superadmin | Super Admin (SA); website content can move to Content Manager (MKT) |

Existing accounts keep working: current admins become Recruitment Managers with full candidate access, which matches what they can do now.

### 9.2 Suggested build order

| Phase | Theme | Roles introduced | Key processes |
| --- | --- | --- | --- |
| 1 | Recruitment core | SA, RM, REC, AM, CHM, CAO, MKT, AUD | Roles and permissions engine, job openings, pipeline stages, shortlists to clients, notifications, audit log |
| 2 | Onboarding and workforce | ONB, RC, HRO, CMP, CLM, OSW, EOR, SVP | Offers and e-signature, document collection and checks, assignments, timesheets, leave, document expiry |
| 3 | Payroll and billing | PAY, FIN, BIL, CFN, ALU | Payroll runs with statutory deductions, payslips and P9, invoicing, payments, offboarding |
| 4 | Ecosystem | PAG, SUP, DPO, CVW, SYS, MD dashboards | Partner agencies, helpdesk, data protection workflows, integrations, executive reporting |

Phase 1 is the foundation: once roles, permissions and scopes are configurable (section 1), every later role is mostly configuration plus its module.
