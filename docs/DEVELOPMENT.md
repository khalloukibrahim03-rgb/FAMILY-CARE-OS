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

The primary hosted ledger reports migrations through `0066`, including `0063`, `0065`, and `0066`. `0064` is a pgTAP isolation test file, not a schema migration. The original `0066` migration source has been recovered into the repository. Migration `0067` is a forward-only correction that keeps `INSERT ... RETURNING` working for active family members while ensuring former members lose access to their own posts; it is present in the repository but has **not** been applied to the hosted project. Hosted migration versions are full timestamps while checked-in migration filenames use four-digit prefixes. Matching labels do not prove that Supabase CLI will recognize the remote versions as already applied. **Do not run `supabase db push` against the hosted project until the exact version mapping is reconciled in a controlled environment.** The `delete-account` and `export-account` Edge Functions are deployed with JWT verification enabled. `submit-anonymous-feedback` is deployed with JWT verification disabled and enforces its own request validation and rate limit.

**Do not run a fresh migration replay against this hosted project.** For future schema work:

1. Create a new migration with the Supabase CLI.
2. Review the SQL and its RLS/privilege effects.
3. Run it against a disposable/local database first.
4. Run `npx supabase test db`.
5. Apply to the hosted project only after review and backup/rollback planning.
6. Regenerate `services/supabase/database.types.ts` when schema types change.

For a separate fresh development project, link the CLI to that project and apply the checked-in migrations there. Never point local destructive/reset commands at the hosted project.

## Client environment

`.env` is local and must never be committed. Required variables:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable key)

Never expose `service_role`, secret API keys, or database passwords in the client. The account lifecycle Edge Functions use server-side configuration only.

## Edge Functions

Deployed functions in the connected project:

- `delete-account` — JWT verification enabled.
- `export-account` — JWT verification enabled.
- `submit-anonymous-feedback` — JWT verification disabled by design; the function validates bounded request bodies and consumes the service-role-only IP-hash quota before inserting anonymous feedback.

When changing these functions, typecheck locally with Deno and deploy only after review. Keep JWT verification enabled for account lifecycle endpoints.

## Verification commands

```bash
npm ci
npm run typecheck
npm test -- --ci
npm run export:web
npx supabase test db
```

GitHub Actions runs the client quality gates on pushes to `main` and pull requests. The database workflow runs on database-related pull requests, pushes to `main`, and manual dispatch.

## Remaining release-readiness work

- Complete real-user flows for sign-up, sign-in, password recovery, accepting invitations into multiple family spaces, and switching active families.
- Test account export with a dedicated test account; the export currently returns structured JSON and media object paths, not the binary media files.
- Test account deletion only with a disposable test account and test Storage objects.
- Complete rate-limit/abuse review for anonymous feedback endpoints.
- Validate Memory Vault and calendar flows on real devices; finish the protected admin experience.
- Complete the remaining Arabic/French translations and verify RTL layout on iOS and Android.
- Set the production Auth Site URL and redirect allowlist to the final deployed domain and app schemes; enable leaked-password protection before public launch.
- Complete accessibility, device/browser, backup/restore, monitoring, privacy-policy, and store-release checks.

Payments, push notifications, and email delivery remain disabled.
