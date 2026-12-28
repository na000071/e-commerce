# 1. One Next.js application with a service layer

**Status:** accepted, 2026-12-28

## Decision

The storefront, customer accounts and admin share one Next.js application. Pages and
Server Actions stay thin. Business rules (pricing, stock, orders) live in `src/server`.
API routes exist only for outside callers such as Stripe webhooks.

## Why

One codebase is simpler to run, secure and deploy for a small team. Keeping the rules in
services means they can be tested without a browser and extracted later if needed.

## Version constraints at the time of writing

- TypeScript stays on 6.0.x: `typescript-eslint` does not accept 7 yet.
- Prisma (Milestone 4) stays on 7.x: Better Auth does not list Prisma 8 support yet.
- Node 24: Vitest 5 and jsdom 31 do not support Node 25.
