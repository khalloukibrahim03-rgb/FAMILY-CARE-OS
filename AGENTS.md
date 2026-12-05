# Working rules for AI assistants on FAMILY CARE OS

This file is the entry point for any AI-assisted development session.
Follow it exactly; it exists so that many small, verified contributions can
add up to one coherent production product.

## Commands

```bash
npm run typecheck   # tsc --noEmit — must pass before any commit
npm test            # jest — must pass before any commit
npm start           # expo dev server (web/android/ios)
```

## Definition of done (every task)

1. `npm run typecheck` passes.
2. `npm test` passes; new logic has new tests.
3. Any new backend object lives in a **versioned SQL migration** in
   `supabase/migrations/` — never applied by hand in the dashboard.
4. Every new table has RLS policies (deny-by-default) and an
   `updated_at` trigger where relevant.
5. No secrets in client code or in the repo.
6. User-facing strings go through `shared/i18n` (English is canonical;
   add `ar`/`fr` keys when the phase ships them).
7. Commit message: `Phase N: <what>`; push to GitHub; CI green.

## Architecture rules

- Screens in `app/` stay thin (routing only). Logic lives in `features/`.
- Server state via TanStack Query; tiny client state via Zustand.
- All Supabase calls go through `features/*/api.ts` or `services/supabase`.
- Style only with `shared/theme.ts` tokens + `shared/ui` components.
- Privileged actions (invitation acceptance, family creation, account
  deletion) are Postgres functions (`security definer`) or Edge Functions —
  never client-side logic trusting the UI.
- Never expose privileged API keys client-side. Service-role keys exist only
  inside Edge Functions / webhooks.

## Product guardrails

- A missed check-in is a prompt, never proof of an emergency; no medical
  claims anywhere in the product.
- No hidden surveillance; check-in/request visibility is a per-member
  permission (`family_members.permissions`).
- Never block essential family communication for subscription reasons.
- `payments_enabled` is a server-side setting and stays `false` until the
  product owner explicitly changes it through the protected admin mechanism.

## Phase workflow

Work strictly phase by phase (see docs/ROADMAP.md). After each phase:
explain completed functionality, list modified files, run tests, list
unresolved issues, fix critical errors, and update docs before pushing.
