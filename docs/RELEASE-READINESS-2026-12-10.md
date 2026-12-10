# Release Readiness Gates

Last reconciled: 2026-12-10. This document records repository evidence and outstanding release gates; it is not a deployment approval.

## Verified repository evidence

- Main commit reviewed: `316664a99e1d0fae05585682dbdc4b55811abe97`.
- GitHub Actions CI passed on that exact main commit (run `48516530774`).
- GitHub Actions database-tests passed on that exact main commit (run `48516530829`).
- Notification read-state mutation now checks whether an RLS-filtered update actually affected a row; PR #97 was merged after its CI passed.
- PR #70 reports a successful EAS Android preview APK build (Build ID `2c174238-3bb2-4080-b59e-03a691aa493a`). This is a build artifact claim, not proof of installation, launch, authentication, or real-account behavior on a physical device.
- PR #70 remains a draft and its branch has not had a fresh CI run after the latest base update. Its own description states TypeScript, Jest, and Expo Doctor were not rerun for that branch.

## Required before any beta distribution

- [ ] Re-run CI, TypeScript, Jest, Expo Doctor, and release-config validation on the final Android build commit.
- [ ] Install the preview APK on a physical Android device and verify cold start, app configuration, sign-up/sign-in, email confirmation, password recovery, deep links, sign-out, and session restoration.
- [ ] Exercise two independent accounts in separate families; verify cross-family database reads/writes and Storage object access are denied.
- [ ] Verify invitations, role changes, family switching, tasks, care requests, medications, appointments, check-ins, Council posts/media/reactions, Memory Vault media, notifications, and account export/deletion with disposable test accounts.
- [ ] Verify reminder scheduling/processing, retries, deduplication, quiet hours, and recipient isolation.
- [ ] Review current hosted Supabase migration history and schema read-only. Do not infer production alignment from repository migrations or CI.
- [ ] Before any production migration: verify a restorable backup/PITR point, inspect a dry run, reconcile the exact ordered migration list, document recovery steps, and obtain explicit owner approval.
- [ ] Complete privacy notice, consent/feedback route, support contact, incident-response owner, monitoring, and operational cost baseline.
- [ ] Confirm payments and external push/email delivery remain disabled unless separately approved.

## Production and deployment restrictions

- No production migration is authorized by this checklist.
- No production deployment, public release, or store submission is authorized by this checklist.
- Do not put service-role keys or other secrets in the client bundle or repository.
- Keep analytics limited to disclosed, coarse operational metrics; do not collect family content for product analytics.
- A missed check-in is not an emergency signal. The product is not a surveillance or emergency-response service.

## Current decision

**NOT READY for public launch or closed-beta distribution.** Automated main-branch CI and database tests are green, but physical-device validation, real-account tenant-isolation testing, final-branch release checks, and production schema/backup verification remain outstanding. Independent code review by Claude and owner testing are required before release.


## Live Supabase read-only snapshot (2026-12-10)

- Project status: `ACTIVE_HEALTHY`; PostgreSQL 17.12.
- Hosted migration ledger ends at `0039_refresh_invitation_citext_reference` (version `20261207101614`); `0023` is absent by design. Repository migrations newer than `0039` are not applied to this hosted project.
- The current Supabase issue scan reports **4 security warnings** for authenticated-callable `SECURITY DEFINER` RPCs (`accept_invitation`, `create_family`, `create_invitation`, `revoke_invitation`). Their authenticated access may be intentional, but their bodies, fixed search paths, input validation and grants require a documented security review; do not dismiss the findings as harmless.
- The scan reports **64 RLS init-plan performance findings**, one duplicate-index finding on `family_invitations`, and one multiple-permissive-policy finding on `system_settings`.
- Supabase Auth leaked-password protection is disabled.
- These are advisor findings, not proof of an exploitable authorization bypass. Resolve or explicitly accept each with evidence before beta. No production schema or Auth settings were changed during this inspection.
