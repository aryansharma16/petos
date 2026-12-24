# PetOS project record

Read this first in every session. It says what exists, what was decided and what comes next.
Full architecture, data model and permission tables: [docs/PLAN.md](docs/PLAN.md). Original design: `docs/design/UI_petos.html`.

**Keep it current:** at the end of any session that changes the project, update Status, Next and Log, and add new decisions. Never write secrets here.

## Status (2026-12-24)

| # | Milestone | State |
|---|---|---|
| 0 | Setup, theme engine, responsive layout, tests | Done |
| 1 | Accounts: register, login, temporary passwords, super admin script | Built, all checks passed; waiting for the owner's review |
| 2 | Households: onboarding, invite links, members, switcher | **Next** |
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

None known. The Atlas connection works as of 2026-12-24. If `/api/health` stops answering `ok`, first check that the current IP address is in Atlas > Network Access.

## Next

1. The owner creates their account: `npm run admin:create -- their@email "Their Name"`.
2. Milestone 2, households:
   - `households`, `householdmembers` and `invitations` models, and a Mongoose plugin that refuses any household query without `householdId`.
   - Onboarding after registration: individual or family, household and OWNER membership in one transaction, safe to retry.
   - Invite links: single use, 7 days, only a hash stored, role and pets chosen by the inviter. `/invite` must be added to `PUBLIC` in `src/proxy.ts`.
   - Members page, changing roles, removing, leaving, transferring ownership, household switcher.
   - Replace `PREVIEW_HOUSEHOLD` in `navigation.ts` with the real household from the URL.
   - `householdAction` beside `userAction` in `src/server/action.ts`.

Moved to milestone 3: the open / invite-only / closed registration switch (it needs the admin settings page). Until then registration is open to anyone.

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
- Login, registration and logout call Better Auth over HTTP, because its rate limits only apply there. `/api/auth` allows only those three endpoints; everything else goes through our own actions.
- Better Auth stores ObjectIds, so its `users` can be referenced from our collections. Its collections: `users`, `sessions`, `accounts`, `verifications`, `ratelimits`.
- Sessions last a fixed 30 days and are checked in the database on every request, so suspension works at once.
- Changing a password logs the person out everywhere, including the current device.
- Nobody can handle their own password request. A locked-out super admin runs `npm run admin:create` again.
- The theme is saved to the account and still kept on the device for a flash-free start. The account's choice wins when the app opens.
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
| `src/server/action.ts` | `publicAction` and `userAction`: every Server Action is made with one of these |
| `src/server/auth/` | Better Auth setup; `requireUser()` for pages |
| `src/server/access/permissions.ts` | Application roles and permissions |
| `src/server/audit.ts`, `src/server/rate-limit.ts` | Audit log; limits for our own actions |
| `src/modules/accounts/` | Registration, login, passwords, profile, saved theme |
| `src/proxy.ts` | Sends logged-out visitors to log in. Not a security check |
| `scripts/create-super-admin.ts` | Creates or resets the super admin |
| `src/app/api/health/route.ts` | Reports whether the database answers |

## Conventions

- Colors: semantic classes only (`bg-card`, `text-muted-foreground`), never hex. Status colors are fixed.
- Touch screens get targets of at least 44px (`pointer-coarse:`).
- Household-owned data is never queried without `householdId`.
- Before calling work done: `typecheck`, `lint`, `test`, `build`, `test:e2e`.
- Pages that show private data call `requireUser()` themselves; the layout check alone isn't enough.
- Inside Better Auth hooks, read users through its `internalAdapter`. Registration runs in a transaction that Mongoose queries can't see into.
- Integration and browser tests use a throwaway local MongoDB, never the one in `.env`. Run `typecheck` and `build` one after the other, not together.
- In browser tests, use `field()` and `fill()` from `tests/e2e/fixtures.ts`: Next.js keeps earlier pages hidden in the document.
- Commit or push only when the owner asks.

## Settings (`.env`, never committed)

| Name | Needed | Notes |
|---|---|---|
| `MONGODB_URI` | yes | Includes the username and password |
| `MONGODB_DB` | no | Defaults to `petos` |
| `BETTER_AUTH_SECRET` | yes | 32 or more random characters. Changing it logs everyone out |
| `BETTER_AUTH_URL` | in production | The site's full address |

`MONGODB_USERNAME` and `MONGODB_PASSWORD` are also in the owner's `.env`, but the app doesn't read them.

## Log

- **2026-12-24:** Plan approved. Milestone 0 built. Added settings check, MongoDB connection, `/api/health` and this record. Atlas connection blocked; see Open issues.
- **2026-12-24:** Atlas connected. The owner pushed milestone 0 to GitHub (`aryansharma16/petos`, branch `master`). Milestone 1 built: accounts, temporary passwords, super admin command, theme saved to accounts.
