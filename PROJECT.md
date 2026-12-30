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
| 4 | Pets: profiles, species registry, groups | Built, all checks passed; waiting for the owner's review |
| 5 | Gallery and documents (Cloudinary) | Not started |
| 6 | Healthcare and reminders | Built, all checks passed; waiting for the owner's review |
| 7 | Food and nutrition | Built, all checks passed; waiting for the owner's review |
| 8 | Real dashboard, expenses, activities, habitats | Built, all checks passed; waiting for the owner's review |
| 9 | Vet directory, insurance and travel papers, QR identity | Built, all checks passed; waiting for the owner's review |
| 10 | AI assistant and health analytics | Needs its own plan and cost review |

Stop for the owner's review after each milestone.

### Open issues

None known. The Atlas connection works as of 2026-12-24. If `/api/health` stops answering `ok`, first check that the current IP address is in Atlas > Network Access.

## Next

1. The owner creates their account: `npm run admin:create -- their@email "Their Name"`.
2. The owner reviews milestones 2 to 4 and 6 to 9. For 9: add a vet and tap its number on a phone; add an insurance policy ending within 30 days; set up Milo's found page, open the link in a private window and check only the chosen details show, then make a new link and check the old one stops. For 8: the overview, an expense, a walk, a tank with a reading. For 4: add a dog and a group of fish, edit, archive and restore one, then invite a caregiver limited to one pet and check from their account that they see only that pet. For 3: open `/admin` (link at the bottom of the sidebar, or More on phones), set a module to Active and back, suspend and restore a test account, switch registration to invite-only and try registering.
3. The owner decides whether to commit and deploy (first deployment, Vercel). Before production: a security review, a check that no secrets reach the browser, and one practice backup and restore (PLAN.md section 12).
4. Milestone 5, gallery and documents (Cloudinary). Needs a Cloudinary account first; confirm that free accounts allow authenticated files and PDF delivery (PLAN.md section 11).
   - Add a cover photo to pets and groups; `PetAvatar` then shows it instead of the species icon.
   - The daily job (`/api/cron/daily`) arrives here. Let it also purge pets and groups deleted more than 30 days ago.
   - New household-owned collections go in `deleteHousehold()`, and every query for a pet's files must go through `petFilter` so pet scope applies.
   - Building Documents and Gallery breaks the browser tests that use them as unbuilt or spare modules (see Conventions); move those first.
   - Then: scans for insurance and travel papers, and a photo on the found page if the owner ticks it.
5. Milestone 10 (AI assistant and health analytics) needs its own plan and cost review before any building.
6. Possible follow-ups, not started: papers ending soon and vet contacts on the Reminders page and overview; choosing a vet from the directory when recording a visit.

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
- The audit log also records admin changes, with short details such as old and new state. Setting changes have a `targetKey` instead of a `targetId`.
- Species live in `src/species/`, one file each: label, breed wording and extra questions. The Zod schema for `attributes` is generated from those questions; answers for another species are dropped when saving. Never rename a species key. Unknown keys show as Other.
- The species registry is plain data so services and scripts can load it; icons are in `src/species/icons.ts` for the interface only.
- Species: dog, cat, bird, fish, rabbit, small pet, reptile, other.
- Pets have no weight field: weight arrives with health metrics in milestone 6. No photos until milestone 5; cards show the species icon.
- A group is several animals with one profile and a count, such as a tank of fish. Groups use the `groups` module, which needs `pets`. My Pets lists pets and groups together; Pet Groups lists only groups.
- New household permissions: `pets.edit` (add, edit, archive, restore pets and groups; owner, family admin, member) and `pets.delete` (owner, family admin). Both can be changed per role in the admin panel.
- Archiving a pet asks for a reason (passed away, rehomed, other) and hides it from the everyday list until "Show archived". Deleting sets `deletedAt`: the pet disappears for everyone, nothing restores it yet, and the audit log keeps its name.
- Caregivers and viewers can be limited to chosen pets and groups (`petScope`, `petIds`, `groupIds` on memberships and invitations; missing means all). Other roles always see everything; changing someone to such a role clears the choice. The household context carries `petScope`, and every pet query uses `petFilter`/`groupFilter` in `src/modules/pets/scope.ts`.
- Someone limited to chosen pets can't add pets (they couldn't see them), and can only invite caregivers or viewers for pets they see.
- Only people who manage members see which pets someone is limited to.
- Creating a pet or group uses a `requestId` per form, like households, so sending it twice creates one.
- Birthdays and the date a pet was got can't be in the future in the household's timezone; a birthday can be marked as a guess, and ages then read "About …".
- Milestone 5 (Cloudinary) is built after milestones 6–9, because it needs an outside account and the others don't (owner's go-ahead on 2026-12-28 to "build the rest").
- Health entries (vaccinations, vet visits, medications and their dose log, health notes, weights) each belong to one pet and are read only for `visiblePetIds()`, so deleted pets and pets outside someone's scope stay hidden. Entries are deleted for real; the audit log records the kind, never medical details.
- Weights are stored in whole grams; money in minor units with the currency kept on each entry (`src/lib/money.ts`).
- New household permissions: `health.edit` (owner, family admin, member), `care.log` (also caregivers: dose given, reminder done, later meals and activities), `reminders.edit` (owner, family admin, member), `expenses.manage` (owner, family admin, member; also decides who sees vet costs). Someone without `expenses.manage` who edits a visit keeps its recorded cost.
- A vaccination's status comes from the latest dose of that vaccine for that pet (name matched ignoring case and spaces): overdue, due soon (30 days), current, or no booster set.
- Reminders are worked out when a page opens (`src/modules/reminders/agenda.ts`), from three sources: reminders people added, vaccination boosters due within 30 days or overdue, and today's medication doses. Recording the booster removes its reminder. No scheduled job is involved.
- Repeating reminders count from their first date, so monthly ones keep their day (31 Jan, 28 Feb, 31 Mar). Finishing a late one moves it to the first repeat after today. Finishing sends the due date that was seen, so two people finishing at once count once.
- Someone limited to chosen pets sees reminders for those pets, plus household-wide ones only when assigned to them, and can't add household-wide ones.
- A second "given" for the same medication within 2 minutes is refused as a double tap.
- Small add and edit forms use `RecordDialog` (`src/components/forms/`), configured with a list of fields; later modules reuse it.
- Foods are the household's inventory: amounts are stored in grams, millilitres or pieces, entered in kg, g, litres, ml or pieces. A feeding plan is for one pet or group, uses one food, and has a portion and meal times. Its portion must use the food's kind of unit.
- Logging a meal records it for today at a plan time and takes the portion from stock. A unique index on plan and meal time makes a second log fail, even from two phones at once; the message names who logged it. Undo gives the portion back.
- Stock warns ("Reorder soon") at the food's own warning level or a week before it runs out at the plans' rate. Calories a day come from the food's kcal (per 100 g, per 100 ml or per piece) when given.
- New household permission `nutrition.edit` (owner, family admin, member): foods and plans. Logging meals uses `care.log`. Only people who see every pet change the inventory; people limited to chosen pets see only the foods their plans use.
- A food used by a plan can't be deleted. Deleting a plan deletes its meal log and leaves the stock alone.
- The overview shows only real data, and each part only when its module is open to that person: counts (pets, meals today, due today, spent this month), pets, today's meals, what is due in the next 7 days, and a weight chart for each pet with two or more weights. The charts are behind the flag `overview.weightTrends` (on by default). The sample data and its flag are gone.
- Expenses are seen and changed only by people with `expenses.manage` who see every pet, because costs would otherwise reveal pets someone wasn't given. A month's total includes vet visit costs (changed on the Healthcare page). The change from last month is shown only when both months use the household's currency alone.
- Activities (walks, play, grooming and so on, with minutes and, for walks, distance) are logged with `care.log` for a pet or group the person sees. Only the person who logged one, or someone with `pets.edit`, changes or deletes it. The page shows the last 30 days and a 7-day summary per pet.
- Habitats (tank, terrarium, cage, hutch) belong to the household; their residents are pets and groups. Adding and changing them needs `pets.edit` and full pet scope. Readings (water values for aquariums and ponds, temperature and humidity for the rest) and maintenance are logged with `care.log`. People limited to some pets see only habitats where one of their pets lives. Deleting a habitat deletes its log.
- New modules `vets` (Vet Directory) and `papers` (Insurance & Travel), ACTIVE by default. The lost pet QR code is part of `pets`.
- The vet directory is the household's contacts: names, phones (tap to call), hours, address, a 24-hour emergency mark. Everyone with the module sees it, including caregivers, so they can call in a hurry; `health.edit` changes it. Websites must start with http(s).
- Insurance policies and travel papers belong to one pet and follow pet scope. `pets.edit` changes them. A paper is "Expiring soon" within 30 days of its end date and expired the day after. Premiums follow the vet cost rule: seen and changed only with `expenses.manage`. Files wait for Documents.
- Each pet can have a found page at `/found/<token>`, opened from a QR code on its tag, without logging in. It shows the pet's name and species, plus only what the owner writes or ticks: contact name and phone (required to turn it on), a message, a medical note, the breed, the microchip number. Nothing else from the household is read. It shows nothing when turned off, when the pet is archived or deleted, or when the household is suspended. "New link" replaces the token so printed codes stop working. Set up by people with `pets.edit`. The token (128 random bits) is stored as it is, because the owner needs to print the code again; it is not a login.
- The QR code is drawn in the browser with the `qrcode` package, from the browser's own address, like invitation links. Black on white whatever the theme, so scanners read it.
- The Knowledge Hub is the food safety lookup (`src/modules/knowledge/food-safety.ts`). It says only what its cited pages say, checked on 2026-12-28: the ASPCA's "People Foods to Avoid" and three rabbit.org diet pages. No verified source was found for dog fruit or bird diets, so those aren't covered. Add entries only after reading their source; a search with no entry says to ask the vet.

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
| `src/modules/pets/` | Pets and groups: models, schemas, service, actions, list, forms, profile; `scope.ts` filters every pet query |
| `src/species/` | Species registry (`registry.ts`, one file per species) and `icons.ts` |
| `src/lib/age.ts` | Ages from plain dates |
| `src/lib/dates.ts` | Plain dates and timezones, adding days, "in 3 days" |
| `src/lib/money.ts`, `src/lib/repeat.ts` | Money in minor units; repeating dates |
| `src/components/forms/` | `RecordDialog`: add and edit forms in a dialog, from a list of fields |
| `src/modules/health/` | Vaccinations, vet visits, medications and doses, health notes, weights; `logic.ts` holds the pure rules |
| `src/modules/nutrition/` | Food inventory, feeding plans, meal log; `logic.ts` holds units, stock and calories |
| `src/modules/knowledge/` | Food safety lookup and its sources |
| `src/modules/expenses/` | Expenses by month, with vet visit costs counted in |
| `src/modules/activities/` | Walks, play, grooming and other activities |
| `src/modules/habitats/` | Tanks, terrariums, cages: residents, readings, maintenance |
| `src/modules/vets/` | Vet directory |
| `src/modules/papers/` | Insurance policies and travel papers; `logic.ts` holds the expiry rule |
| `src/modules/identity/` | Found pages and their QR codes; `publicFoundPage()` is the only lookup by token |
| `src/app/found/[token]/` | The public found page; the only page under `/found/` that needs no login (see `src/proxy.ts`) |
| `src/modules/reminders/` | Reminders, and `agenda.ts`, which merges them with due vaccinations and medication doses |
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
- Services must not import `next/navigation` or `lucide-react`, or scripts and the browser test server can't load them.
- Every query for pets or groups goes through `petFilter` or `groupFilter` (household, not deleted, and the person's pet scope). Records about pets are read only for `visiblePetIds()`, and writes check `requirePet()`.
- An action that also touches a second module calls `requireModule(context, key)` from `src/server/action.ts`.
- A new household-owned collection is deleted in `deleteHousehold()`; `tests/integration/health.test.ts` fails if any collection with a `householdId` keeps documents.
- Browser tests that change shared settings use a module no other test opens, and put back the state they found. The admin module tests use Documents and run one after the other; the shell test's unbuilt example is Gallery. When milestone 5 builds those two, move these tests to a module that stays unbuilt, or give them a test-only module.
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
- **2026-12-28:** Milestone 4 built: species registry; pet profiles (create, edit, archive with reason, restore, delete) and groups with a count; My Pets with grid and list, species filters, search and archived pets; Pet Groups; pet permissions; caregivers and viewers limited to chosen pets and groups, chosen when inviting or managing them; pets and groups deleted with their household; the add-pet shortcuts appear only for people who can add pets. Pets and groups are now ACTIVE by default. Checks: typecheck, lint, 135 unit and integration tests, build, 68 browser tests; screens checked at 375, 768 and 1440 px in light and dark.
- **2026-12-28:** Milestone 6 built: Healthcare page (summary, vaccinations, medications with "Given", vet visits with costs, allergies and notes, weights with a chart), Vaccinations page, Reminders page (own reminders with repeats and assignees, vaccination boosters, today's doses), health card on pet profiles. Healthcare, Vaccinations and Reminders are ACTIVE by default. Module tests no longer depend on which modules are unbuilt. Checks: typecheck, lint, 156 unit and integration tests, build, 74 browser tests; screens checked at 375, 768 and 1440 px in light and dark.
- **2026-12-28:** Milestone 9 built: Vet Directory, Insurance & Travel (policies and travel papers with expiry warnings), lost pet QR code on pet profiles with a public found page showing only what the owner chose. Added the `qrcode` package. Checks: typecheck, lint, 186 unit and integration tests, build, 101 browser tests; screens checked at 375 and 1440 px in light and dark.
- **2026-12-28:** Milestone 8 built: overview with real data only (sample data removed), Expenses (months, categories, comparison with last month, vet visit costs), Daily Activities (log and 7-day summary), Habitats & Aquarium (residents, readings, maintenance). All three are ACTIVE by default and deleted with their household. Fixed a browser test race: the admin maintenance test left Knowledge Hub switched off. Checks: typecheck, lint, 181 unit and integration tests, build, 92 browser tests; screens checked at 375 and 1440 px in light and dark.
- **2026-12-28:** Milestone 7 built: Nutrition page (today's meals with "Fed" and undo, feeding plans with calories a day, food inventory with days left, restock), Knowledge Hub food safety lookup with sources. Nutrition and Knowledge Hub are ACTIVE by default. Checks: typecheck, lint, 166 unit and integration tests, build, browser tests; screens checked at 375 and 1440 px in light and dark.
