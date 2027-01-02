# 6. A separate admin area, with a second sign-in step

**Status:** accepted, 2027-01-01

- **The admin area is its own part of the site** at `/admin`, with its own layout. Nothing in the shop links
  to it except an administrator's own account page.
- **Access is checked three times:** by every page, by every action and by every service. The layout only
  draws the menu. Customers see the normal "not found" page, and guests are asked to sign in.
- **A password alone is not enough.** Administrators must use an authenticator app, and sign in again after
  12 hours. Ten backup codes work once each.
- **Only someone with access to the database can make an administrator**, with `npm run user:role`. No page
  can do it. The same command is the way back in after a lost phone and lost codes.
- **Every change is recorded** with who made it, in the same transaction, and listed under Activity.
- **Stripe holds the truth about refunds** and the database keeps a copy. A refund made on Stripe's own site
  therefore appears here too. Repeating a request cannot refund twice.
- **Cancelling an order refunds what is left first**, and can put its items back in stock. An order that was
  already sent is refunded, not cancelled.
- **Product pictures are redrawn on the server** as WebP. This removes hidden details such as location, and
  rejects files that only claim to be pictures. They are stored in PostgreSQL, so backups hold everything
  and no extra service is needed. Each has a permanent address, so browsers and the host can keep copies.
- **Only signed-in buyers can review**, once per product. Reviews appear after approval, with a first name
  and an initial.
- **Sales are what customers paid for items**, after discounts and before delivery and tax. Refunds are shown
  beside them and never taken off silently. Days follow Toronto time.
- **Products that were ordered are archived, not deleted**, so past orders keep their records.

## Still to do

- If pictures ever outgrow the database, move them to file storage. Only `product-images.ts` and
  `/images/[id]` would change.
- All administrators can do everything. Add narrower roles when the shop has staff who need less.
