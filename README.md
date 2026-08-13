# school-portal E2E tests

Playwright end-to-end suite for `school-portal-ui`'s admin app. **A separate repo on
purpose** — it targets an already-running instance over HTTP and never reaches into
`school-portal-ui`'s internals, so the two stay independently versioned and buildable.

## Prerequisites

1. All three backends running: `master-data-service` (`:8081`), `student-service` (`:8082`),
   `admission-service` (`:8093`).
2. A **second, dedicated** admin dev server instance, separate from your normal one — this
   suite runs against its own `e2etest` tenant so it can never touch your real working data.
   From `school-portal-ui`:

   ```bash
   VITE_TENANT_ID=e2etest npm run dev --workspace=@school-portal/admin -- --port 5099
   ```

   Leave this running in its own terminal. Your normal `npm run dev:admin` (`:5001`,
   `dpsbokaro`) is untouched and can keep running alongside it.
3. `npm install` in this repo, then `npx playwright install chromium` (one-time).

## Running

```bash
npm run e2e         # headless, CI-style
npm run e2e:ui       # interactive runner — time-travel through each step, pick tests to run
npm run e2e:headed   # headless off, watch the browser
npm run e2e:report   # reopen the last HTML report
```

First run provisions the `e2etest` tenant on all three backends automatically (idempotent —
safe to run again). If a backend or the admin instance isn't reachable, the run fails
immediately with a message naming exactly what's down, instead of 30 confusing timeouts.

## Configuration

Copy `.env.example` to `.env` to override any default (all point at localhost by default —
see `config.ts`). Not required for the standard setup above.

## Structure

- `global-setup.ts` — health-checks + tenant provisioning, runs once before the suite.
- `fixtures/api.ts` — typed helpers hitting the real backends directly, for **setup/teardown
  only**. Every assertion in a test still goes through the UI.
- `fixtures/test.ts` — extended `test`/`expect` with an automatic console-error guard. Import
  `test`/`expect` from here, not from `@playwright/test`, in every spec.
- `pages/` — light page objects: locators and actions, no assertions. Specs do the asserting.
- `tests/smoke/` — every admin route loads without console errors.
- `tests/attendance/`, `tests/timetable/` — deeper journeys per feature.

## Known constraints

- **Attendance records have no delete endpoint** (search + upsert only, by backend design —
  attendance is meant to be corrected, not erased). Attendance specs are written to be
  state-tolerant instead of assuming a virgin roster — see `pages/AttendancePage.ts`'s
  `setStudentStatus()`, which takes the pencil-unlock path when a row is already locked from a
  prior run and the direct-click path when it isn't.
- **Attendance can only be written for today** (backend-enforced). A run that straddles
  midnight could see a date flip mid-suite — not engineered around, just noted.
- **Tests run serially** (`workers: 1`, `fullyParallel: false`) because every spec shares the
  same tenant's data — two specs touching Class 1-A's timetable in parallel would collide.
  Growth path: give each spec its own class section (6 are seeded) and raise the worker count.

## Adding a test

1. If the flow needs a known starting state, add a helper to `fixtures/api.ts` rather than
   driving setup through the UI — faster and far less flaky.
2. Add locators/actions to the relevant page object in `pages/`, or create a new one for a new
   feature area.
3. Write the spec importing `test`/`expect` from `../../fixtures/test`, not `@playwright/test`
   directly, so the console-error guard applies.
