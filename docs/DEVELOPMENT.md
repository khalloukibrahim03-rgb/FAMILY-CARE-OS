# Development

## Prerequisites

- Node.js 24
- npm
- Supabase CLI
- Docker (for local Supabase and pgTAP database tests)

## Start the app

```bash
npm ci
cp .env.example .env
# Verify the Supabase URL and publishable key.
npm run typecheck
npm test -- --ci
npm run export:web
npm start
```

Use `w` for web. Android/iOS development requires an emulator/device and an Expo development build where native modules are needed.

## Connected Supabase project

The current development baseline is linked to project ref `nazpagmkoayxpuiqdsov`.

The hosted project records migrations `0001` through `0039` (there is no migration `0023`). The repository contains migrations through `0063`; migrations `0040`–`0063` have **not** been confirmed applied to the hosted project. The `delete-account` and `export-account` Edge Functions are deployed with JWT verification enabled. The anonymous-feedback Edge Function is present in the repository, but its hosted deployment is not confirmed.

**Do not run a fresh migration replay against this hosted project.** For future schema work:

1. Reconfirm the target project's migration history using a read-only query.
2. Take and verify a database backup and a separate private Storage-object backup.
3. Reproduce the exact hosted `0039` baseline in a disposable local/staging database.
4. Apply migrations `0040`–`0063` one at a time in dependency order, reviewing each SQL change.
5. Run each dedicated pgTAP test and the full database suite; verify policies, grants, functions, triggers, indexes and Storage bucket settings.
6. Run app integration tests for the affected client flows and record the exact commit and test logs.
7. Apply to the hosted project only after independent review, backup/restore evidence, and explicit product-owner approval.
8. Regenerate `services/supabase/database.types.ts` when schema types change.

For a separate fresh development project, link the CLI to that project and apply the checked-in migrations there. Never point local destructive/reset commands at the hosted project.

## Client environment

`.env` is local and must never be committed. Required variables:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable key)

Never expose `service_role`, secret API keys, or database passwords in the client. The account lifecycle Edge Functions use server-side configuration only.

## Edge Functions

Confirmed deployed in the connected project:

- `delete-account`
- `export-account`

Both require a valid authenticated JWT. The repository also contains `submit-anonymous-feedback`; do not assume it is deployed. When changing Edge Functions, typecheck locally with Deno and deploy only after independent review and explicit approval. Do not disable JWT verification for account lifecycle endpoints.

## Verification commands

```bash
npm ci
node scripts/check-release-config.mjs
npm run typecheck
npm test -- --ci
npm run export:web
npx supabase test db
```

GitHub Actions runs the client quality gates on pushes to `main` and pull requests. The database workflow starts a fresh isolated Supabase instance and runs `supabase test db`. That validates the repository's fresh-database migration path; it does not by itself validate an upgrade path from the hosted project's exact `0039` state.

## Remaining release-readiness work

- Complete real-user flows for sign-up, sign-in, password recovery, accepting invitations into multiple family spaces, and switching active families.
- Test account export with a dedicated test account; the export currently returns structured JSON and media object paths, not the binary media files.
- Test account deletion only with a disposable test account and test Storage objects.
- Complete authenticated and anonymous feedback abuse/rate-limit review, including confirming the intended Edge Function deployment path.
- Validate Memory Vault and calendar flows on real devices; finish the protected admin experience.
- Complete the remaining Arabic/French translations and verify RTL layout on iOS and Android.
- Set the production Auth Site URL and redirect allowlist to the final deployed domain and app schemes; enable leaked-password protection before public launch.
- Complete accessibility, two-family tenant-isolation, backup/restore, monitoring, privacy/support/incident-response, and physical-device checks.
- Obtain Claude's independent code/security review before any Expo preview distribution or installation, then resolve its findings.

Payments, push notifications, and email delivery remain disabled. Do not publish or distribute a build before Claude review and owner approval.
