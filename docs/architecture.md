# Architecture and integration notes

## Runtime boundary

Express is a static asset host. It does not accept transaction, budget, obligation, or retirement payloads. All financial workflows run in browser ES modules. IndexedDB is the persistence adapter.

## Main flow: CSV import

`Transactions UI -> app.js controller -> parseTransactionRows -> TransactionService.importParsed -> IndexedDB`

The importer validates required headers and each row. Transaction amounts are converted to integer cents. Category assignment is a deterministic description rule. A fingerprint is calculated from ISO date, integer cents, and normalized description. Existing fingerprints are skipped.

## Analysis flow

`IndexedDB -> TransactionService.all -> AnalysisService / ForecastService -> app.js view rendering`

Category totals, anomaly checks, recurring-payment candidates, monthly insights, and forecast calculations are pure or read-only operations. They do not mutate transaction values.

## Persistence schema

- Transaction: `{ id, date, description, amountCents, category, categorySource, createdAt, source, fingerprint }`
- Budget: `{ id: category, category, limitCents, updatedAt }`
- Obligation: `{ id, type, description, amountCents, dueDate }`
- Settings: reserved for versioned local preferences.

## Important calculation definitions

- Expense: `amountCents < 0`; income: `amountCents > 0`.
- Budget spend: sum of absolute negative transaction amounts for the category in the current calendar month.
- Anomaly: for a transaction, use the mean of at least three earlier negative transactions in the same category; flag only if current absolute amount is strictly greater than 1.5 times that mean.
- Forecast: average category spend across the latest six distinct expense months, requiring at least three months, repeated as a flat 12-month baseline.
- Retirement: monthly compounding of an effective monthly rate derived from the entered nominal annual growth rate; monthly contribution added at month end. Inflation adjustment discounts final annual balances by `(1 + inflation)^year`.

## Extension points

Cloud sync, bank integrations, encrypted backup, multiple currencies, advanced forecasting, and server authentication are intentionally not part of this local-only MVP. Add any such feature behind a new, explicitly consented interface and update the privacy model before implementation.
