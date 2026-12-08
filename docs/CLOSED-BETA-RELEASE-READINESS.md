# Closed Beta Release Readiness

This checklist is a release gate, not a claim that deployment has occurred. Status is based on repository and Supabase evidence inspected on 2026-12-08.

## Verified

- [x] Main branch includes PR #67 (commit `d5f01380312918b07b7d24ce5cc7530dd65412b8`).
- [x] Main CI and database-tests workflows passed on that commit.
- [x] Migrations `0040`–`0048` were rehearsed in order against a fresh local Supabase stack seeded through migration `0039`.
- [x] Cumulative pgTAP suite passed after every migration; final result: 30 files, 299 assertions.
- [x] Hosted project migration history was read and confirmed through `0039` (with the intentionally absent `0023`).
- [x] Hosted Edge Function inventory currently includes `export-account` and `delete-account`; do not infer other functions are deployed.
- [x] Current Supabase critical-security issue query returned no critical findings. This is not equivalent to a full warning-free Advisor report.
- [x] Android application identifier and icon assets exist; EAS internal-APK and production-AAB profiles are now defined in `eas.json`.

## Blocked / not yet verified

- [ ] Full production backup and restore-point confirmation.
- [ ] Explicit owner-run production migration apply for `0040`–`0048`, after reviewing dry-run output.
- [ ] Post-migration production schema/history verification.
- [ ] Two independent real accounts in two families: prove cross-family reads, writes, Storage access and signed URLs are denied.
- [ ] Real-device auth lifecycle: sign-up, email verification, sign-in, sign-out, password recovery and deep links.
- [ ] Real-device private memory and Council media upload/playback/delete lifecycle.
- [ ] Disposable-account export and deletion end-to-end checks.
- [ ] Link the app to its intended Expo/EAS project, configure only public Supabase build variables, produce an Android preview APK, install it on physical devices and complete smoke tests.
- [ ] Confirm final splash/icon rendering, store metadata, privacy disclosures and support contact before any store submission.
- [ ] Beta privacy notice, consent/feedback channel, support contact and incident-response owner.
- [ ] Usage and cost baseline for the pilot, using aggregate operational metrics and no family content.

## Beta operating limits

- Closed beta only; invite a small, known cohort first.
- Payments remain disabled (`PAYMENTS_ENABLED=false`).
- External push and email delivery remain disabled.
- No GPS, camera or microphone surveillance; microphone use is only for a user-initiated voice-memory recording.
- A missed check-in is a prompt for family follow-up, not evidence of an emergency.
- Do not collect medication names, doses, notes, family posts, memory titles, media, or precise location for product analytics.
- Measure active accounts/families, feature event counts, storage bytes, database/API usage and error rates only where the data source supports it. Keep event taxonomy coarse and disclose measurement in the beta privacy notice.
- Review actual infrastructure usage and divide incremental monthly costs by active users/families; distinguish fixed platform costs from variable per-user costs.

## Production migration procedure

1. Confirm the project ref and current migration history.
2. Take/verify a restorable Supabase backup or PITR restore point; export Storage objects separately if required.
3. Run `npx supabase@3.5.0 db push --dry-run --remote=nazpagmkoayxpuiqdsov`.
4. Stop unless the dry run lists exactly `0040` through `0048` in order and nothing unexpected.
5. The project owner applies the reviewed migration push; do not run production migrations from an automated CI job.
6. Verify migration history and run read-only smoke queries. Do not run pgTAP against production.
7. Only then enable a beta build against the production project.

## Rollback and incident response

There are no automatic down migrations. If a production migration fails, stop and inspect migration history and database state before retrying. Use the reviewed reverse-order manual rollback notes in the Phase 1 database reconciliation and 0042–0048 documents. Prefer restoring to a verified point-in-time backup when data integrity cannot be guaranteed. Never use `migration repair` as a substitute for reversing SQL.

## Release decision

Current decision: **NOT READY FOR PUBLIC OR CLOSED-BETA DISTRIBUTION**. The local database rehearsal is green, but production schema alignment, real-account tenant-isolation checks, device validation and production build/install verification remain release blockers.
