# PetOS project record

Read this first in every session. It says what exists, what was decided and what comes next.
Full architecture, data model and permission tables: [docs/PLAN.md](docs/PLAN.md). Original design: `docs/design/UI_petos.html`.

**Keep it current:** at the end of any session that changes the project, update Status, Next and Log, and add new decisions. Never write secrets here.

## Status (2026-12-28)

| # | Milestone | State |
|---|---|---|
| 0 | Setup, theme engine, responsive layout, tests | Done |
| 1 | Accounts: register, login, temporary passwords, super admin script | Built, all checks passed; waiting for the owner's review |
| 2 | Households: onboarding, invite links, members, switcher | Built, all checks passed; waiting for the owner's review |
| 3 | Access control: roles, modules, flags, audit log, admin panel | Built, all checks passed; waiting for the owner's review. First deployment comes next |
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
2. The owner reviews milestones 2 and 3. For 3: open `/admin` (link at the bottom of the sidebar, or More on phones), set a module to Active and back, suspend and restore a test account, switch registration to invite-only and try registering.
3. The owner decides whether to commit and deploy (first deployment, Vercel). Before production: a security review, a check that no secrets reach the browser, and one practice backup and restore (PLAN.md section 12).
4. Milestone 4, pets: profiles, species registry, groups.
   - Set `pets` and `groups` to `defaultState: "ACTIVE"` in `src/server/access/modules.ts` once built, and give every pet action `module: "pets"`.
   - Choosing which pets a caregiver or viewer sees. Memberships and invitations have no pet selection yet; add `petScope` and `petIds` to both, treat missing as all pets, and add the choice to `AccessFields`.
   - Add the pets collections to `deleteHousehold()` in `src/modules/households/service.ts`.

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
- A household's owner is the member with the OWNER role; there is no `ownerId` on the household. A unique index makes two owners impossible.
- Removing someone or leaving deletes the membership; the audit log keeps the history. It also cancels invitations that person made.
- Joining needs both the link and an account with the invited email. The invitation page shows that email only partly, because emails aren't verified.
- An access end date is the last full day of access in the household's timezone.
- Members see each other's names. Only people who manage members see emails.
- Family admins can invite, change and remove everyone except the owner and themselves, including other family admins.
- The timezone comes from the browser when a household is created, and the currency starts as INR. Both can be changed in settings.
- The last opened household is kept in the `petos-household` cookie. It only decides where to start and never grants access.
- The overview still shows sample data, labelled as such, until milestone 8.
- The overview has no weight chart until milestone 6 provides real data.
- Modules (`src/server/access/modules.ts`) are the menu sections from My Pets to Knowledge Hub. The overview, members, household settings, accounts and the admin panel are not modules and can't be turned off.
- Unbuilt modules start as DEV_ONLY: super admins and developers see the placeholders, everyone else doesn't. Each milestone sets its module's default to ACTIVE.
- The database stores only what an admin changed: module states, flag settings, permission differences from the code defaults, and the registration mode. Missing means the code default.
- Platform settings are kept in memory for 10 seconds per server. Saving clears that server's copy at once; others catch up within 10 seconds. Sessions, roles and memberships are still read on every request.
- A module under maintenance redirects its pages to `/h/[id]/maintenance?module=…` and refuses its actions; super admins still use it normally.
- BETA modules and flags target people by email, households by id (copy it on the admin Households page) and application roles. They are stored as ids.
- Admins handle ordinary accounts only; only a super admin handles staff, changes roles, permissions and developer access. Nobody handles their own account, and the last active super admin can't be demoted or suspended.
- Default admin permissions: see and suspend users and households, read the audit log. Issuing temporary passwords, modules, flags, themes and settings must be granted under Roles & permissions. USER can't be given admin permissions.
- Owners always have every household permission. Handing over and deleting a household stay owner-only; the other household permissions can be changed per role for the whole platform.
- A suspended household stays in its members' switcher, marked suspended, but can't be opened or joined. Its invitations stop working.
- Owners can delete a household after typing its name. Members and invitations are deleted with it; the audit log keeps the name.
- The registration switch is checked when the account is created, only for sign-ups from the register page, so `npm run admin:create` works even when registration is closed. Invite-only means a pending, unexpired invitation for that email.
- Admins can publish themes (a name and three colors). People pick them on the Appearance page next to the built-in presets. Any theme that isn't built in is generated from its colors in the browser, so a removed theme keeps working for those who chose it.
- The sample data on the overview is behind the flag `overview.sampleData` (on by default).
- The audit log also records admin changes, with short details such as old and new state. Setting changes have a `targetKey` instead of a `targetId`.

## Where things are

| Path | What |
|---|---|
| `src/theme/` | Tokens, presets, palette generation, saved appearance |
| `src/components/ui/`, `src/components/layout/` | Basic components; sidebar, bottom bar, page header |
| `src/components/layout/navigation.ts` | Every menu item and the milestone that delivers it |
| `src/app/(app)/` | Pages inside the layout. `[section]` is the placeholder for unbuilt pages |
| `src/server/env.ts` | Checks settings; errors never show values |
| `src/server/db/connection.ts` | The only database connection; always use `connectDb()` |
| `src/server/action.ts` | `publicAction`, `userAction` and `householdAction`: every Server Action is made with one of these |
| `src/server/auth/` | Better Auth setup; `requireUser()` for pages |
| `src/server/access/permissions.ts` | Application and household roles, permissions and their defaults |
| `src/server/access/modules.ts` | Every module, its default state and what it needs; every feature flag; registration modes |
| `src/server/access/resolve.ts` | The one resolver: module access and flags, in the order of PLAN.md section 6 |
| `src/server/access/config.ts` | Loads the admin panel's settings, kept for 10 seconds; `forgetConfig()` after saving |
| `src/server/access/household.ts`, `require-household.ts` | Membership check; `requireHousehold(id, module)` for pages under `/h/[householdId]` |
| `src/server/access/require-admin.ts` | `requireAdmin(permission)` for every admin page |
| `src/modules/admin/` | Admin panel services, actions and components; settings models |
| `src/app/admin/` | Admin pages; `menu.tsx` lists them with their permissions |
| `src/server/db/household-owned.ts` | Plugin for everything a household owns; refuses queries without `householdId` |
| `src/server/audit.ts`, `src/server/rate-limit.ts` | Audit log; limits for our own actions |
| `src/modules/accounts/` | Registration, login, passwords, profile, saved theme |
| `src/modules/households/` | Households, members, invitations, switcher |
| `src/lib/dates.ts` | Plain dates and timezones |
| `src/proxy.ts` | Sends logged-out visitors to log in. Not a security check |
| `scripts/create-super-admin.ts` | Creates or resets the super admin |
| `src/app/api/health/route.ts` | Reports whether the database answers |

## Conventions

- Colors: semantic classes only (`bg-card`, `text-muted-foreground`), never hex. Status colors are fixed.
- Touch screens get targets of at least 44px (`pointer-coarse:`).
- Every household-owned schema uses the `householdOwned` plugin. A lookup across households must say `acrossHouseholds: true`. Add each new household-owned collection to `deleteHousehold()`.
- Every `householdAction` names its `module` (`null` only for the household itself), and every module page calls `requireHousehold(id, module)`. Menu items name their module in `navigation.ts`.
- Check household permissions with `hasPermission(context, …)`, never by role name, so the admin panel's changes apply. App permissions: `can(user, …)`.
- A new flag goes in `FLAGS` in `modules.ts` and is checked with `flagOnIn(context, …)`.
- Client modules (`"use client"`) can export only components to server code; shared class strings and server-safe parts live in files without it, such as `sidebar-parts.tsx`.
- Use `inTransaction()` when a change touches more than one document, and pass its session to `audit()`.
- Services must not import `next/navigation`, or scripts and the browser test server can't load them.
- Before calling work done: `typecheck`, `lint`, `test`, `build`, `test:e2e`.
- Pages that show private data call `requireUser()` or `requireHousehold()` themselves; the layout check alone isn't enough.
- Inside Better Auth hooks, read users through its `internalAdapter`. Registration runs in a transaction that Mongoose queries can't see into.
- Integration and browser tests use a throwaway local MongoDB, never the one in `.env`. Run `typecheck` and `build` one after the other, not together.
- In browser tests, use `field()` and `fill()` from `tests/e2e/fixtures.ts`: Next.js keeps earlier pages hidden in the document.
- An open dialog hides the page behind it from `getByRole`. Wait for the dialog to close before checking that something disappeared.
- If every Vitest file fails with "failed to find the current suite", the terminal is in `c:\...` with a small c. Run `cd` to the same folder with a capital `C:`.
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
- **2026-12-24:** Milestone 2 built: households, onboarding, invite links, members, settings, ownership transfer, switcher.
- **2026-12-28:** Milestone 3 built: module states, feature flags and permission overrides with one resolver; module checks in actions, pages and menus; maintenance page; admin panel (overview, users, password requests, households, modules, flags, roles and permissions, developer access, themes, audit log, settings); registration switch; suspending households; owners deleting households; published themes on the Appearance page. Fixed a race in the invitation browser test. Checks: typecheck, lint, 111 unit and integration tests, build, 59 browser tests (several full runs).
