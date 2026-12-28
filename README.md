# Moroccan Kanz

E-commerce site for Moroccan bath and body care. Built with Next.js, TypeScript and Tailwind CSS.

## Run it

Requires Node 24. From this folder:

    npm install
    npm run dev

Then open http://localhost:3000.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test` | Unit and component tests |
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests against the production build (build first; uses Edge locally) |
| `npm run check` | All of the above checks, in order |

## Design system

Brand colours, type sizes and fonts are tokens in `src/app/globals.css`. See every component at
http://localhost:3000/design-system (hidden on the live site).

## Sample data

Products, prices, sizes and stock are samples from `src/server/catalog/sample-data.ts`. The notice
at the top of every page is `previewNotice` in `src/content/site.ts`. Set it to `null` at launch.

## Structure

    src/app/(store)   storefront pages
    src/components    ui (buttons, fields) and layout (header, footer)
    src/server        server-only business logic; catalog/ is the only way pages read products
    src/content       page copy and marked placeholders
    src/lib           shared helpers
    tests/e2e         browser tests
    docs              conventions and architecture decisions

Added as milestones need them: `src/app/account`,
`src/app/admin`, `src/app/api`, `prisma`.
