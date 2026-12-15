# Suggested next prompt

Continue development of the existing Personal Finance Intelligence Dashboard. Treat the attached/existing project ZIP as the source of truth; do not replace working features or reorganize unrelated files. Inspect the current code first, then implement the next checklist items below end to end. Return only changed/new files plus exact merge instructions, and provide a refreshed ZIP.

## Carry-forward checklist

### Completed in MVP
- [x] Express static host; local-only IndexedDB persistence.
- [x] CSV import, validation, row errors, categorization, review, duplicate skipping.
- [x] Manual category corrections and combined transaction filters.
- [x] Budgets and current-month summaries.
- [x] Completed-month reports, recurring candidates, and data-supported insights.
- [x] Tuition/student-loan obligations.
- [x] 12-month baseline forecast and assumption disclosure.
- [x] Annual retirement projection and assumptions.
- [x] Anomaly alerts with a documented strict 50% threshold.
- [x] CSV/JSON export, JSON backup validation, and restore.
- [x] Five domain unit tests.

### Next implementation increment
- [ ] Add Playwright browser tests for the end-to-end flows: import, duplicate re-import, manual correction, filters, budget update, monthly report empty state, recurring detection, obligations, forecast insufficient/sufficient data, retirement recalculation, anomaly boundary, export, restore, and delete.
- [ ] Add focused unit tests for all calculation services and boundary conditions.
- [ ] Make backup restoration atomic across IndexedDB stores so a quota/write failure cannot leave a partially restored dataset.
- [ ] Add a transaction-volume fixture and measure import, dashboard, and report performance; optimize rendering/persistence if needed.
- [ ] Add an automated security/dependency audit step and document its results.

### Later increments
- [ ] Benchmark categorization accuracy on a labeled dataset and tune rules to reach the 95% target before claiming it.
- [ ] Measure the manual-entry time reduction target against a documented baseline.
- [ ] Conduct accessibility and usability evaluations against the stated 95% targets.
- [ ] Improve duplicate review for ambiguous matches; add a category rules editor.
- [ ] Add richer savings/debt inputs and a selected-period financial overview.
- [ ] Decide on encrypted backup and a formal browser support matrix.

## Merge instructions for the next increment

1. Unzip the new delivery into a separate temporary folder; keep the current project folder untouched until reviewing the diff.
2. Compare the new files against the current project. Copy only explicitly changed/new files into the existing `personal-finance-dashboard/` folder, preserving relative paths.
3. Do not overwrite user data: IndexedDB records live in the browser and are not inside the ZIP.
4. Run `npm install`, then `npm test`, then the new browser-test command documented by the increment.
5. Start with `npm start`, run the acceptance checklist, and keep a copy of the previous ZIP for rollback.
6. If `package-lock.json` is generated, commit it with `package.json` so future installs are reproducible.
