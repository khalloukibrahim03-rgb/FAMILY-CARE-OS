# FAMILY CARE OS

**Closer Families. Better Care. Stronger Connections.**

FAMILY CARE OS is a private digital family home for coordinating everyday family life. It is not a hospital app, an emergency-response service, or a surveillance product.

## Launch scope

The initial release is intended to be a **free, invite-only beta**. Core family coordination is not paywalled. Payments, paid AI services, and external push/email delivery remain disabled until the product owner explicitly approves a later, funded phase.

| Area | Implementation status | Release gate |
|---|---|---|
| Authentication and onboarding | Present | Verify sign-up, email verification, sign-in/out and recovery on real devices |
| Families, invitations, roles and permissions | Present | Verify invite lifecycle and cross-family isolation with independent accounts |
| Parent Home and Family Council | Present | Verify check-in, sharing, help requests, posts and permissions |
| Family dashboard and tasks | Present | Verify assignment, claiming, completion and concurrent updates |
| Medications and appointments | Present | Verify CRUD, time zones, reminders and access boundaries |
| In-app notifications and reminder queue | Present | Verify scheduling, deduplication, quiet hours and recipient isolation |
| Memory Vault and family calendar | Present (PR #11 merged) | Verify private media lifecycle, calendar recurrence and time-zone boundaries |
| Feedback center | Present | Authenticated feedback path needs end-to-end abuse/rate-limit validation; anonymous server path depends on migration 0048 and Edge Function deployment |
| Account export and deletion | Present; Edge Functions deployed | Verify with disposable accounts and isolated test media |
| Admin dashboard | Present | Verify admin authorization and operational workflows |
| Payments and external delivery | Disabled by design | Remain disabled for the free beta |

Code presence is not proof that every user journey is production-ready. See [the closed-beta release checklist](docs/CLOSED-BETA-RELEASE-READINESS.md) and [the roadmap](docs/ROADMAP.md) for verified evidence and blockers.

## Current backend state

- Connected Supabase project: `nazpagmkoayxpuiqdsov`.
- Hosted migration history was last verified through `0039` (migration `0023` is intentionally absent).
- Repository migrations `0040`–`0048` passed a staged local rehearsal: all nine applied individually in order, with the cumulative pgTAP suite passing after each; final result was 30 files and 299 assertions.
- **Migrations `0040`–`0048` have not been applied to the hosted project.** Do not deploy the latest schema-dependent code until the owner has reviewed the dry run, verified a restorable backup and explicitly approved the production migration.
- Hosted Edge Functions include `export-account` and `delete-account`. The anonymous feedback Edge Function is not deployed.
- Do not put a Supabase secret/service-role key or database password in the app, client environment, or repository.

## Local development

Requires Node.js 24 and npm.

```bash
npm ci
cp .env.example .env
# Confirm the public Supabase URL and publishable/anon key.
npm run typecheck
npm test -- --ci
npm run export:web
npm start
```

For local database tests, Docker and the Supabase CLI are required:

```bash
npx supabase start
npx supabase test db
```

## Android beta build

EAS build profiles are provided in `eas.json`.

1. Sign in to your Expo account and link this repository to the intended Expo project (`npx eas-cli@latest init`). Confirm the Android application identifier before creating a build.
2. Configure the public Supabase environment values in the EAS build environment. Never add a service-role key.
3. Build an installable internal-test APK:

```bash
npx eas-cli@latest build --platform android --profile preview
```

4. Install the resulting APK on physical Android devices and complete the beta smoke-test checklist before inviting families.
5. A store-distribution Android App Bundle can be built later with:

```bash
npx eas-cli@latest build --platform android --profile production
```

An EAS build is not itself a store publication. Store accounts, listing materials, privacy disclosures, and review are separate steps. Check current EAS free-tier limits before starting cloud builds; this project assumes a zero-dollar budget and does not authorize paid usage.

## Environment

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key (legacy anon key is accepted) |

All `EXPO_PUBLIC_*` values are shipped to the client and must be treated as public. Never expose a secret/service-role key or database password.

## Product and privacy principles

1. Parents stay independent and respected—never monitored.
2. Family data is private per family; Postgres RLS is the enforcement layer.
3. A missed check-in is a prompt for family follow-up, never proof of an emergency.
4. Essential family communication remains free.
5. Payments and paid external services remain disabled until explicitly approved and funded.
6. No GPS, camera, or microphone surveillance. Microphone access is only for a user-initiated voice-memory recording.
7. Do not claim HIPAA compliance.
