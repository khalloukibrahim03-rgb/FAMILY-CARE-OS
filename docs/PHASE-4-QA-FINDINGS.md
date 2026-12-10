# Phase 4 — QA Findings and Evidence

**Review date:** 2026-12-10  
**Repository:** `khalloukibrahimi03-rgb/FAMILY-CARE-OS`  
**Scope:** source/documentation audit and current automated evidence. No hosted writes, deployment, build submission, or device installation performed.

## Verified automated evidence

Current `main` at `a93fac0d38f122627ba570fcb7f3b2e2208595c7`:

| Workflow | Run | Job | Result |
|---|---:|---|---|
| CI | 48523631113 | quality | PASS |
| database-tests | 48523630766 | pgtap | PASS |

The CI workflow executes:
- `npm ci`
- `node scripts/check-release-config.mjs`
- TypeScript typecheck
- Jest unit tests
- Expo web export smoke test with placeholder public Supabase configuration
- Deno typechecks for `delete-account`, `export-account`, and `submit-anonymous-feedback`
- bounded anonymous-feedback request-body Deno test

The database workflow starts a fresh isolated Supabase instance and runs `supabase test db`. This proves the repository's fresh-database migration/test path for that commit. It does **not** prove a migration upgrade rehearsal from the hosted project's exact 0039 state.

## Repository and backend reconciliation

- Repository contains migrations through `0063`, including dedicated pgTAP tests for migrations 0040–0063.
- Hosted Supabase migration history was last verified through `0039`; migrations 0040–0063 remain unconfirmed on the hosted project.
- `submit-anonymous-feedback` and migration 0048 exist in the repository. Deployment of this Edge Function to the hosted project is not confirmed.
- Auth leaked-password protection was reported disabled in the last project security review.
- Account export returns structured user-authorized data and media object paths; it does not package binary media.
- Push/email delivery and payments remain disabled.
- No production database/Auth changes were performed as part of this phase.

## Android / Expo evidence

- EAS project is linked in `app.config.ts`; preview profile produces an internal APK and production profile produces an Android App Bundle.
- Release-config validation is part of CI and passed on the current main run.
- The latest known successful internal Android preview build is `2c174238-3bb2-4080-b59e-03a691aa493a`, built from older commit `28b17f270d5734c919aa6b1cb1dd0bed366b88ea` on 2026-12-09.
- That artifact is not built from current main and there is no evidence in the reviewed records that it was installed or smoke-tested on a physical device.
- No new EAS build was started. The owner explicitly wants Claude's review before Expo distribution and installation.

## Documentation discrepancies found and corrected in this PR

- README previously said repository migrations ended at 0060; the tree contains 0063.
- Development guide also said 0040–0060; corrected to 0040–0063.
- Clarified the distinction between a fresh-database CI run and an upgrade rehearsal from hosted migration 0039.
- Clarified that the anonymous-feedback Edge Function exists in source but hosted deployment is unconfirmed.
- Clarified that the prior APK is old and not evidence of physical-device acceptance.

## Blocking evidence before Claude handoff

1. **Migration upgrade rehearsal:** create a disposable database at exact 0039 baseline; apply 0040–0063 in order; run each relevant test and the full suite; inspect Storage settings, grants, policies, functions, triggers and migration ledger. Keep hosted project untouched.
2. **Two-family E2E:** use disposable accounts in at least two families to test signup/recovery/invitations, role boundaries, family switching, tasks, care requests, medication, appointments, Council media, Memory Vault, calendar, reminders, feedback, export and deletion.
3. **Storage isolation:** prove cross-family read/sign/upload/delete denial, revoked-member denial, expiry, and cleanup after partial uploads.
4. **Operational checks:** verify cron/processor behavior, quiet hours, retries, recipient isolation, backup restore, Auth redirect settings and leaked-password protection.
5. **Accessibility and device QA:** review RTL, English/Arabic/French fallback, screen readers, touch targets, error/empty/loading states and real Android media/deep-link flows.
6. **Independent review:** prepare a source bundle and evidence package for Claude; resolve all critical/high findings and record remaining risks before any Expo preview distribution or install.

## Current Phase 4 status

**IN PROGRESS — NOT READY FOR CLAUDE HANDOFF YET.**

The CI entry gates are green and stale documentation has been corrected. The migration upgrade rehearsal, two-family end-to-end tests, physical-device validation and independent security evidence remain outstanding. No Expo build was created or distributed in this phase.
