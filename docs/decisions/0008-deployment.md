# 8. Hosting, emails, alerts and automatic checks

**Status:** accepted, 2027-01-01. Where the database is kept is still to be chosen, see `docs/launch.md`.

- **Only `main` goes online.** Copies of other branches would need a database and keys of their own. Without them,
  a half-finished branch could change real orders.
- **The build runs first, then the database is updated.** A failed build therefore changes nothing. Until the new
  version is online, the older one runs on the updated database, so every migration must work with both.
- **Migrations use a direct address** (`DATABASE_URL_UNPOOLED`) because they need one steady connection. The shop uses
  the pooled one.
- **Emails go to Resend with plain `fetch`**, so no package is needed. Passing problems are tried three times with the
  same key, which stops a customer getting two copies.
- **Error alerts use Sentry's core package, not its Next.js one.** That one changes the build and adds code to
  every page. This one sends only what `report-error.ts` lists: never the error's message, cookies or addresses.
  Errors that happen only in a visitor's browser are therefore not reported.
- **The clean-up runs once a day.** Stripe itself says when an unpaid checkout ends, so stock does not wait for it.
- **Checks run on GitHub for every pull request**, in Chromium and on test values only. The actions they use are
  pinned to exact versions.
