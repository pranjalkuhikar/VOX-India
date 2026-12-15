# Product roadmap

## Foundation
- [x] Monorepo and three application shells
- [x] Express API shell and health endpoint
- [x] Shared domain contracts
- [x] CI gates for typecheck, lint, build, unit tests, MongoDB-backed API integration tests and browser smoke tests (coverage thresholds remain open)
- [x] Authentication foundation, customer registration, login and role middleware
- [x] One-time initial admin bootstrap and admin-only staff provisioning
- [x] Rotating refresh sessions, per-session and all-device revocation, and one-time password recovery

## Customer experience
- [x] Product catalogue API, customer listing, search and filters
- [x] Product detail modal with catalogue details and authenticated enquiry submission
- [x] Saved customer projects with account-scoped ownership
- [x] Room/project planner with saved dimensions and product selection
- [x] Material estimator for floor area and four-wall coverage with configurable wastage
- [x] Customer product enquiry routed to an active sales team member

## Employee workspace
- [x] Lead inbox, creation, status updates and role-scoped assignment API
- [x] Employee workspace connected to live lead data
- [x] Lead activity notes and interaction history (initial API and workspace action)
- [x] Next follow-up date stored and due counts shown in workspace
- [x] Automated follow-up reminders (in-app notification scheduler)
- [x] Employee in-app notification center for quotation and follow-up events
- [x] Quotation creation API with product price snapshots, integer-paise totals and status workflow
- [x] Employee workspace quotation creation and status actions
- [x] Quotation revision history with previous-version snapshots
- [x] Printable quotation document with browser Save as PDF
- [x] Quotation email notifications (optional Resend integration)
- [x] Customer quotation review and accept / reject workflow
- [x] Dealer directory API with manager/admin CRUD and staff read access
- [x] Order creation with active-dealer/product checks, server-side price snapshots and stock reservation
- [x] Order lifecycle tracking with validated status transitions and stock restoration on cancellation
- [x] Inventory API with low-stock filters and audited stock adjustments
- [x] Inventory management screens with opening stock and audited adjustments
- [x] Dealer directory and order management screens in employee workspace

## Management
- [x] Manager/admin-only analytics API with date range validation
- [x] Live lead funnel, conversion, quotation and employee performance dashboard
- [x] Accepted and pending quotation value reporting (INR)
- [x] Product and dealer performance reporting in management dashboard
- [x] Employee activity audit API with actor-scoped staff access and manager/admin visibility

## Production readiness
- [x] Dockerized API and three frontend delivery with Nginx reverse proxy configuration
- [x] Deployment and first-admin setup guide
- [ ] Formal threat model and independent security review
- [x] Playwright browser smoke tests for customer enquiry/project planning, employee operations and management reports (API mocked)
- [x] MongoDB-backed API integration tests using an isolated ephemeral database
- [ ] Full browser end-to-end tests against a deployed test environment and shared test database
- [ ] Observability, alerting and backups
- [ ] Accessibility and performance audit
- [ ] User acceptance testing with real business stakeholders

Analytics are calculated from the VOX One database. Metrics are not official VOX India business reporting. Priorities and workflows must be validated with VOX India stakeholders. No real company data should be added without authorization.
