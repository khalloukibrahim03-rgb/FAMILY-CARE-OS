# Roadmap

This document distinguishes **code present** from **verified product readiness**. A screen, table, or passing isolated test does not mean a user journey is complete or production-ready.

## Current implementation and verification status

| Product area | Code status | Verification / release status |
|---|---|---|
| Core architecture | Present | Build and deployment workflow still needs a release rehearsal |
| Supabase connection and schema | Connected; live ledger reconciled with all 63 checked-in migrations through 0065 | 33/33 public tables have RLS enabled; schema-ledger alignment is verified, while backup/restore and full user-journey QA remain |
| Authentication, profiles, families, invitations, permissions | Core flows and database guards exist | Full signup, recovery, invitation acceptance/revocation, multi-family and role-boundary E2E tests remain |
| Family Council | Feed, posts, comments/reactions, photo/video/voice composer and metadata-bound private uploads exist | Server limits: 10 MiB images, 50 MiB videos, 15 MiB audio, up to 6 attachments and 2-minute media metadata; verify native/web playback, permissions and full post rollback on real accounts |
| Parent Home | Parent route and actions exist | Not accepted as complete until large-button accessibility, check-in, share, help request, loading/error/empty states and role permissions pass end-to-end |
| Family Dashboard | Main dashboard and core data cards exist | Validate combined data loading, permissions, claim/resolve flows and error handling on real accounts |
| Tasks and care requests | Core creation, assignment, claim and completion code exists | Validate recurrence, reassignment, concurrency, ownership and family isolation |
| Medications and appointments | Core screens and data flows exist | Scheduled-dose idempotency and timezone regressions are covered by Jest/pgTAP; full CRUD, reminders and role-boundary E2E remain |
| Smart notifications | In-app inbox and server-side reminder queue/processor exist | Push/email delivery is not active. Verify cron execution, deduplication, quiet hours, retry behavior and recipient isolation |
| Memory Vault | Private photo, video and voice-memory upload/playback code exists; server-side MIME/size limits and family-tenant guards are in migrations 0045–0046 | Validate native recording/playback, signed URL expiry, deletion, revoked-member access and family isolation end-to-end |
| Family Calendar | Agenda, day, week and month views; Monday-first month grid, selected-day event list, timezone-aware appointments and yearly recurring events | Automated date/navigation tests pass; validate create/edit/delete, family timezone boundaries, recurrence and permissions end-to-end |
| Feedback Center | Authenticated feedback and anonymous-feedback Edge Function are deployed | Server-side anonymous IP-hash rate limit is deployed; end-to-end submission, authenticated rate limits and admin triage still need user-journey validation |
| Subscriptions | Plan and subscription foundations exist | Checkout and payment processing are disabled; no paid launch readiness is claimed |
| Admin Dashboard | Protected feedback triage, internal notes and aggregate platform metrics exist | Broader operational controls, access review, auditability and real-admin workflow tests remain |
| Security and automated tests | RLS, migrations, pgTAP and CI workflows exist | Passing CI is not a substitute for real-account, cross-tenant, accessibility and security verification |
| Release preparation | Not complete | EAS preview APK/AAB profiles, app identifiers and icon assets are configured; physical-device testing, monitoring, legal/privacy materials and release approval remain |

## Verified repository and hosted-database facts

- The hosted Supabase migration ledger matches all 63 checked-in migrations: `0001`–`0063` except `0023`, plus `0065`. Migration `0023` is intentionally absent; `0064` is a pgTAP isolation test file, not a migration.
- The repository and hosted migration ledger are aligned through `0065`, including Family Memory and Council media protections, anonymous-feedback quota controls, stale IP-hash cleanup (`0062`), medication-dose idempotency (`0063`), and the restricted rate-limit RPC bridge (`0065`).
- Do not apply these migrations blindly or mark them as applied to silence the difference. Review their dependency order, test against a disposable database, take a backup, and prepare a rollback/recovery plan first.
- Authenticated feedback remains bound to `auth.uid()`. The anonymous-feedback Edge Function is deployed; the client cannot access its private quota table or rate-limit RPC directly.
- The calendar route now provides agenda, day, week and month views with a Monday-first month grid; full real-account validation of create/edit/delete, recurrence, timezone and permissions remains.
- In-app reminders exist, but push and email delivery are disabled.
- `PAYMENTS_ENABLED=false`; do not enable payments without explicit product-owner approval.
- A green CI run validates the tested commit and workflows only; it does not certify every user journey or the hosted schema.

## Work remaining before a controlled family pilot

1. **Database and recovery QA:** the hosted migration ledger matches the repository through `0065`; verify a restorable backup and rehearse the historical `0039`→`0065` upgrade on a disposable database without replaying anything against production.
2. **Core journey QA:** execute signup/recovery, create family, invite/join, Parent Home check-in/share/help, Family Council, tasks, medication, appointment, memory upload, calendar and feedback flows with at least two isolated family accounts.
3. **Security and accessibility:** test RLS and Storage isolation across families and roles; verify parent-friendly touch targets, screen-reader labels, contrast, keyboard behavior and failure states.
4. **Operational readiness:** verify reminder processor/cron and admin access; test account export/deletion using disposable accounts; configure production Auth URLs, secrets, monitoring and backups.
5. **Installable beta:** EAS profiles, app IDs and icon assets are configured; produce/install a fresh Android preview APK and complete real-device smoke tests before any beta distribution.

A closed pilot can omit nonessential paid checkout and external push/email delivery if this is clearly disclosed and the in-app coordination features work reliably. It must not be described as a public production launch.

## Release invariants

- No secret or service-role key in client code or committed files.
- RLS and server-side authorization remain authoritative; UI hiding is not security.
- No GPS, camera or microphone surveillance; missed check-ins are not emergency detection.
- Do not include family content in diagnostic reports by default.
- Keep payments and external notification delivery disabled until explicitly approved.
- Every schema change requires migration review, database tests, security review and hosted-schema reconciliation.
