# FAMILY CARE OS

**Closer Families. Better Care. Stronger Connections.**

A private digital family ecosystem that connects elderly parents with their
children and relatives, and coordinates everyday family responsibilities
quietly in the background. Not a hospital app. Not a surveillance app.
A digital family home.

## Status

| Phase | Scope | Status |
|---|---|---|
| 1 | Architecture, repository, database, authentication | ✅ Implemented (backend pending live Supabase project) |
| 2 | Onboarding, family creation, invitations, permissions | ✅ Implemented (pending live Supabase project) |
| 3 | Family Council + Parent Home | ✅ Implemented (pending live Supabase project) |
| 4 | Family Dashboard + coordination engine | ✅ Implemented (pending live Supabase project) |
| 5 | Medications + appointments | ⏳ Planned |
| 6 | Smart Nudge Engine + notifications | ⏳ Planned |
| 7 | Memory Vault + calendar | ⏳ Planned |
| 8 | Feedback & Suggestion Center | ⏳ Planned |
| 9 | Subscription infrastructure (payments **disabled**) | ⏳ Planned |
| 10 | Administration panel | ⏳ Planned |
| 11 | Security, accessibility, testing, optimization | ⏳ Planned |
| 12 | Android / iOS release preparation | ⏳ Planned |

The database schema for **all** phases already exists in
`supabase/migrations/` — later phases build features on it rather than
chasing the schema.

## Quickstart

```bash
npm install
cp .env.example .env     # then fill in your Supabase project values
npm run typecheck && npm test
npm start                # Expo dev server (press w for web, or use Expo Go / a dev build)
```

## Required environment variables (client)

Create `.env` (never commit it):

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Hosted Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (publishable) key |

The **service-role key must never** be placed in this app or in this repo.
Payments are controlled server-side only and are **disabled by default**.

## Backend setup (one-time)

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the full walkthrough:
create a Supabase project, link the CLI, `supabase db push` to apply the
migrations in `supabase/migrations/`, and generate the typed client.

## Repository layout

```
app/                  Expo Router screens (routing only — thin)
features/             feature modules: UI logic, hooks, API calls
services/             Supabase client, typed DB schema, app config
shared/               theme tokens, UI kit, i18n (en now; ar/fr ready)
supabase/             SQL migrations, seed, Edge Functions
docs/                 architecture, database, security, decisions, roadmap
.github/workflows/    CI (typecheck + unit tests on every push/PR)
```

## Product principles (non-negotiable)

1. The parent stays independent and respected — never monitored.
2. Family data is private per family; RLS is the enforcement layer.
3. A missed check-in is a prompt, never proof of an emergency.
4. Essential family communication is never paywalled.
5. Payments remain disabled until the product owner explicitly enables them.
