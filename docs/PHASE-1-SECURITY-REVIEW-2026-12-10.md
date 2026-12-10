# Phase 1 — Database and Security Review

**Review date:** 2026-12-10  
**Repository baseline reviewed:** `316664a99e1d0fae05585682dbdc4b55811abe97`  
**Hosted Supabase project:** read-only inspection only

## Executive result

The repository contains a substantial database-hardening sequence through migration `0061`. The hosted database is not aligned with that code: its migration ledger ends at `0039`. The main-branch CI and database-test workflows passed on the reviewed baseline (workflow runs `48516530774` and `48516530829`). This validates the repository's migration/test suite in GitHub's isolated test environment, not the hosted database.

No production schema, data, Auth setting, Storage object, or secret was changed during this review. Phase 1 is **not production-complete** until the owner enables the Auth setting below and the migration batch is rehearsed against an isolated restore, backed up, approved, and applied by the owner.

## Live database findings

### Access control

- Every public base table inspected has RLS enabled.
- `public.care_reminder_jobs` has RLS enabled and deliberately has no client policies. Live privilege checks confirmed `anon` and `authenticated` have no SELECT/INSERT/UPDATE privileges; `service_role` has the required access. This is intentional server-only queue isolation, not a missing policy to fix.
- The `public.app_config` view is configured with `security_invoker=true`.
- The four live public `SECURITY DEFINER` application RPCs flagged by the advisor are `create_family`, `create_invitation`, `accept_invitation`, and `revoke_invitation`. Their deployed definitions were checked: they require a signed-in identity, validate relevant inputs and membership/admin scope, lock the search path to `pg_catalog, public, auth, extensions, app`, revoke execution from PUBLIC/anon, and grant execution to authenticated users. These are intentional RPCs and their existing pgTAP tests assert grants, authentication guards, and search paths. The advisor warning remains visible because authenticated execution is part of their design; it must be re-reviewed if these functions change.
- The advisor reports leaked-password protection disabled. This is an Auth dashboard setting, not a SQL migration; it remains an owner action.

### Performance findings

The live advisor reports:
- RLS init-plan warnings on policies that call JWT helpers per row. Repository migration `0059` wraps these calls in scalar subqueries; its pgTAP test asserts no matching unwrapped calls remain after migration.
- One duplicate invitation index and one multiple-permissive-policy finding on `system_settings`. Migration `0040` removes the redundant index and normalizes the SELECT policies.
- Informational unindexed-FK and unused-index findings remain. Do not drop indexes solely because a small or quiet project has not used them yet; evaluate query plans and workload before changing them.

The advisor must be rerun after the migration batch is applied in staging/hosted environments.

## Repository hardening reviewed

Migrations `0040`–`0061` are present on main and cover:
- Advisor cleanup and platform-admin authorization.
- Authenticated feedback rate limiting, private Memory Vault media constraints, and Council media upload constraints.
- Memory/album tenant integrity and active-membership deletion checks.
- Secure anonymous feedback through a service-role Edge Function, while direct anonymous table inserts remain denied.
- Invitation email matching, atomic task creation/completion, task assignment tenant guards, medication tenant/creation guards, appointment assignee scope, atomic Council reactions, and server-authoritative timestamps.
- RLS JWT-helper init-plan optimization and reminder-source revalidation before delivery.
- Restoration of active-membership enforcement for Council media deletion after the earlier Storage policy change.

The existing database-tests workflow passed on the reviewed main baseline, which includes the migrations through `0061`. Dedicated pgTAP tests are present for the newer migration behaviors.

## Additional fixes in this branch

1. **Bounded anonymous feedback request parsing:** the Edge Function now reads the request stream with a 24 KiB hard limit, including when Content-Length is absent or inaccurate. Oversized payloads receive HTTP 413 before JSON parsing.
2. **Regression tests:** Deno tests cover valid JSON, declared oversize, streamed oversize, and malformed JSON; CI runs these tests.
3. **Rate-limit hash retention:** migration `0062` schedules daily deletion of anonymous feedback IP hashes after 30 days. The per-IP submission window remains 24 hours, and rate-limit table access remains private.

These branch changes require their own GitHub Actions checks to pass before merge.

## Required closure gates

- [ ] New branch CI, Deno tests, and full pgTAP database workflow pass on the exact PR head.
- [ ] Enable leaked-password protection in Supabase Auth security settings.
- [ ] Take and verify a managed database backup/restore point and separately protect private Storage objects.
- [ ] Rehearse migrations `0040`–`0062` in order on a disposable database restored from the `0039` baseline.
- [ ] Run the complete pgTAP suite and post-migration security/performance advisors.
- [ ] Verify two-family relational and Storage isolation, invitation acceptance, and reminder processing in staging.
- [ ] Obtain explicit owner approval before any hosted migration is applied.

## Explicit non-actions

This review did not apply migrations to the hosted project, change Auth settings, enable payments, enable push/email delivery, deploy Edge Functions, or publish the application. These actions remain gated by isolated verification, Claude's independent review, and the owner's approval.
