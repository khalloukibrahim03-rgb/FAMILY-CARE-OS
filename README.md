# FAMILY CARE OS

**Closer Families. Better Care. Stronger Connections.**

A private digital family ecosystem that connects parents with their children and relatives, and coordinates everyday family responsibilities quietly in the background. Not a hospital app. Not a surveillance app. A digital family home.

## Current baseline

The engineering work for Phases 1–3 is merged into `main`. Phase 4 is focused on integration QA and evidence needed for an independent review; this is not yet a release candidate.

| Area | Current status |
|---|---|
| Architecture, Expo app, authentication and onboarding | Implemented; complete real-account journeys remain to be verified |
| Families, invitations, roles, permissions and family switching | Implemented; two-family and role-boundary E2E validation remains |
| Language selection | English, Arabic and French selectable; Arabic RTL layout; Arabic/French dictionaries remain partial with English fallback |
| Family Council, Parent Home, feed and coordination | Core flows implemented; real-account/media failure and permission tests remain |
| Medications and appointments | Core flows implemented; scheduled-dose idempotency and timezone regression tests included; full CRUD/E2E remains |
| In-app notifications and scheduled reminder queue | Implemented; push/email delivery remains disabled and operational execution needs verification |
| Account export and deletion workflows | Implemented; real-account end-to-end validation remains; export does not package binary media |
| Database security | Repository migrations through 0063; hosted project last verified through 0039; later migrations require staged rehearsal and owner approval |
| Feedback | Authenticated flow and anonymous-feedback Edge Function path exist in repository; anonymous function deployment is not confirmed |
| Memory Vault and family calendar | Implemented in repository; real-account, device and tenant-isolation validation remains |
| Admin dashboard | Core protected triage and aggregate metrics exist; real-admin operational review remains |
| Android delivery | Internal APK profile and production AAB profile configured; existing preview build is from an older commit and has not been evidenced as installed on a physical device |

The hosted Supabase project is still recorded through migration 0039 (migration 0023 is absent by design). Repository migrations 0040–0063 have not been confirmed applied to the hosted project. This is a development baseline, not a production launch or security certification.

## Quickstart

Requires Node.js 24 and npm.

```bash
npm ci
cp .env.example .env
# Verify EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.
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

## Environment

The client requires:

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key (legacy anon key is accepted) |

Never put a Supabase secret/service-role key or database password in the app, `.env.example`, or any client-exposed variable.

## Connected backend

The development baseline is connected to Supabase project `nazpagmkoayxpuiqdsov`. Hosted migration history was last verified through `0039`. The `delete-account` and `export-account` Edge Functions are deployed with JWT verification enabled. The anonymous feedback function exists in the repository; its hosted deployment is not confirmed.

For a fresh environment, read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) before applying migrations or deploying functions. Do not blindly replay migrations against the already-migrated hosted project.

## Quality gates

GitHub Actions runs TypeScript checks, unit tests, web-export smoke tests, release-configuration checks, and Edge Function typechecks. The isolated Supabase pgTAP workflow starts a fresh local Supabase environment and applies the repository migrations before running database tests. This is useful regression evidence, but it is **not** the same as rehearsing migrations 0040–0063 against a restored hosted 0039 baseline.

See [Phase 4 QA findings](docs/PHASE-4-QA-FINDINGS.md) and [Phase 4 plan](docs/PHASE-4-PLAN.md) for evidence and remaining gates.

## Product principles

1. Parents stay independent and respected—never monitored.
2. Family data is private per family; Postgres RLS is the enforcement layer.
3. A missed check-in is a prompt, never proof of an emergency.
4. Essential family communication is never paywalled.
5. Payments remain disabled until the product owner explicitly enables them.
6. Do not claim HIPAA compliance.
