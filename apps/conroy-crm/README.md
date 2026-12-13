# Conroy CRM

A CRM that any small business can sign up for and use as its own, with its own name, logo and colour. One Node.js
server, one PostgreSQL database, plain JavaScript in the browser with no build step. The only runtime dependency is
`pg`.

This is phase 1 (sign-up, sign-in, branding, settings, account, help). What phase 1 delivers and how it is built is in
[docs/PHASE-1-BRIEF.md](docs/PHASE-1-BRIEF.md).

## Where the design lives

| Document | What it holds |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | What the product does (part A is the final word) |
| [docs/PHASE-1-BRIEF.md](docs/PHASE-1-BRIEF.md) | The phase-1 build: files, endpoints, screens, security controls, tests |
| [docs/schema.sql](docs/schema.sql) | The whole database; `server/db/migrations/0001_phase1.sql` is cut from it |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How a request works, roles, jobs, configuration (§11) |
| [docs/API.md](docs/API.md), [docs/UI.md](docs/UI.md), [docs/PERMISSIONS.md](docs/PERMISSIONS.md) | Endpoints, screens and wording, access levels |
| [docs/rls-proof.js](docs/rls-proof.js) | The database attack proofs, ported into `test/rls/` |

## What you need

- Node.js 22.12 or later (CI also runs Node 24, the deploy target)
- PostgreSQL 16 or later (its programs on the machine for the tests; `PG_BIN` can point at their folder)

```sh
npm ci --ignore-scripts
```

## Run it locally

```sh
node tools/pg-test-cluster.js        # a throwaway database, migrated; prints the connection strings and the key
```

It keeps running; Ctrl-C stops PostgreSQL and deletes its data. Run it as a user that may start PostgreSQL (as
root it switches to the `postgres` OS user).

Copy what it prints into your environment along with the rest of [.env.example](.env.example) (for local work:
`NODE_ENV=development`, `APP_ORIGIN=http://localhost:8080`, `MAILER=outbox`, `MAIL_OUTBOX_DIR=./var/outbox`,
`FILE_STORE=disk`, `FILE_STORE_DIR=./var/files`, `ANCHOR_STORE=disk`, `ANCHOR_STORE_DIR=./var/anchors`,
`BREACH_CHECK=off`, and random keys of 32 bytes in base64 for `CRM_DATA_KEYS` (as `k1:<key>`), `CRM_HMAC_KEY` and
`CRM_DB_ASSERT_KEY`). Then:

```sh
npm start                            # runs under Node's permission model: reads the app, writes ./var only
```

Open `http://localhost:8080/sign-up` and make a business. Emails, including the 6-digit code, are written to the
outbox folder as JSON files instead of being sent. `MAIL_WEBHOOK_SECRET` is only needed with a real mail provider (at
least 24 characters).

## Deploy step: migrations

```sh
ADMIN_DATABASE_URL=... MIGRATION_DATABASE_URL=... CRM_DB_ASSERT_KEY=... npm run migrate -- --set-assert-key
```

The admin role (a superuser, or a managed host's admin role with CREATEROLE) applies each new migration in one
transaction; the checks at the end of each file must pass or nothing changes. `crm_migrator` then loads the statement
key (the previous key stays valid until the next change). `npm run cut-migrations -- --check` confirms the committed
`0001_phase1.sql` is still exactly the cut of `docs/schema.sql`.

The server refuses to start if its logins are unsafe (superuser, `BYPASSRLS`, able to act as the owner roles), if the
statement key does not match the database's, if tables are missing, or if a protection has been switched off.

## Checking the security log

```sh
npm run verify-log       # same environment as the server
```

Checks every business's security-log chain against its latest anchor in the write-once store. It prints one line per
business (id, status, the first bad row if any; never log content) and exits 1 if any chain is not intact. The
server's anchor job ships the heads that moved every minute and then runs the database's tripwire check.

## Tests

```sh
npm test                 # unit, API and database-attack tests against a throwaway PostgreSQL (about 2 minutes)
npm run test:e2e         # Playwright, phone (390 x 844) and desktop (1440 x 900) (about 3 minutes)
npm run test:all         # both
npm run test:coverage    # npm test with Node's line, branch and function coverage printed at the end
sh tools/test-node24.sh unit api rls e2e   # the same suites on Node 24
node tools/run-tests.mjs test/api/matrix.test.js   # one file
```

The runner starts one PostgreSQL cluster for the run (as the `postgres` OS user when run as root), gives each test
file its own database, and deletes everything afterwards. `CRM_TEST_CONCURRENCY` sets how many files run at once
(default 2, and 1 for e2e). `PG_BIN` points at the PostgreSQL programs if they are not on the usual path. End-to-end
screenshots go to `CRM_SCREENSHOT_DIR` (default: the temp folder). The e2e suite needs the `playwright` package and
its Chromium, installed globally rather than as a dependency. `tools/test-node24.sh` downloads Node 24 once into
`NODE24_DIR` (outside the repository) and checks it against its published SHA-256.

Every test is named after the list in [PHASE-1-BRIEF.md §9](docs/PHASE-1-BRIEF.md), so a test name finds its line
there:

| Folder | What it covers |
|---|---|
| `test/unit/` | crypto, signed statements, money and dates, the PNG reader, accent colours, passwords, mail, wording |
| `test/api/` | every route against the real server and database: sign-up, sign-in, sessions, step-up, branding, uploads, live changes, settings, isolation, CSRF, headers, limits, the security log, the jobs, migrations and boot |
| `test/rls/` | the database attacks from `docs/rls-proof.js`, run as the app's own logins |
| `test/e2e/` | whole journeys in Chromium, and `e2e.layout_checks` on every screen at both sizes |

Two API tests walk everything rather than one feature. `api.matrix_every_route_every_level`
(`test/api/matrix.test.js`) calls every route in `server/http/routes.js` as signed out, waiting for the email code,
owner, and the owner of another business, and checks each answer and that the other business's data is untouched;
a route added without a row there fails it. `secrets.leak_crawl` starts the server with marked keys, crawls every
route, page, static file and refusal at each level, and searches every body, header, email and log line for the keys
(in every encoding), passwords, tokens and hashes.

`e2e.layout_checks` (`test/e2e/layout.test.js`, checks in `test/helpers/browser.js`) opens each phase-1 screen and
state at both sizes, in light and dark, and checks: no sideways scroll, tap targets at least 44 px, text in boxes at
least 16 px, the business colour at 4.5:1 or better wherever text sits on it, a visible focus ring, every control
reachable by keyboard, and no console message or CSP report. A new screen is added there.

The CI workflow for Node 22 and 24 is [ci/conroy-crm.yml](ci/conroy-crm.yml); copy it into `.github/workflows/` to
turn it on. It also runs `npm run cut-migrations -- --check`.

The logo pictures the tests use are in `test/fixtures/`, made once by `node tools/make-logo-fixtures.mjs` (drawn from
a fixed seed; `logo.jpg` uses the preinstalled Playwright's JPEG encoder). They are kept so every run uses the same
bytes; run the tool again only to change them.

## The phase-1 gate

Phase 1 is done when every test in brief §9 passes on Node 22 and on Node 24 with nothing skipped, line coverage of
`server/auth`, `server/db`, `server/audit` and `server/services` is at least 90% (`npm run test:coverage`), the
build is deployed to staging, and the owner has seen it working. The last two need a staging host and the owner, so
they happen outside this repository.

Known gaps between the documents, kept as the schema says until it is changed: `docs/schema.sql` gives the hourly
clean-up job no way to read expired emailed codes, step-up grants, reset links or email-change links, so those rows
stay until a new code or link replaces them (each is refused once used or expired). See `server/jobs/cleanup.js`.

## Layout

```
server/      config, crypto, db (pool, signed statements, transactions, migrations, boot checks), http pipeline,
             ports (clock, ids, mailer, store, anchors, breach check), services (sign-up, branding, the strict PNG
             reader and writer, business settings, my account, the guide and its search), events (LISTEN
             crm_events and the per-business live streams, /api/events)
shared/      code used by the server and the browser (validation, money, dates, countries, accent colours, and
             plain-words.js: every word on the screens)
help/        guide.md, the written guide behind the Help page (its format is described at the top of the file)
public/      the HTML shell, the 404 page, styles and the browser modules (served under /v/<build>/)
test/        unit, api, rls (database attacks) and e2e suites, helpers and fakes
tools/       test runner, migration runner and cutter, throwaway database, Node 24 script, logo test pictures
ci/          the GitHub Actions workflow, ready to copy
```
