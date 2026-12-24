> Approved on 2026-12-24. This is the original plan and is kept unchanged below this note.
> [PROJECT.md](../PROJECT.md) has the current status and every change made since; where they differ, PROJECT.md wins.

# PetOS: architecture and implementation plan

## Context

You want a multi-household pet management platform in one Next.js project, on free tiers, for web and mobile, with light/dark mode and changeable theme colors. Nothing is built yet. The only existing input is `UI_petos.html`: 8 desktop screens (Overview, My Pets, Pet Details, Healthcare, Nutrition, Gallery, Household, Admin). The foundation (login, households, permissions, module control) comes before any pet features.

**Your decisions**
- Email and password sign-in only.
- No email service. A forgotten password becomes a request to you; you issue a temporary password and the user must change it.
- Personal/family/portfolio use, so free tiers.
- You publish preset themes; users can also pick their own primary, secondary and tertiary colors.

**What follows from having no email service**
- Invitations are a **link that the owner copies and sends** (WhatsApp, SMS), not an automatic email.
- Email addresses are **not verified**, so an email alone never grants access to anything.
- Reminders show **inside the app only**. There is no email digest.
- Sending goes through one `notify()` function, so email can be added later without redesign.

**Please check these choices when you review**
1. Only SUPER_ADMIN can issue temporary passwords at first. You can grant it to ADMIN later.
2. Admins see household names, members and counts, but **not** pets' medical records or photos.
3. Registration is open to anyone, with a switch for invite-only or closed.
4. The project goes in a new `petos/` folder with its own git repository.

---

## 1. Architecture

One Next.js app, one Vercel deployment, organised by feature.

```
Browser
  -> proxy.ts               only redirects logged-out visitors; not a security boundary
  -> Page / Server Action / Route Handler
  -> guard()                session -> account status -> membership -> module -> permission
  -> modules/<x>/service    business rules
  -> modules/<x>/repository household-scoped queries only
  -> MongoDB Atlas          (files go browser -> Cloudinary directly)
```

- **Reads:** Server Components call services directly. **Writes:** Server Actions. **Route Handlers:** only where a URL is needed.
- **Household is in the URL** (`/h/[householdId]/...`), and membership is checked on every request. A cookie would let two open tabs save to the wrong household.
- **Versions on npm today:** Next.js 16.5, Better Auth 1.7, Mongoose 9.13, Zod 4.6, Recharts 3.11. Node 24 is installed.
- **Better Auth, not Auth.js:** the Better Auth team now maintains Auth.js and recommends Better Auth for new projects.
- **Better Auth handles only accounts and sessions.** Households use our own code, not its organization plugin, because we need per-pet access, expiring access and link invites. We also skip its admin plugin, whose endpoints would bypass our permission checks and audit log.

## 2. Folder structure

```
petos/
  docs/design/UI_petos.html      design reference
  scripts/                       create-super-admin.ts, seed.ts
  src/
    proxy.ts
    app/
      (auth)/                    login, register, forgot-password, change-password, invite/[token]
      onboarding/
      h/[householdId]/           overview, pets, groups, health, nutrition, gallery, activities,
                                 reminders, expenses, documents, habitats, knowledge, members, settings
      account/                   profile, password, appearance
      admin/                     users, households, password-requests, modules, flags, roles,
                                 developers, themes, audit, settings
      api/                       auth/[...all], uploads/sign, documents/[id]/download, cron/daily
    modules/<feature>/           schema.ts (Zod), model.ts, repository.ts, service.ts, actions.ts, components/
    server/
      auth/                      Better Auth config, session
      access/                    guard.ts, permissions.ts, modules.ts, flags.ts
      db/                        connection.ts, tenant-plugin.ts
      audit.ts  cloudinary.ts  notify.ts  env.ts
    theme/                       presets.ts, generate.ts, theme-style.tsx
    species/                     registry.ts, dog.ts, cat.ts, fish.ts, ...
    components/ui/               shadcn/ui
    components/layout/           sidebar, bottom-nav, header, household-switcher
  tests/                         unit, integration, e2e
```

ESLint rule: `app/` and components may not import models or repositories, so nobody can skip `guard()` by accident.

## 3. Data model

Every household-owned document has `householdId`, `createdBy`, `createdAt` and `updatedAt`. Pets, records and files also have `deletedAt`.

**Identity and access**

| Collection | Key fields | Indexes |
|---|---|---|
| users (+ Better Auth's accounts, sessions, verifications) | name, email, `appRole`, `status`, `mustChangePassword`, `tempPasswordExpiresAt` | unique email |
| userpreferences* | userId, mode, themeId, custom seed colors | unique userId |
| passwordresetrequests* | email, userId?, status, handledBy | status + createdAt |
| households | name, type INDIVIDUAL/FAMILY, ownerId, timezone, currency, status | ownerId |
| householdmembers | householdId, userId, role, petScope ALL or petIds[], expiresAt?, status | unique householdId + userId; userId |
| invitations | householdId, email, role, petScope, tokenHash, expiresAt, status | unique tokenHash |

**Pets and care**

| Collection | Key fields | Indexes (all start with householdId) |
|---|---|---|
| pets | name, species, breed, sex, birthDate + exact/approximate, `attributes`, identification, acquisition, status, coverPhotoId | status, species |
| petgroups | name, species, count, habitatId, `attributes` | habitatId |
| petphotos, albums* | petIds[], publicId, resourceType, tags, takenAt, uploadStatus | petIds + takenAt |
| petdocuments | petId, category, publicId, expiresOn, uploadStatus | petId + category |
| healthrecords | petId, type DIAGNOSIS/ALLERGY/DISEASE/SURGERY/NOTE, details | petId + type + date |
| vaccinations | petId, vaccine, givenOn, nextDueOn, documentId | nextDueOn |
| vetvisits, vets* | petId, vetId, reason, outcome, cost | petId + date |
| medications, medicationlogs* | petId, dose, schedule; given at/by | petId + active |
| healthmetrics | petId, type, value, unit, measuredAt | petId + type + measuredAt |
| fooditems | householdId (null = shared catalogue), nutrition, stock | name |
| feedingplans | petId or groupId, foodItemId, amount, times[] | petId |
| feedinglogs | planId, scheduledFor, amount, loggedBy | **unique planId + scheduledFor** |
| reminders | sourceType, sourceId, dueAt, repeat rule, assigneeId, status | status + dueAt |
| expenses | petIds[], category, amountMinor, currency, date | date |
| habitats, activities* | readings and maintenance; walks and grooming | date |

**Platform:** appmodules, featureflags, rolepermissions, auditlogs, themes*, appsettings*, foodsafety*.

\* Added to your list because a requirement needs it.

**Modelling rules**
- **Species-specific data:** `species/registry.ts` holds a Zod schema and form fields per species, validating the flexible `attributes` field. A new species is one new file with no database migration.
- **Dates:** birthdays and due dates are plain `YYYY-MM-DD`. Times are UTC and shown in the household's timezone.
- **Money** is stored in whole minor units (paise/cents), never decimals.
- The unique feeding index stops two people logging the same meal twice.
- Each item is its own document; only small bounded lists are embedded.

## 4. Account flows

- **Register:** name, email, password, individual or family -> account -> onboarding creates the household and OWNER membership in one transaction. Onboarding is safe to retry, so a failure never strands an account.
- **Invite:** owner picks role, pets and optional end date -> link shown once -> recipient registers or logs in with the invited email -> joins. Links are single-use, last 7 days, can be revoked, and only a hash is stored. "Resend" creates a new link.
- **Forgot password:**
  1. User enters their email. The reply is always the same, so it never reveals who has an account.
  2. The request appears in `/admin/password-requests` with a count badge.
  3. You confirm through a channel you trust that it is really them, then click **Issue temporary password**.
  4. A random password is shown **once** and lasts 24 hours. All the user's sessions end and the action is audited.
  5. The user logs in and can reach only the change-password page until they set a new one. The server enforces this.
- **Your own account** is created by `create-super-admin.ts`, which can also reset your password. Being the first to register never makes someone an admin.
- **Suspension** ends sessions immediately. Session cookie caching stays off so this takes effect on the next request.

## 5. Permissions

Two separate systems; one never implies the other.

**Application roles**

| | SUPER_ADMIN | ADMIN | DEVELOPER | USER |
|---|---|---|---|---|
| Use the app | yes | yes | yes | yes |
| View/suspend users, manage households | yes | yes, not other admins | – | – |
| Modules, flags, themes, settings | yes | if granted | – | – |
| Issue temporary passwords | yes | if granted | – | – |
| DEV_ONLY features | yes | – | yes | – |
| Change roles and permissions | yes | – | – | – |

**Household roles**

| | OWNER | FAMILY_ADMIN | MEMBER | CAREGIVER | VIEWER |
|---|---|---|---|---|---|
| View pets | yes | yes | yes | assigned | assigned |
| Log feeding, activity, medication; add photos | yes | yes | yes | assigned | – |
| Edit pets and health records | yes | yes | yes | – | – |
| Expenses | yes | yes | yes | – | – |
| Delete pets, invite and manage members | yes | yes, not owner | – | – | – |
| Transfer or delete household | yes | – | – | – | – |

- The permission list lives in code. `rolepermissions` stores only changes you make in the admin panel.
- SUPER_ADMIN is fixed in code, only a SUPER_ADMIN can grant or remove it, and the last one cannot be removed.
- The mockup's "Co-Caregiver" becomes MEMBER; "Pet Sitter" becomes CAREGIVER with selected pets and an end date.

Every action uses one wrapper, so checks cannot be forgotten:

```ts
export const createPet = householdAction({
  module: "pets", permission: "pet.create", schema: createPetSchema,
  handler: (ctx, input) => petService.create(ctx, input),
});
```

## 6. Modules and feature flags

| State | Who can use it |
|---|---|
| ACTIVE | everyone the module's audience allows |
| BETA | only targeted roles, households or users, plus DEVELOPER and SUPER_ADMIN |
| DEV_ONLY | DEVELOPER and SUPER_ADMIN |
| MAINTENANCE | SUPER_ADMIN; others see a maintenance page and saves are refused |
| INACTIVE | nobody; pages return 404 |

- **Order of checks:** module state -> explicit block -> user -> household -> role -> default. A flag can never open a module that is off.
- The same resolver drives navigation, pages, actions and APIs.
- Modules declare dependencies (Vaccinations needs Healthcare). Login, households, account and admin cannot be turned off.
- Settings are cached and refreshed when an admin saves. Sessions, roles and memberships are never cached between requests.

## 7. Server Actions and routes

| Area | Server Actions |
|---|---|
| Account | requestPasswordReset, changePassword, updateProfile, saveAppearance |
| Household | create, update, transferOwnership, createInvite, revokeInvite, acceptInvite, updateMember, removeMember, leave |
| Pets | create, update, archive, delete; the same for groups |
| Media | finalizeUpload, updateMedia, deleteMedia, album actions |
| Care | create/update/delete per record type; logFeeding, logMedication, completeReminder |
| Admin | setUserStatus, setAppRole, issueTemporaryPassword, setModuleState, saveFlag, savePermissions, saveTheme, saveSettings |

| Route | Purpose |
|---|---|
| `/api/auth/[...all]` | Better Auth |
| `POST /api/uploads/sign` | permission check, then upload signature |
| `GET /api/documents/[id]/download` | permission check, then short-lived link |
| `GET /api/cron/daily` | cleanup, protected by `CRON_SECRET` |

`appRole`, `status` and `mustChangePassword` are marked non-writable in Better Auth, so its own update endpoint cannot be used to become an admin.

## 8. Cloudinary uploads

1. Browser shrinks the photo, which also removes GPS location, then asks for a signature.
2. Server checks permission and limits, chooses the file ID, saves a `PENDING` record and signs.
3. Browser uploads directly to Cloudinary.
4. `finalizeUpload` asks Cloudinary for the real size and type. Valid becomes `READY`; invalid is deleted.
5. The daily job removes uploads never finished.

- Files are stored as **authenticated**, not public. Photos use signed URLs in a few fixed sizes; documents use expiring links.
- Free limits: 10 MB per image, 100 MB per video, 10 MB per document. The app checks these before uploading.
- Cloudinary's sized images are used directly, which avoids Vercel's image quota.

## 9. Interface: theme, mobile and admin

**Theme**
- The mockup hardcodes `bg-light-primary` and similar. We replace these with semantic tokens (`bg-primary`, `bg-card`, `text-muted-foreground`) backed by CSS variables, so no component knows which theme is active.
- **PetOS Green** is the default, using your exact values: primary `#0F5238`, secondary `#4C6357`, tertiary `#713638`.
- Appearance page: Light / Dark / System, preset gallery, three color pickers with live preview, and reset.
- Custom themes store only three colors. `@material/material-color-utilities` generates both full light and dark palettes, so text stays readable whatever color is picked.
- Success, warning and error colors stay fixed so their meaning never changes.
- The server writes the theme into the first HTML, so there is no flash of the wrong theme.

**Gaps in the mockup to fix**
- It has dark colors defined, but no dark styles and no mobile layouts.
- Success, warning and info have only light values; dark ones are needed.
- Its card color would be darker than the page in dark mode, so cards get their own token.
- Material icons become Lucide; fonts are self-hosted; sample photos hosted on Google are replaced.

**Mobile**

| Element | Phone | Tablet | Desktop |
|---|---|---|---|
| Navigation | bottom bar: Home, Pets, Add, Health, More | icon rail | full sidebar |
| Tables | stacked cards | table | table |
| Dialogs | bottom sheet | dialog | dialog |
| Pet detail tabs | swipeable row | row | row |

Touch targets are at least 44px, and the app can be installed to the home screen.

**Admin pages:** Overview, Users, Password Requests, Households, Modules, Feature Flags, Roles & Permissions, Developer Access, Themes, Audit Logs, Settings.
- The Enabled switch and state dropdown do the same job, so the switch just sets INACTIVE and restores the previous state.
- "Publish Config" is dropped; changes save immediately after confirmation.
- The uptime card is replaced by pending password requests, because we would have no real uptime data.

## 10. Risks and solutions

| Problem | Solution |
|---|---|
| One household sees another's data | Mongoose plugin throws on any household query without `householdId`; linked IDs are checked for the same household; automated tests for every module |
| Serverless functions exhaust database connections (free limit 500) | One cached connection shared by Mongoose and Better Auth, small pool |
| Free Atlas: 0.5 GB, 100 operations/s, backups only in private preview | Files stay in Cloudinary; paginated lists; audit logs expire after 180 days; documented `mongodump` backup |
| Free Atlas pauses after 30 days without connections | The daily job connects to production |
| Vercel free cron runs once a day, at any point in the hour | Due reminders are worked out when the app is opened, so they don't depend on cron |
| Someone impersonates a user to get a temporary password | Identity-check prompt, 24-hour expiry, audit entry |
| Fake sign-ups with no email verification | Rate limits stored in MongoDB, registration switch, suspension |
| Scope is very large | Milestones below; unfinished modules stay INACTIVE |
| Wrong food-safety or medical advice | Each entry cites a source and says to contact a vet; AI ships last and off |

**Environments:** two Atlas projects (one free cluster each), separate Cloudinary folders and separate secrets for Preview and Production. `env.ts` stops the app if a setting is missing. Vercel's free plan is for non-commercial use as far as I know, though the plan page I checked doesn't say so; check the terms before ever charging money.

## 11. Milestones

I stop after each milestone for your review.

| # | Milestone | Done when |
|---|---|---|
| 0 | Setup: project, tokens, theme engine, responsive shell, test tools | Shell works on phone and desktop, light and dark, with a custom color |
| 1 | Accounts: register, login, temporary password flow, super admin script | Full forgot-password cycle works |
| 2 | Households: onboarding, invite links, members, switcher | Two users share a household; an outsider is refused |
| 3 | Access control: roles, modules, flags, audit log, admin panel | Turning a module off blocks its page **and** its action |
| 4 | Pets: profiles, species registry, groups | Dog and fish-school profiles both work |
| 5 | Gallery and documents | Private upload, view and delete work |
| 6 | Healthcare and reminders | An upcoming vaccination appears as a reminder |
| 7 | Food and nutrition | Double-logging a meal is prevented |
| 8 | Overview dashboard, expenses, activities, habitats | Dashboard uses only real data |
| 9 | Vet directory, insurance and travel papers, QR identity | A scanned QR shows only owner-approved details |
| 10 | AI assistant and health analytics | Separate plan and cost review first |

First production deployment is after milestone 3, then after each milestone.

**You will need to create:** a GitHub repository, two Atlas projects, a Cloudinary account and a Vercel account. Milestone 0 needs none of them, and milestones 1–4 can run on a local database. `gh` is not installed, so create the GitHub repository in the browser. I push only when you ask.

**First files to write (milestones 0–3):** `src/theme/{presets,generate}.ts`, `src/server/db/{connection,tenant-plugin}.ts`, `src/server/auth/index.ts`, `src/server/access/{guard,permissions,modules,flags}.ts`, `src/modules/{households,admin}/*`.

**To confirm early**
- Milestone 1: how Better Auth stores IDs in MongoDB, and its server-side method for setting a password.
- Milestone 5: that free Cloudinary allows authenticated files and PDF delivery. If not, documents are streamed through our own checked route, within Vercel's response size limit.

## 12. Verification

- **Every milestone:** type check, lint, build and tests pass, then I run the app and check it at 375, 768 and 1440 px in light and dark.
- **Unit (Vitest):** permission tables, module/flag order, species schemas, repeat rules, and contrast of at least 4.5:1 for text across many random custom colors.
- **Integration (`mongodb-memory-server` as a replica set):** for every action: logged out, wrong household, wrong role, unassigned pet, module off and expired membership are all refused.
- **End to end (Playwright, phone and desktop):** register -> household -> invite -> join; forgot password -> temporary password -> forced change; suspend -> locked out; module off -> direct URL and action both blocked.
- **Before production:** security review, check that no secrets reach the browser, and one practice backup and restore.
