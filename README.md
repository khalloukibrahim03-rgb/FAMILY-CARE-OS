# FamilyCare

**Together • Healthier • Happier**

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
| Database security | Hosted ledger reports through 0066; source 0066 recovered; forward migration 0067 adds active-membership protection and is pending hosted rollout |
| Feedback screen | Present; end-to-end abuse/rate-limit review remains |
| Memory Vault and family calendar UI | Merged into main; real-account and device validation remains |
| Admin panel and store release preparation | Not yet complete |

The repository contains the Memory Vault, family calendar, multi-family selection, and database hardening through migration 0067. The primary hosted Supabase ledger reports migrations through 0066. The original 0066 migration source has been recovered; migration 0067 adds a forward-only active-membership guard and has not been applied to the hosted project. `supabase/tests/0064_two_family_cross_write_isolation.test.sql` is a pgTAP test, not a migration. Hosted migration version IDs use timestamps while repository filenames use four-digit prefixes, so do not run `supabase db push` until the version mapping is reconciled in a controlled environment. This is a consolidated, buildable development baseline—not a claim that the product is already production-launched or fully security-certified.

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

The development baseline is connected to Supabase project `nazpagmkoayxpuiqdsov`; its live migration ledger reports through `0066`. Migration `0067` is in the repository but has not been applied to the hosted project. `delete-account` and `export-account` are deployed with JWT verification enabled. `submit-anonymous-feedback` is deployed with JWT verification disabled and performs server-side validation and IP-hash rate limiting.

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
