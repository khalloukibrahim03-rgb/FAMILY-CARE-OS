# FAMILY CARE OS

**Closer Families. Better Care. Stronger Connections.**

A private digital family ecosystem that connects parents with their children and relatives, and coordinates everyday family responsibilities quietly in the background. Not a hospital app. Not a surveillance app. A digital family home.

## Current baseline

The work completed through the account-lifecycle/security-hardening milestone is now merged into `main`.

| Area | Current status |
|---|---|
| Architecture, Expo app, authentication and onboarding | Implemented |
| Families, invitations, roles, permissions and family switching | Implemented; multi-family real-account validation remains |
| Language selection | English, Arabic and French selectable; Arabic RTL layout; Arabic/French dictionaries remain partial with English fallback |
| Family Council, Parent Home, feed and coordination | Implemented |
| Medications and appointments | Implemented |
| In-app notifications and scheduled reminder queue | Implemented; push/email delivery remains disabled |
| Account export and deletion workflows | Implemented; real-account end-to-end validation remains |
| Database security | Hosted project has migrations 0001–0039; migrations 0040–0063 are in the repository; review them before any hosted rollout. Database tests include a separate isolation test numbered 0064 |
| Feedback screen | Present; end-to-end abuse/rate-limit review remains |
| Memory Vault and family calendar UI | Merged into main; real-account and device validation remains |
| Admin panel and store release preparation | Not yet complete |

The repository contains the Memory Vault, family calendar, multi-family selection, and database security hardening through migration 0063; the additional tenant-isolation test is `supabase/tests/0064_two_family_cross_write_isolation.test.sql`. The connected hosted Supabase project was last verified at migration 0039; migrations 0040–0063 have not been applied there. The GitHub database-tests workflow runs the repository migrations against an isolated local Supabase stack, not the hosted project. This is a consolidated, buildable development baseline—not a claim that the product is already production-launched or fully security-certified.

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

The development baseline is connected to Supabase project `nazpagmkoayxpuiqdsov`. Migrations through `0039` are recorded as applied. The `delete-account` and `export-account` Edge Functions are deployed and require JWT verification.

For a fresh environment, read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) before applying migrations or deploying functions. Do not blindly replay migrations against the already-migrated hosted project.

## Quality gates

GitHub Actions runs TypeScript checks, unit tests, web-export smoke tests, and Edge Function typechecks. The isolated Supabase pgTAP workflow runs on database-related pull requests and on pushes to `main`.

## Product principles

1. Parents stay independent and respected—never monitored.
2. Family data is private per family; Postgres RLS is the enforcement layer.
3. A missed check-in is a prompt, never proof of an emergency.
4. Essential family communication is never paywalled.
5. Payments remain disabled until the product owner explicitly enables them.
6. Do not claim HIPAA compliance.
