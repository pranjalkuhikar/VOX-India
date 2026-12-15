# Product roadmap

## Foundation
- [x] Monorepo and three application shells
- [x] Express API shell and health endpoint
- [x] Shared domain contracts
- [ ] CI, linting and test coverage gates
- [x] Authentication foundation, customer registration, login and role middleware
- [x] One-time initial admin bootstrap and admin-only staff provisioning
- [ ] Refresh sessions, session revocation and account recovery

## Customer experience
- [x] Product catalogue API, customer listing, search and filters
- [ ] Product detail pages and finish selection
- [ ] Saved projects
- [ ] Room/project planner
- [ ] Material estimator with transparent assumptions
- [ ] Enquiry and quotation request flow

## Employee workspace
- [x] Lead inbox, creation, status updates and role-scoped assignment API
- [x] Employee workspace connected to live lead data
- [x] Lead activity notes and interaction history (initial API and workspace action)
- [x] Next follow-up date stored and due counts shown in workspace
- [ ] Automated follow-up reminders\n- [x] Employee in-app notification center for quotation sent / accepted / rejected events
- [x] Quotation creation API with product price snapshots, integer-paise totals and status workflow (initial version)
- [x] Employee workspace quotation creation and status actions (initial version)
- [x] Quotation revision history with previous-version snapshots
- [x] Printable quotation document with browser Save as PDF
- [x] Quotation email notifications (optional Resend integration)\n- [x] Customer quotation review and accept / reject workflow
- [ ] Dealer directory and order tracking

## Management
- [ ] KPI overview with date filters
- [ ] Lead funnel and conversion reporting
- [ ] Sales and quotation analytics
- [ ] Product and dealer performance reporting
- [ ] Employee activity and audit views

## Production readiness
- [ ] Threat model and security review
- [ ] Integration and end-to-end tests
- [ ] Observability, alerting and backups
- [ ] Accessibility and performance audit
- [ ] User acceptance testing with real business stakeholders

Priorities and workflows must be validated with VOX India stakeholders. No real company data should be added without authorization.
