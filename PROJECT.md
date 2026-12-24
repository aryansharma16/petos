# PetOS project record

Read this first in every session. It says what exists, what was decided and what comes next.
Full architecture, data model and permission tables: [docs/PLAN.md](docs/PLAN.md). Original design: `docs/design/UI_petos.html`.

**Keep it current:** at the end of any session that changes the project, update Status, Next and Log, and add new decisions. Never write secrets here.

## Status (2026-12-24)

| # | Milestone | State |
|---|---|---|
| 0 | Setup, theme engine, responsive layout, tests | Built, all checks passed; uncommitted |
| 1 | Accounts: register, login, temporary passwords, super admin script | **Next**; database connection code written |
| 2 | Households: onboarding, invite links, members, switcher | Not started |
| 3 | Access control: roles, modules, flags, audit log, admin panel | Not started; first deployment after this |
| 4 | Pets: profiles, species registry, groups | Not started |
| 5 | Gallery and documents (Cloudinary) | Not started |
| 6 | Healthcare and reminders | Not started |
| 7 | Food and nutrition | Not started |
| 8 | Real dashboard, expenses, activities, habitats | Not started |
| 9 | Vet directory, insurance and travel papers, QR identity | Not started |
| 10 | AI assistant and health analytics | Needs its own plan and cost review |

Stop for the owner's review after each milestone.

### Open issues

- **Atlas refuses the connection** (TLS alert 80 on all three hosts, before login). Most likely the current IP address isn't in Atlas > Network Access. Once it is added, `/api/health` should return `{"database":"ok"}`. The connection has not succeeded yet.

## Next

1. Get `/api/health` to return `ok`.
2. Milestone 1:
   - Better Auth on the shared Mongoose client. First confirm how it stores IDs, and its server-side way to set a password.
   - Register, login, logout, and `proxy.ts` redirects.
   - Forgot-password request -> admin queue -> one-time temporary password (24 hours) -> forced change.
   - `scripts/create-super-admin.ts`.
   - Save the theme to the account as well as the device.
   - ESLint rule: pages and components may not import models or repositories.
   - Integration tests with `mongodb-memory-server` as a replica set, never against Atlas.

## Decisions

**From the owner**
- Email and password sign-in only.
- No email service. Forgotten passwords go to the super admin, who issues a temporary one the user must change. Invites are links the owner shares; reminders are in-app only.
- Personal/family/portfolio use on free tiers.
- Preset themes plus each user's own primary, secondary and tertiary colors. Light and dark. Web and mobile.

**Approved with the plan**
- Only SUPER_ADMIN issues temporary passwords at first.
- Admins never see households' medical records or photos.
- Registration is open, with a switch for invite-only or closed.
- Better Auth handles accounts and sessions only; households and permissions are our own code.
- The household is in the URL (`/h/[householdId]/...`) and membership is checked on every request.

**Made while building**
- The theme is saved in `localStorage` and applied by a small `<head>` script, not written by the server. Reading a cookie in the root layout would stop pages from being static.
- `cacheComponents` stays on because the next major Next.js version requires it. Anything that reads the request must be inside `<Suspense>` or call `connection()`.
- The database name defaults to `petos`, because the Atlas URI doesn't name one.
- The overview has no weight chart until milestone 6 provides real data.

## Where things are

| Path | What |
|---|---|
| `src/theme/` | Tokens, presets, palette generation, saved appearance |
| `src/components/ui/`, `src/components/layout/` | Basic components; sidebar, bottom bar, page header |
| `src/components/layout/navigation.ts` | Every menu item and the milestone that delivers it |
| `src/app/(app)/` | Pages inside the layout. `[section]` is the placeholder for unbuilt pages |
| `src/server/env.ts` | Checks settings; errors never show values |
| `src/server/db/connection.ts` | The only database connection; always use `connectDb()` |
| `src/app/api/health/route.ts` | Reports whether the database answers |

## Conventions

- Colors: semantic classes only (`bg-card`, `text-muted-foreground`), never hex. Status colors are fixed.
- Touch screens get targets of at least 44px (`pointer-coarse:`).
- Household-owned data is never queried without `householdId`.
- Before calling work done: `typecheck`, `lint`, `test`, `build`, `test:e2e`.
- To test a running dev server: `E2E_URL=http://localhost:3000 npm run test:e2e`.
- Commit or push only when the owner asks.

## Settings (`.env`, never committed)

| Name | Needed | Notes |
|---|---|---|
| `MONGODB_URI` | yes | Includes the username and password |
| `MONGODB_DB` | no | Defaults to `petos` |

`MONGODB_USERNAME` and `MONGODB_PASSWORD` are also in the owner's `.env`, but the app doesn't read them.

## Log

- **2026-12-24:** Plan approved. Milestone 0 built. Added settings check, MongoDB connection, `/api/health` and this record. Atlas connection blocked; see Open issues.
