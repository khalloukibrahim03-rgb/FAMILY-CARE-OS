# Phases 1–3 — Engineering Closeout

**Review date:** 2026-12-10  
**Repository:** `khalloukibrahim03-rgb/FAMILY-CARE-OS`  
**Purpose:** distinguish merged engineering work from production and user-acceptance gates.

## Phase 1 — Security hardening

**Repository status: MERGED.**

- PR #99 is merged into `main`.
- Bounded anonymous-feedback request parsing (24 KiB) and Deno tests are included.
- Migration `0062` adds cleanup of old IP-hash records after 30 days, with pgTAP coverage.
- CI and database-test workflows passed on the PR head before merge.

**Not closed for production:** the hosted migration ledger remains at `0039`; migrations `0040`–`0063` are repository-only at the last read-only verification. Supabase Auth leaked-password protection remains disabled. Four authenticated-callable SECURITY DEFINER advisor warnings and other performance/policy findings require documented review. No hosted migration or Auth setting was changed.

## Phase 2 — Core workflow correctness

**Repository status: MERGED.**

- PR #100 is merged into `main` as commit `0e05e2a93cc96892c40a7156a7a21bf9b61881b8`.
- Scheduled medication dose confirmations are idempotent for the same medication/schedule/occurrence.
- The client validates scheduled occurrence fields and treats only the expected unique conflict as idempotent success.
- Task due-date calculations use the family timezone; date-only formatting no longer shifts with the device timezone.
- Jest and pgTAP coverage was added.
- CI and database-tests passed on the PR head and again on the post-merge `main` commit.

**Not closed for product acceptance:** full real-account CRUD, role-boundary, recurrence, reminder, concurrency and cross-family end-to-end tests remain.

## Phase 3 — Android build/release preparation

**Repository status: configuration merged; release-hardening implementation is covered by PR #101.**

- PR #70 is merged into `main` as commit `9b2251fc3ef792e290b98401d032136788891d9d`.
- Expo owner/EAS project ID, public Supabase client defaults, internal APK and production AAB profiles are configured.
- A prior EAS preview APK build exists, but it is not proof of installation or successful app operation on a physical device.
- PR #101 adds required release-config CI validation, EAS upload exclusions, app icon/adaptive icon/favicon configuration, and stricter invitation-token validation with regression tests.

**Not closed for beta distribution:** fresh Android build, physical-device install/launch, authentication/deep-link lifecycle, two-family tenant-isolation tests, production backup/migration review, privacy/support/incident-response readiness, and independent Claude review remain required.

## Current automated evidence

- PR #100 head: CI and isolated Supabase pgTAP passed.
- Post-merge main commit `0e05e2a93cc96892c40a7156a7a21bf9b61881b8`: CI passed (run `48522067285`) and database-tests passed (run `48522067397`).
- PR #70 head `28b17f270d5734c919aa6b1cb1dd0bed366b88ea`: CI passed (run `48276987792`).
- PR #101 CI passed on exact head `69bcc71a353b7befd190fd1e7821a2a393acd12e` (run `48523049663`): release-config validation, TypeScript, Jest, web export, all three Edge Function typechecks, and bounded request-body Deno tests passed. No SQL/migration files changed in PR #101, so the database-test workflow was not triggered for that PR.

## Explicit release restrictions

- Do not apply hosted migrations, change Supabase Auth settings, deploy unreviewed Edge Functions, enable payments, distribute a beta, or publish to stores as part of this engineering closeout.
- No production schema/Auth changes have been made during this review.
- The app remains **not approved for public launch or closed-beta distribution** until the outstanding gates above are completed and the owner has reviewed Claude's independent audit and physical-device test results.
