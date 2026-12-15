# Implementation status and continuation checklist

This is a working local-first MVP, not a claim that every proposed quality target has been independently certified.

## Implemented in this release

- [x] Node.js + Express static application host and health endpoint.
- [x] Browser-side ES modules and IndexedDB persistence for transactions, budgets, obligations, and settings.
- [x] Single-user navigation for overview, transactions, budgets, reports, planning, and settings.
- [x] CSV import with quoted-field parsing, header validation, row validation, 15 MB file limit, and row-level error reporting.
- [x] Amount normalization to integer cents; original transaction date, description, and amount preserved.
- [x] Deterministic merchant-description categorization; unknown descriptions marked for review.
- [x] Duplicate fingerprint detection during import and backup restoration.
- [x] Manual category correction and transaction filters by date, amount, category, and description.
- [x] Monthly category budgets and current-month remaining/overspend calculations.
- [x] Completed-month reports with an empty state, income, spending, category breakdown, and transaction list.
- [x] Recurring payment candidates using at least three observations and approximate weekly/biweekly/monthly/quarterly intervals.
- [x] Upcoming tuition, student loan, and other obligation records.
- [x] 12-month baseline expense forecast with minimum-history gate and visible method/assumptions.
- [x] Annual retirement estimate with editable growth, inflation, contribution, balance, and horizon assumptions.
- [x] Category anomaly alerts using the documented strict greater-than-150%-of-prior-average rule and minimum three prior observations.
- [x] Evidence-derived monthly insights; the app displays fewer than three if the data cannot support three reliable insights.
- [x] Transaction CSV export, complete JSON export/backup, backup validation, and merge-style restore.
- [x] Privacy disclosure, no finance-data API routes, self-only network CSP, and destructive local-data deletion confirmation.
- [x] Unit tests for CSV parsing, date validation, cents conversion, category mapping, and duplicate fingerprints.

## Remaining before a production-quality release

- [ ] Add browser automation (e.g. Playwright) for end-to-end acceptance tests of every user story.
- [ ] Add unit/integration tests for budget math, duplicate edge cases, recurring detection, anomaly thresholds, insights, forecasts, retirement calculations, backup merge, and storage failures.
- [ ] Resolve the 95% categorization-accuracy target using a labeled representative benchmark; current rule-based categorization is not yet measured against one.
- [ ] Measure the 90% manual-entry time reduction with a documented baseline and representative workflow.
- [ ] Conduct accessibility audit and usability testing; do not claim 95% compliance/completion without measured results.
- [ ] Benchmark 95th-percentile load/import/report times with a defined transaction-volume workload.
- [ ] Run `npm audit` in an environment with registry access and resolve Critical/High dependency findings.
- [ ] Validate restore atomicity under quota and interrupted-write conditions; consider a single IndexedDB transaction for all stores.
- [ ] Improve duplicate detection configurability and let users review ambiguous potential duplicates.
- [ ] Add category rules editor and a labeled categorization feedback/benchmark workflow.
- [ ] Add recurring subscription confidence and next expected date, if desired.
- [ ] Add period selectors to financial overview and retirement inputs for savings/debt detail.
- [ ] Decide whether encrypted backups are required; browser IndexedDB is not encrypted by this app.
- [ ] Add documented browser support matrix and test Firefox, Chrome, Safari, and mobile layouts.
- [ ] Generate and commit `package-lock.json` by running `npm install` in a registry-connected development environment.
- [ ] Revisit cloud sync only as a separate opt-in project with authentication, consent, encryption, server storage, deletion, and threat-model requirements.

## Scope boundaries

No bank APIs, cloud synchronization, external communications, server-side financial storage, or real authentication are included. The local demo is not suitable for multi-user or production financial data without a security redesign.
