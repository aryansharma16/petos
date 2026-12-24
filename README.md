# PetOS

Pet management for individuals and families. One Next.js app; see `docs/design/UI_petos.html` for the original design.

**Status:** milestone 0 (theme, responsive layout, test setup). The overview page shows sample data, and there is no login or database yet.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start at http://localhost:3000 |
| `npm run build` | Production build |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests on phone, tablet and desktop sizes (run `build` first) |

Browser tests use Edge on Windows. Elsewhere, run `npx playwright install chromium` once.

## Theming

- Components use semantic colors only (`bg-primary`, `bg-card`, `text-muted-foreground`), never fixed hex values.
- To add a preset, add one line with three colors to `src/theme/presets.ts`. Light and dark palettes are generated from it, and the unit tests check that text stays readable.
- Status colors (success, warning, info, beta, destructive) are fixed in `src/app/globals.css`.
