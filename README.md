# Moroccan Kanz

E-commerce site for Moroccan bath and body care. Built with Next.js, TypeScript and Tailwind CSS.

## Run it

Requires Node 24 and Docker Desktop (running). First time, from this folder:

    npm install
    copy .env.example .env.local
    node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

Paste the last command's output between the quotes of `AUTH_SECRET` in `.env.local`. Then:

    npm run db:up
    npm run db:migrate
    npm run db:seed

After that, `npm run db:up` and `npm run dev` are enough.

Then open http://localhost:3000.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run db:up` / `npm run db:down` | Start or stop the local database (stopping keeps its data) |
| `npm run db:migrate` | Apply schema changes, or create a migration after editing `prisma/schema.prisma` |
| `npm run db:seed` | Add the sample catalogue (this computer only) |
| `npm run user:role -- you@example.com ADMIN` | Give an account administrator access (`CUSTOMER` removes it) |
| `npm run db:studio` | View and edit the local database in a browser |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test` | Unit and database tests (`test:unit` or `test:db` for one kind) |
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests against the production build (build first; uses Edge locally) |
| `npm run check` | All of the above checks, in order |

Tests use their own databases, `moroccan_kanz_test` and `moroccan_kanz_e2e`, which they create and erase.
Your development data in `moroccan_kanz` is never touched.

## Accounts and emails

No email is sent yet. Each one is saved as a text file in `.emails`, so to finish creating an account,
open the newest file there and follow its link. Without `EMAIL_OUTBOX_DIR`, sign-up and password reset
show as not open.

## Design system

Brand colours, type sizes and fonts are tokens in `src/app/globals.css`. See every component at
http://localhost:3000/design-system (hidden on the live site).

## Sample data

Products, prices, sizes and stock are samples from `prisma/sample-catalog.ts`. Delivery rates and
discount codes (`SAMPLE10`, and `SAMPLE5` for carts of $40 or more) are in `prisma/sample-offers.ts`. The notice
at the top of every page is `previewNotice` in `src/content/site.ts`. Set it to `null` at launch.

## Structure

    src/app/(store)   storefront pages
    src/components    ui (buttons, fields) and layout (header, footer)
    src/server        server-only business logic
      catalog/catalog.ts         what the shop reads
      catalog/manage-catalog.ts  what administrators change
      cart/                      cart contents, totals and discount codes
      shipping/                  delivery options by region
      auth/                      sign-in, sessions and roles
      account/                   saved addresses
      email/                     every email the shop sends
    scripts           commands for administrators
    prisma            database schema, migrations and sample data
    src/content       page copy and marked placeholders
    src/lib           shared helpers
    tests/e2e         browser tests
    docs              conventions and architecture decisions

Added as milestones need them: `src/app/admin`, `src/app/api`.
