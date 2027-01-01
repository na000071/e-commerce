# 2. PostgreSQL with Prisma

**Status:** accepted, 2026-12-28

- **Whole schema first.** Carts, orders and payments are designed together so their links are right.
  Milestones 5 to 8 add code, and a new migration if something needs to change.
- **The database enforces the important rules.** CHECK constraints stop negative stock, overselling,
  wrong order totals and invalid coupons even if the code has a bug. Prisma cannot express these, so
  they are written by hand at the end of the first migration.
- **Orders copy what they need.** Names, prices and address are saved on the order. Sizes that were
  sold cannot be deleted, only retired.
- **Catalogue lists use SQL.** Sorting products by the lowest price of their sizes is not possible with
  Prisma's query builder.
- **Shop pages read the database on every visit.** Price and stock are always current. Caching can be
  added in Milestone 9 if measurements show a need.
- **Patched packages.** `overrides` in package.json lifts `mysql2` and `effect`, used inside Prisma's
  command-line tool, to versions without known vulnerabilities. Remove it when Prisma does so itself.
