# Putting the shop online

Work from top to bottom. The shop can go online early: while `previewNotice` is set, every page says it is a
preview, search engines are asked to stay away, and real payments are off.

Never put a password or key in the code, an email or a chat. They belong only in Vercel's settings.

## 1. Choose where customers' data is kept

Names, addresses and orders are stored in the database. Choose before creating accounts, because moving later
is harder. The server should run near the database.

| | Database | Server (`regions` in `vercel.json`) |
|---|---|---|
| United States | Neon, AWS US East (N. Virginia) | `iad1`, already set |
| Canada | Supabase, Canada (Central) | `yul1`, Montréal |

Neon has no Canadian location. Canadian privacy law lets a shop store data abroad, but customers must be told,
and Québec asks for a privacy assessment first. Ask whoever reviews the privacy policy.

## 2. Create the accounts

1. **GitHub:** merge the pull requests in order. Under **Settings > Rules**, require the two jobs in
   `checks.yml` to pass before anything is merged into `main`.
2. **Database:** create a project with PostgreSQL 17. Copy the pooled address and the direct address.
3. **Vercel:** the free plan does not allow shops that take payments, so choose Pro. Import the GitHub
   repository, but add the settings below before the first release.

## 3. Add the settings in Vercel

Add them under **Environment Variables**, for **Production** only, and choose **Secret** for those marked so.
A change takes effect at the next release.

| Name | Value | Secret |
|---|---|---|
| `DATABASE_URL` | The pooled address | Yes |
| `DATABASE_URL_UNPOOLED` | The direct address, used only to update the database's structure | Yes |
| `AUTH_SECRET` | A new random value, never the one from your computer | Yes |
| `CRON_SECRET` | Another new random value | Yes |
| `SITE_URL` | The site's full address, starting with `https://` | |
| `RESEND_API_KEY`, `EMAIL_FROM` | From step 5 | Key only |
| `SHOP_ALERT_EMAIL` | Where you want to hear about new orders | |
| `SENTRY_DSN` | From step 6 | |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | From step 9 | Yes |

Each random value comes from running this command once:

    node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

Leave out `EMAIL_OUTBOX_DIR` and `STRIPE_TEST_SERVER`. Changing `AUTH_SECRET` later signs everyone out and
makes administrators set up their authenticator app again.

Release it. Every change to `main` is then built, the database is updated, and the new version goes online.
Other branches never do, because a copy of the site could reach real customers' data.

## 4. Connect the domain

Add it in Vercel under **Domains** and follow the instructions for its DNS records. Vercel sets up https. Then
change `SITE_URL` to the final address and release again, because links in emails use it. Browsers remember
for two years that the shop uses https, so the domain must keep supporting it.

## 5. Connect email

Add the domain in Resend, create the DNS records it lists, and wait until it says the domain is verified.
Create a key that can only send. Use an `EMAIL_FROM` address whose inbox you read, because customers reply to it.
After the next release, create an account in the shop and check that the email arrives and is not marked as spam.

## 6. Connect error alerts

Create a Sentry project for Node.js and copy its DSN. Turn on an email alert for new issues. Reports contain the
kind of error and the page, not customers' details. The full error is in Vercel under **Logs** at the same time.

## 7. Create the administrator

Create an account in the live shop and confirm its email. Then open a new PowerShell window in the project folder.
The first line asks for the direct database address, so it is not kept in your command history:

    $env:DATABASE_URL = Read-Host "Direct database address"
    npm run user:role -- you@example.com ADMIN

Close that window straight away. Any other command in it would also use the live database.
Then open `/admin` on the live site and connect an authenticator app.

## 8. Add the real content

The live database starts empty: sample products cannot be added to it.

- **In the admin area:** categories, products, photographs, stock, delivery zones and rates, discount codes.
- **In the code:** everything marked `[PLACEHOLDER]`, in `src/content`. To list what is left:

      Select-String -Path src\content\*.ts -Pattern PLACEHOLDER

- **With a professional:** privacy policy, terms, returns, ingredient lists and product claims. Cosmetics sold in
  Canada have their own labelling and notification rules from Health Canada.
- **Privacy policy:** name the companies that handle customers' data: Vercel, the database host, Stripe and Resend.

## 9. Turn on payments

First finish a test payment and a refund on your own computer, as the README describes. Then, in Stripe:

1. Complete the business details and add your tax registrations. Ask an accountant where you must collect tax.
2. Add a webhook for `https://your-domain/api/webhooks/stripe` with these events: `checkout.session.completed`,
   `checkout.session.expired`, `refund.created`, `refund.updated`, `refund.failed`.
3. Copy the live secret key and the webhook's signing secret to Vercel.

## 10. Open the shop

1. Set `previewNotice` to `null` in `src/content/site.ts` and merge it. This opens real payments and search engines.
2. Buy something small with your own card. Check the order in the admin area, both emails, the stock and the
   tax, then refund it in full.
3. Try the shop on an iPhone and in Firefox, and measure its speed with the real photographs.
4. Check in Vercel under **Cron Jobs** that the daily clean-up has run.
5. Make the first backup, as [backups.md](backups.md) describes.

## If a release goes wrong

In Vercel, open **Deployments** and choose **Instant Rollback**. This brings back the older site, but not the older
database, so database changes must always work with the version before them. If data is damaged, see
[backups.md](backups.md).

To stop real payments quickly, remove `STRIPE_SECRET_KEY` in Vercel and release again. Payments already started can
still finish in Stripe, so put the key back soon: orders are only recorded while it is set.
