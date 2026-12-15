# Personal Finance Intelligence Dashboard

A local-first, single-user personal finance dashboard built with Node.js, Express, and browser-side JavaScript modules. The Express process serves static files and a health endpoint; financial records are stored in IndexedDB in the browser and are not posted to the server.

## Requirements

- Node.js 20 or newer
- npm
- A modern desktop browser with IndexedDB support

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). For development with automatic server restart:

```bash
npm run dev
```

Health check: `http://localhost:3000/health`.

## Main workflows

1. **Import transactions:** Open Transactions, choose a CSV, and import. Required headers: `date`, `description`, and `amount`. Common aliases such as `transaction date`, `memo`, `payee`, and `transaction amount` are recognized. Dates must be ISO `YYYY-MM-DD`. Positive amounts are income; negative amounts are expenses. A debit/credit pair is also supported.
2. **Review categories:** Known merchant/description patterns are categorized with transparent deterministic rules. Unknown descriptions are marked `Review`. Select Edit to manually assign a category.
3. **Avoid duplicate imports:** A duplicate fingerprint uses date, amount in cents, and normalized description. Potential matches are skipped to avoid double-counting. The rule is intentionally simple; review unusual bank-export conventions before relying on it.
4. **Budgets:** Set monthly limits by category. Actual spending is calculated from negative transactions in the current calendar month.
5. **Reports:** Completed calendar months with transaction data are selectable. Reports include income, spending, category totals, transaction details, recurring-payment candidates, and evidence-based insights.
6. **Forecast:** Requires expense history in at least three distinct months. The baseline forecast uses the simple average by category across the most recent six available expense months (or fewer when only three to five are available). It repeats that baseline for the next 12 months; it does not infer seasonality or guarantee future spending.
7. **Financial planning:** Add tuition, student loan, or other obligations. Retirement projections compound the entered balance and monthly contributions using the entered annual growth assumption, and show an inflation-adjusted value.
8. **Export and backup:** Export transactions as CSV or all application records as JSON. Restore accepts the application's version-1 JSON backup schema and validates records before writing.

## Supported CSV format

```csv
date,description,amount
2026-01-03,Campus bookstore,-42.50
2026-01-05,Part-time paycheck,450.00
2026-01-08,Monthly rent,-750.00
```

The importer accepts UTF-8 CSV, quoted fields, commas inside quoted values, and escaped quotes. Maximum upload size is 15 MB. Invalid rows are reported and skipped; a file with missing required headers is rejected.

## Storage and privacy

- IndexedDB database: `personal-finance-dashboard`.
- Stores: transactions, budgets, obligations, and settings.
- The app does not use a remote database, external finance API, cloud sync, analytics, or telemetry.
- Express does not receive financial records. Static page requests and `/health` are the only server routes.
- Browser storage is not encrypted by this application. It is subject to browser-profile access and browser/device loss. Export backups regularly and protect backup files.
- The server's Content Security Policy is self-only. The stylesheet uses system fonts; no remote assets are required.

## Architecture

- `src/server/app.js`: Express static-file host and non-financial health endpoint.
- `public/js/storage.js`: IndexedDB persistence adapter.
- `public/js/domain.js`: shared money/date/CSV validation, normalization, categorization, and duplicate fingerprint functions.
- `public/js/services.js`: transaction, budget, analysis, forecast, retirement, and obligation business logic.
- `public/js/app.js`: application controller, page rendering, and DOM event wiring.
- `public/pages/`: reserved page entry points matching the original blueprint; the initial working release uses a single accessible page shell with navigable sections in `public/index.html`.

The browser code is intentionally placed under `public/js` so ES modules can be loaded directly by the browser. This preserves the planned separation of server, controller, services, storage, and UI without exposing private server source files.

## Tests

```bash
npm test
```

The included Node test suite covers CSV quoting, date validation, money conversion, categorization, and duplicate fingerprints. Browser integration and acceptance testing should also be performed against the workflows above.

## Known limitations and explicit assumptions

- Currency is USD only in this version. Amounts are stored as integer cents.
- Automatic categorization is deterministic keyword matching, not machine learning. Its accuracy depends on the user's transaction descriptions and must be measured against a labeled benchmark before claiming a 95% accuracy target.
- Duplicate detection compares exact date, amount, and normalized description. It may miss duplicates whose bank descriptions differ, or classify two genuinely separate same-day purchases as duplicates.
- Recurring payments are candidates only when at least three similar negative transactions have average intervals near weekly, biweekly, monthly, or quarterly.
- Anomaly detection compares each expense against the mean of at least three earlier transactions in the same category, ordered chronologically. The rule is strict `current > 1.5 × prior average`; it is not a statistical fraud detector.
- Monthly insights are generated only when supported by data. The application will not fabricate three insights to satisfy a numeric target.
- The spending forecast is a transparent baseline, not a prediction. The model currently has no seasonal adjustment or income projection.
- Retirement estimates are illustrative, deterministic calculations. Taxes, fees, investment volatility, contribution changes, and personal circumstances are not modeled. This is not financial advice.
- The demo has no authentication. Local browser storage is not a security boundary against someone with access to the browser profile. Do not use it as a production financial service.
- No cloud synchronization or external account integration is implemented; those items were explicitly deferred by the supplied local-only scope.
- No data is encrypted at rest by this application. Browser/device-level encryption is outside this demo's control.

## Suggested release checks

- Test the CSV examples and malformed input cases.
- Test import idempotency by importing the same file twice.
- Verify a category correction updates reports and budgets.
- Test backup, clear data, and restore in a non-production browser profile.
- Verify the browser Network panel shows no financial record payloads leaving the browser.
- Run dependency audit (`npm audit`) and resolve critical/high findings before release.
- Perform keyboard, screen-reader, contrast, and browser compatibility testing.
# personal-finance-dashboard
