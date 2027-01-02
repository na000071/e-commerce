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
| `npm run stripe:listen` | Pass Stripe's test messages to your local shop (see Payments) |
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

On your computer, each email is saved as a text file in `.emails` instead of being sent. To finish creating an
account, open the newest file there and follow its link. The live site sends them through Resend. Without either,
sign-up and password reset show as not open.

## Admin area

1. Create an account in the shop and confirm its email.
2. Run `npm run user:role -- you@example.com ADMIN`. This signs the account out.
3. Open http://localhost:3000/admin, sign in, and follow the steps to connect an authenticator app such as
   Google Authenticator. Keep the backup codes somewhere safe.

If the phone and the codes are both lost, run the command with `CUSTOMER` and then with `ADMIN`, and set
the app up again. To hear about new orders, set `SHOP_ALERT_EMAIL` in `.env.local`.

## Payments

Checkout stays closed until Stripe is set up. Use Stripe's test mode, where no real money moves:

1. Create an account at https://dashboard.stripe.com and stay in the test environment (sandbox).
2. In **Settings > Tax**, enter the address you ship from and choose default tax codes for products and
   shipping. Under **Tax > Locations**, add a registration for each place where you collect tax. Without
   any, Stripe adds no tax.
3. Copy the secret key (`sk_test_...`) from **Developers > API keys** to `STRIPE_SECRET_KEY` in `.env.local`.
4. Run `npm run stripe:listen` and keep it open. Copy the `whsec_...` value it shows to
   `STRIPE_WEBHOOK_SECRET` in `.env.local`, then restart `npm run dev`.
5. Pay with card 4242 4242 4242 4242, any future date and any three digits.

On a live site, Stripe's webhook must send `checkout.session.completed`, `checkout.session.expired`,
`refund.created`, `refund.updated` and `refund.failed` to `/api/webhooks/stripe`.

The browser tests use a stand-in for Stripe, so they need no account. Real payments stay off while
`previewNotice` is set, even with a live key.

## Going online

- [docs/launch.md](docs/launch.md): every step from creating the accounts to opening the shop.
- [docs/backups.md](docs/backups.md): copying the database, checking the copy and restoring it.

GitHub runs all checks on each pull request (`.github/workflows/checks.yml`).

## Design system

Brand colours, type sizes and fonts are tokens in `src/app/globals.css`. See every component at
http://localhost:3000/design-system (hidden on the live site).

## Sample data

Products, prices, sizes and stock are samples from `prisma/sample-catalog.ts`. Delivery rates and
discount codes (`SAMPLE10`, and `SAMPLE5` for carts of $40 or more) are in `prisma/sample-offers.ts`. The notice
at the top of every page is `previewNotice` in `src/content/site.ts`. Set it to `null` at launch, which also
lets search engines list the site.

## Structure

    src/app/(store)   storefront pages
    src/app/admin     admin area
    src/app/images    product pictures
    src/components    ui (buttons, fields) and layout (header, footer), plus one folder per area
    src/server        server-only business logic
      catalog/catalog.ts         what the shop reads
      catalog/manage-catalog.ts  what administrators change
      catalog/product-images.ts  uploaded pictures
      cart/                      cart contents, totals and discount codes
      shipping/                  delivery options by region
      checkout/                  stock holds, Stripe payments, refunds and creating orders
      orders/                    what customers see, and what administrators do with orders
      reviews/, customers/       reviews, and the admin's customer pages
      reports/                   sales figures
      change.ts                  saving and recording administrators' changes
      clean-up.ts                regular housekeeping
      auth/                      sign-in, sessions and roles
      account/                   saved addresses
      email/                     every email the shop sends
    src/app/api       addresses for Stripe and the host's scheduler only
    scripts           commands for administrators
    prisma            database schema, migrations and sample data
    src/content       page copy and marked placeholders
    src/lib           shared helpers
    tests/e2e         browser tests
    docs              conventions and architecture decisions
