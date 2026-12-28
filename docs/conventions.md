# Coding conventions

- **Files:** `kebab-case.ts(x)`. Components are `PascalCase`, functions `camelCase`.
- **Components:** Server Components by default. Add `"use client"` only where interaction needs it.
- **Business rules:** in `src/server`, never in components. Server files import `server-only`.
- **Catalogue:** pages call `src/server/catalog/catalog.ts`, never the data source. Browsers get availability, not stock counts.
- **Filters:** live in the web address through `src/lib/catalog-query.ts`, so views can be shared and the Back button works.
- **Trust:** never accept prices, discounts, stock or roles from the browser. Validate all input on the server.
- **Money:** whole cents plus a currency code. Display it with `formatMoney`.
- **Copy:** page text lives in `src/content`, so French can be added later.
- **Unknown business facts:** write `[PLACEHOLDER]`. Never invent ingredients, claims, policies or reviews.
- **Colours:** only the tokens in `globals.css`. Terracotta is for accents and large headings; use dark terracotta for small text on ivory.
- **Dark areas:** set `--focus-ring` to a light colour so keyboard focus stays visible.
- **Links in menus:** add one only when its page exists.
- **Tests:** unit tests sit beside the code as `*.test.ts(x)`; browser tests go in `tests/e2e`.
- **Secrets:** only in `.env.local` or the host's settings. List names in `.env.example`.
- **Commits:** `type: summary`, for example `feat: add cart drawer`.
