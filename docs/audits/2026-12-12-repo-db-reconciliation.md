# FAMILY CARE OS — Repository and Supabase reconciliation
Date: 2026-12-12

## Scope
Read-only audit of GitHub `main` and the connected Supabase projects, plus isolated CI verification of the working branch. No production schema, data, secrets, Auth settings, or deployed Edge Functions were changed.

## Repository and CI
- Repository: `khalloukibrahim03-rgb/FAMILY-CARE-OS`
- Default branch: `main`
- Working branch: `audit/phase1-live-reconciliation`
- Latest observed main commit: `66a278dbfda6d3e62bd1575bfc0202ba8d262ae6`.
- Before this PR, main CI and database tests succeeded (runs 48688987207 and 48688987236).
- PR #122 head commit `e3cfe183d43ed44e052b88f6fdcc9769e74ea75c`:
  - CI run 48908716338: SUCCESS.
  - database-tests run 48908716371: SUCCESS.
  - pgTAP migration suite: SUCCESS.
  - isolated account lifecycle E2E (invitation, export isolation, deletion): SUCCESS.
- PR #122 is open, draft, mergeable, and two commits ahead of main. It has not been merged.
- `package.json` currently lists `jest`, `jest-expo`, and `@types/jest` under `dependencies`, not `devDependencies`. The package-lock root metadata mirrors that state. This is cleanup, not a present CI blocker; if changed, update both files together and verify `npm ci`.

## Supabase projects
Two active projects are connected:
- `nazpagmkoayxpuiqdsov` — primary project, ACTIVE_HEALTHY, Postgres 17.12.
- `qmmbxhupfkwvqmmxmzuc` — `FAMILY-CARE-OS-preview`, ACTIVE_HEALTHY, with no recorded migrations and no Edge Functions.

The primary project is the production-like project. The empty preview project must not be treated as production or merged into without an explicit deployment plan.

## Migration history reconciliation
The primary project's migration history includes 0063, 0065, and 0066:
- 0063 `medication_dose_idempotency` — applied.
- No migration numbered 0064 is recorded.
- 0065 `public_anonymous_feedback_rate_limit_rpc` — applied.
- 0066 `family_posts_author_select_returning` — applied.

Important correction: repository file `supabase/tests/0064_two_family_cross_write_isolation.test.sql` is a test, not a migration. The absence of a 0064 migration is therefore not by itself evidence of a missing migration; do not create a filler migration or renumber anything.

The repository currently contains migration 0065 and its pgTAP test, but the recursive `main` tree does not contain a 0066 migration file or a corresponding 0066 test. Direct fetch of the conventional 0066 filename also failed. The live 0066 migration is therefore an actual source-of-truth gap: recover its original SQL from the deployment/commit history or reconstruct and review the exact behavior from the live schema before creating a forward-only source artifact. Do not reapply a guessed migration to production. The live `family_posts` SELECT policy currently uses `author_id = (SELECT auth.uid()) OR app.can_view_post(id)`. The live `app.can_view_post` helper requires active family membership before checking visibility, but the direct author branch does not. As written, a former member may still SELECT their own authored post rows after membership removal. This may have been introduced to support INSERT ... RETURNING, but it widens post-row visibility beyond the active-membership boundary. Treat it as a security review item: confirm intended product behavior and add a regression test for a removed member before retaining or narrowing that branch. Do not patch production until the exact 0066 source and required RETURNING behavior are understood.

### Migration ledger version-format warning
The hosted migration API returns full timestamp versions (for example, `20261207094825`) with labels such as `0001_init`, while the checked-in filenames begin with four-digit prefixes (for example, `0001_init.sql`). This is a potential local/remote version-ID mismatch, even though the human-readable migration labels line up. Before any future `supabase db push`, run and inspect `supabase migration list` in a controlled environment and reconcile the exact version IDs. Do not assume matching labels mean the CLI will recognize the hosted versions as already applied. A blind push could attempt to replay the baseline schema.

## Database security observations
- All 32 tables found in the exposed `public` schema have RLS enabled.
- Three Edge Functions are deployed and ACTIVE on the primary project: `delete-account` (JWT required), `export-account` (JWT required), and `submit-anonymous-feedback` (JWT not required by design).
- The 0065 feedback RPC bridge was verified with database privilege checks: `service_role` can execute it; `anon` and `authenticated` cannot.
- A live catalog review found ten public SECURITY DEFINER functions executable by `authenticated`; none of the public SECURITY DEFINER functions returned by the privilege query is executable by `anon`. The ten authenticated RPCs are: `accept_invitation`, `complete_family_task_assignment`, `create_family`, `create_family_medication`, `create_family_task`, `create_invitation`, `get_admin_metrics`, `is_platform_admin`, `revoke_invitation`, and `toggle_post_reaction`.
- The reviewed bodies include caller identity checks, family membership/admin checks, invitation email/token validation, post visibility checks, or platform-admin checks as appropriate. This is a preliminary source-level review, not a blanket security certification; continue checking helper-function ownership, tenant boundaries, grants, and every branch.
- Service-role-only maintenance functions (including account deletion finalization and reminder queue processing) were not exposed to authenticated/anon in the privilege query.
- The Supabase security checks report leaked-password protection is disabled. This is an Auth dashboard setting and cannot be changed through the currently available database/repository operations.
- Do not blanket-revoke EXECUTE from authenticated: the listed RPCs are part of active app flows. Review and test each one before changing grants.

## Account export enhancement on PR #122
- Adds a media manifest for the caller's visible profile avatar, post attachments, family memories, and album covers.
- Uses the authenticated caller client to generate signed Storage URLs, not the service-role client, preserving Storage authorization.
- Signed links expire after one hour; the JSON response records unavailable media explicitly and caps media references at 2,000.
- This is a JSON export containing temporary signed links, not a ZIP archive containing downloaded media bytes.
- CI typechecks and the isolated E2E export-isolation test both passed on the PR head.
- The change is not deployed to the hosted Edge Function until it is merged and separately deployed.

## Required next actions
1. Recover the original 0066 SQL and test source. If unavailable, derive the exact intended DDL/policy change from live schema and app behavior, then add a documented forward-only repository migration artifact without replaying it on production.
2. Continue function-by-function SECURITY DEFINER review, including helper implementations and effective grants.
3. Consider moving test-only packages to `devDependencies` as a separate cleanup, updating the lockfile in the same change.
4. In Supabase Dashboard, enable leaked-password protection; verify Auth redirect URLs, custom SMTP, and backup/PITR configuration. Secret values cannot be validated from deployment metadata.
5. After any database change, rerun Supabase issue checks and isolated database tests. Do not apply speculative migrations or modify production data.

## Verification boundary
This audit used repository metadata/file reads, GitHub Actions results, Supabase migration/function metadata, read-only SQL catalog queries, and Supabase issue checks. The PR's invitation/export/deletion integration flow ran against an isolated local Supabase stack. The mobile app was not run on a physical device; secret values, Auth email delivery, and production Edge Function behavior after deployment were not verified.
