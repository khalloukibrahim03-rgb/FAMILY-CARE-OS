# FAMILY CARE OS — Repository and Supabase reconciliation
Date: 2026-12-12

## Scope
Read-only audit of GitHub `main` and the connected Supabase projects. No production schema, data, secrets, Auth settings, or deployed Edge Functions were changed.

## Repository and CI
- Repository: `khalloukibrahim03-rgb/FAMILY-CARE-OS`
- Default branch: `main`
- A separate working branch was created: `audit/phase1-live-reconciliation`.
- Latest observed main commit: `66a278dbfda6d3e62bd1575bfc0202ba8d262ae6`.
- GitHub Actions for that commit: `CI` succeeded (run 48688987207); `database-tests` succeeded (run 48688987236).
- `package.json` currently lists `jest`, `jest-expo`, and `@types/jest` under `dependencies`, not `devDependencies`. The package-lock root metadata mirrors that state. This is a cleanup item, but both files must be updated together and the lockfile regenerated/verified; do not edit only package.json.

## Supabase projects
Two active projects are connected:
- `nazpagmkoayxpuiqdsov` — primary project, ACTIVE_HEALTHY, Postgres 17.12.
- `qmmbxhupfkwvqmmxmzuc` — `FAMILY-CARE-OS-preview`, ACTIVE_HEALTHY, currently has no recorded migrations and no Edge Functions.

The production-like project used by the app context is the primary project `nazpagmkoayxpuiqdsov`. The empty preview project must not be treated as production or merged into without an explicit deployment plan.

## Migration history reconciliation
The primary project records migrations through 0066. Important observed entries:
- 0063 `medication_dose_idempotency` — applied.
- 0064 — no entry in the live migration history.
- 0065 `public_anonymous_feedback_rate_limit_rpc` — applied.
- 0066 `family_posts_author_select_returning` — applied.

The repository contains `supabase/migrations/0065_public_anonymous_feedback_rate_limit_rpc.sql`; its companion pgTAP test is also present. The expected local 0064 migration file was not found on `main`. A direct fetch for the expected 0066 filename did not resolve, so its exact repository path/content still needs reconciliation against the live migration history. Do not fabricate or apply a guessed 0064 migration: first establish what change it was intended to contain and whether it is obsolete or missing.

## Database security observations
- All 32 tables found in the exposed `public` schema have RLS enabled.
- Three Edge Functions are deployed and ACTIVE on the primary project: `delete-account` (JWT required), `export-account` (JWT required), and `submit-anonymous-feedback` (JWT not required by design).
- The live function source for these deployments was retrievable. The anonymous feedback function uses a server-side service-role client; no service-role key is embedded in the client app source.
- The 0065 feedback RPC bridge was verified with database privilege checks: `service_role` can execute it; `anon` and `authenticated` cannot.
- The Supabase security checks report leaked-password protection is disabled. This is an Auth dashboard setting and cannot be changed through the currently available database/repository operations.
- The security advisor flags ten public SECURITY DEFINER functions as executable by authenticated users. Inspection indicates the family/task/invitation/post RPCs include caller or membership/visibility checks; `get_admin_metrics` delegates authorization to `app.is_platform_admin()`, and the public `is_platform_admin()` wrapper delegates to the same helper, which checks `auth.uid()`, the profile admin role, and deletion state. These warnings need a function-by-function authorization review; do not blanket-revoke EXECUTE because app RPCs may be required by the client.

## Required next actions
1. Recover the intended 0064 migration source from the relevant commit/PR or confirm it was intentionally skipped; compare repository files and live migration history.
2. Locate and reconcile the 0066 migration file and its tests.
3. Fix the package manifest and lockfile together, then rerun CI/typecheck/tests.
4. Review the ten SECURITY DEFINER functions individually, checking grants, caller identity, tenant checks, search_path, and whether each function truly needs to be exposed.
5. In Supabase Dashboard, enable leaked-password protection; verify Auth redirect URLs, custom SMTP, and backup/PITR configuration. Secrets cannot be validated by reading deployment metadata.
6. After any database change, rerun Supabase issue checks and database tests. Do not change production data or apply speculative migrations.

## Verification boundary
This audit used repository metadata/file reads, GitHub Actions run status, Supabase migration/function metadata, read-only SQL catalog queries, and Supabase issue checks. It did not run the mobile app on a physical device, inspect secret values, execute end-user account lifecycle flows, or verify Auth email delivery.
