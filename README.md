# FAMILY CARE OS

**Closer Families. Better Care. Stronger Connections.**

A private digital family ecosystem that connects parents with their children and relatives, and coordinates everyday family responsibilities quietly in the background. Not a hospital app. Not a surveillance app. A digital family home.

## Current baseline

The work completed through the account-lifecycle/security-hardening milestone is now merged into `main`.

| Area | Current status |
|---|---|
| Architecture, Expo app, authentication and onboarding | Implemented |
| Families, invitations, roles and permissions | Implemented |
| Family Council, Parent Home, feed and coordination | Implemented |
| Medications and appointments | Implemented |
| In-app notifications and scheduled reminder queue | Implemented; push/email delivery remains disabled |
| Account export and deletion workflows | Implemented; real-account end-to-end validation remains |
| Database security | Migrations 0001–0039 applied to the connected Supabase project; RLS and tenant-isolation tests included |
| Feedback screen | Present; end-to-end abuse/rate-limit review remains |
| Memory Vault and family calendar UI | Implemented in PR #11; pending merge and real-account validation |
| Admin panel and store release preparation | Not yet complete |

The Memory Vault and family calendar implementation is currently on draft PR #11 and is not yet part of `main`. This is a consolidated, buildable development baseline—not a claim that the product is already production-launched or fully security-certified.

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
