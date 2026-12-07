# Architecture

## Stack

| Layer | Choice | Why |
|---|---|---|
| Mobile + Web | Expo SDK 58, React Native 0.88, Expo Router | one codebase for Android, iOS and responsive web; the strongest AI-assisted iteration loop |
| Language | TypeScript (strict) | compiler as the first security/quality gate |
| Backend | Supabase (Postgres, Auth, Storage, Edge Functions) | production-grade backend with near-zero cost at launch scale |
| Server state | TanStack Query | caching, retries, offline-friendly mutations |
| Client state | Zustand | minimal footprint for session/UI state |
| Validation | Zod | shared runtime validation at every boundary |
| Payments | Stripe (web) + native IAP via RevenueCat, **disabled by default** | architecture exists from day one, checkout does not |
| CI | GitHub Actions (typecheck + unit tests) | free, enforced on every push |

Decisions and rejected alternatives are recorded in
[DECISIONS.md](DECISIONS.md).

## Layering

```
app/            routes only (expo-router files, thin screens)
features/       one folder per product feature
   auth/          api.ts (Supabase calls), hooks.ts (providers), schemas.ts (zod)
entities/       (from Phase 3) shared domain types
services/
   supabase/      client.ts, storage.ts (SecureStore adapter), database.types.ts
   config.ts      env parsing + server feature flags
shared/
   theme.ts       design tokens (colors, type scale, touch targets)
   ui/            Button, Input, Screen, Text, Card, Skeleton
   i18n/          en.ts (canonical), ar.ts / fr.ts (stubs), t()
lib/            pure functions (scheduling, nudges, date math) — unit-tested
```

Rules enforced by tools, not by review:

- The **compiler** (strict TS) catches contract drift between app and DB.
- **RLS** in Postgres is the real security boundary; the UI is not trusted.
- **CI** runs typecheck + tests on every push (`.github/workflows/ci.yml`).

## Session and navigation flow

```
app/_layout.tsx            QueryClientProvider + SessionProvider + Stack
app/(auth)/*               sign-in, sign-up, forgot-password, reset-password
app/(app)/*                protected area: dashboard, parent home, feedback, settings
```

`(auth)` redirects to `/` when a session exists; `(app)` redirects to
`/sign-in` when none. While the session is initializing, nothing redirects
(no flicker / no loops).

## Backend patterns

- **Row Level Security is the security boundary.** Every table is
  deny-by-default. Helper functions live in the `app` schema
  (`app.is_family_member()`, `app.is_family_admin()`, …).
- **Privileged workflows are server-side functions**: `create_family()`,
  `create_invitation()`, `accept_invitation()`, and (later, Edge Functions)
  notification dispatch, Stripe webhooks, account deletion.
- **Invitation tokens** are stored only as SHA-256 hashes; the raw token
  exists solely in the invitation link/email.
- **Ownership guards** are triggers (single-owner invariant, profile
  role/`app_role` immutability, family-membership checks for assignees).
- **Audit trail**: `audit_logs` populated by triggers on sensitive tables.

## Feature-flag architecture (payments)

`system_settings.payments_enabled = false` (server-side row), exposed to the
client only through the read-only `app_config` view. No client-side switch
can enable payments; the checkout surface does not render while the flag is
false. When the product owner enables payments, the flow is:

1. Admin flips the setting via the protected admin panel (Edge Function with
   service-role key — Phase 9/10).
2. Stripe Checkout (web) / RevenueCat entitlements (native) activate.
3. Webhooks write `payment_events` (idempotent by `external_id`) and update
   `subscriptions`.

## Notifications and the Nudge Engine (Phase 6)

- The protected `/(app)/notifications` inbox reads only the signed-in
  recipient's rows from `notifications`; users can mark one or all as read.
- Appointment triggers queue 24-hour and 2-hour reminders. A server-only,
  idempotent replenisher creates the next seven days of family-timezone
  medication reminders.
- `care_reminder_jobs` is RLS-enabled and inaccessible to anon/authenticated
  clients. Atomic `SKIP LOCKED` claims, unique dedupe keys, bounded batches,
  lease expiry, retry/backoff, and cancellation protect processing.
- A Postgres `pg_cron` job runs the database processor every five minutes.
  Quiet hours are applied using each recipient's preferences and the family's
  timezone; reminders are deferred until the next quiet-hours end.
- Queue and inbox payloads contain only reminder IDs and generic localized
  text. Medication names, doses, appointment titles, notes, and addresses are
  not copied into reminder payloads or logs.
- Delivery in this phase is **in-app only**. Push/email switches remain
  preferences, but external delivery is not activated until provider setup and
  explicit consent are complete. No emergency inference or escalation from
  inactivity is performed.

## Localization

English is canonical (`shared/i18n/en.ts`). All strings route through
`t(key)`; Arabic and French stubs exist so later phases only add strings,
never refactor screens. Layouts must stay RTL-safe from the start.
