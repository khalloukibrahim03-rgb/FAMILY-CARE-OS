# Development

## Prerequisites

- Node.js 24 (Expo SDK 58 requirement)
- npm (ships with Node)
- Supabase CLI (installed per project with `npx supabase` when needed)
- An Expo account (free) — only needed for cloud builds later (Phase 12)

## Setup

```bash
npm install
cp .env.example .env
# fill EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
npm run typecheck && npm test
npm start            # press: w = web, a = android (device/emulator), i = iOS
```

## Create the backend (one-time, product owner action)

1. Create a free Supabase account and **two projects**
   (`family-care-os-dev`, `family-care-os-prod` — the free plan allows two
   active projects).
2. Install the CLI locally: `npx supabase --version`.
3. Link: `npx supabase link --project-ref <ref>` (log in when prompted).
4. Apply the schema: `npx supabase db push`.
5. Generate the typed client:
   `npx supabase gen types typescript --linked > services/supabase/database.types.ts`
   (replaces the placeholder in `services/supabase/`).
6. Copy the project URL + anon key into `.env` (client) — the service-role
   key is **never** used in this app.

In the Supabase dashboard also confirm: Auth → Email confirmation enabled;
Auth → URL configuration contains the app scheme redirect
(`familycareos://…`) for password recovery.

## Migrations workflow

- New backend change ⇒ new file `supabase/migrations/NNNN_description.sql`.
- Apply with `npx supabase db push` (dev project first, then prod).
- Regenerate types after every migration that changes the schema.
- Never edit objects through the dashboard on a live project.

## Deploying Edge Functions (when phases require it)

```bash
npx supabase functions deploy delete-account
npx supabase secrets set SERVICE_ROLE_KEY=...   # server-side only
```

## Builds (Phase 12)

Cloud builds via Expo (EAS): `npx eas-cli build --profile development`.
Native toolchains are not required on dev machines. Store submissions use
`eas-cli submit`. OTA JS updates use Expo Update with a strict policy.

## Testing

```bash
npm test            # unit tests (jest-expo)
npm run typecheck   # compiler gate
```

CI (`.github/workflows/ci.yml`) runs both on every push and PR.
Database-level RLS tests (pgTAP via Docker) are added in Phase 11 and run in
CI where Docker is available.

## Known gaps in Phase 2

- `services/supabase/database.types.ts` is a hand-written placeholder until a
  live Supabase project exists (step 5 above). It mirrors the migration
  schema, including the `Relationships` metadata that supabase-js needs for
  embedded selects.
- Edge Functions are written but not yet deployed.
- Invitation emails: sharing the secure link (OS share sheet / copy) is
  live; automatic email delivery ships with the notification engine
  (Phase 6) or a mail-provider Edge Function when an account exists.
- ESLint setup is deferred (typecheck + tests are already gated in CI).
- Deep-link invite testing on device needs a development build (Expo Go uses
  `exp://` links; the `familycareos://` scheme is configured in
  `app.config.ts`).
