# PetOS

Pet management for individuals and families. One Next.js app; see `docs/design/UI_petos.html` for the original design.

See [PROJECT.md](PROJECT.md) for status, decisions and next steps. Copy `.env.example` to `.env` and fill it in before starting.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start at http://localhost:3000 |
| `npm run build` | Production build |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm test` | Unit and integration tests, on a throwaway local database |
| `npm run admin:create -- you@example.com "Your Name"` | Create the super admin, or reset their password |
| `npm run test:e2e` | Browser tests on phone, tablet and desktop sizes (run `build` first) |

Browser tests use Edge on Windows. Elsewhere, run `npx playwright install chromium` once.

## Theming

- Components use semantic colors only (`bg-primary`, `bg-card`, `text-muted-foreground`), never fixed hex values.
- To add a preset, add one line with three colors to `src/theme/presets.ts`. Light and dark palettes are generated from it, and the unit tests check that text stays readable.
- Status colors (success, warning, info, beta, destructive) are fixed in `src/app/globals.css`.
