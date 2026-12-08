# Roadmap

This document distinguishes **code present** from **verified product readiness**. A screen, table, or passing isolated test does not mean a user journey is complete or production-ready.

## Current implementation and verification status

| Product area | Code status | Verification / release status |
|---|---|---|
| Core architecture | Present | Build and deployment workflow still needs a release rehearsal |
| Supabase connection and schema | Connected; migrations 0001–0039 are recorded on the hosted project | Repository contains later migrations; hosted schema is behind and must be reconciled before deploying newer code |
| Authentication, profiles, families, invitations, permissions | Core flows and database guards exist | Full signup, recovery, invitation acceptance/revocation, multi-family and role-boundary E2E tests remain |
| Family Council | Feed, posts, comments/reactions, photo/video/voice composer and metadata-bound private uploads exist | Server limits: 10 MiB images, 50 MiB videos, 15 MiB audio, up to 6 attachments and 2-minute media metadata; verify native/web playback, permissions and full post rollback on real accounts |
| Parent Home | Parent route and actions exist | Not accepted as complete until large-button accessibility, check-in, share, help request, loading/error/empty states and role permissions pass end-to-end |
| Family Dashboard | Main dashboard and core data cards exist | Validate combined data loading, permissions, claim/resolve flows and error handling on real accounts |
| Tasks and care requests | Core creation, assignment, claim and completion code exists | Validate recurrence, reassignment, concurrency, ownership and family isolation |
| Medications and appointments | Core screens and data flows exist | Full create/edit/delete, timezone, reminder scheduling, dose confirmation and permission tests remain |
| Smart notifications | In-app inbox and server-side reminder queue/processor exist | Push/email delivery is not active. Verify cron execution, deduplication, quiet hours, retry behavior and recipient isolation |
| Memory Vault | Private photo, video and voice-memory upload/playback code exists; server-side MIME/size limits and family-tenant guards are in migrations 0045–0046 | Validate native recording/playback, signed URL expiry, deletion, revoked-member access and family isolation end-to-end |
| Family Calendar | Agenda, day, week and month views; Monday-first month grid, selected-day event list, timezone-aware appointments and yearly recurring events | Automated date/navigation tests pass; validate create/edit/delete, family timezone boundaries, recurrence and permissions end-to-end |
| Feedback Center | Authenticated general feedback, feature requests, bug reports, ratings and submission history exist | Anonymous submissions are not implemented. Authenticated rate limits and admin triage require end-to-end validation |
| Subscriptions | Plan and subscription foundations exist | Checkout and payment processing are disabled; no paid launch readiness is claimed |
| Admin Dashboard | Protected feedback triage, internal notes and aggregate platform metrics exist | Broader operational controls, access review, auditability and real-admin workflow tests remain |
| Security and automated tests | RLS, migrations, pgTAP and CI workflows exist | Passing CI is not a substitute for real-account, cross-tenant, accessibility and security verification |
| Release preparation | Not complete | Production configuration, device testing, monitoring, legal/privacy materials, store assets and release builds remain |

## Verified repository and hosted-database facts

- The hosted Supabase project currently records migrations through `0039`; migration `0023` is absent by design.
- The repository contains migrations `0040`–`0048`, which are **not recorded as applied** on the hosted project at the last live check. They passed a staged local rehearsal in order, from a local database reset through `0039`: each migration was applied individually and the cumulative pgTAP suite passed after each step; final result was 30 files and 299 assertions.
- Do not apply these migrations blindly or mark them as applied to silence the difference. Take and verify a restorable backup, confirm the dry-run lists exactly `0040`–`0048`, and use the reviewed recovery plan. The project owner applies production migrations.
- Authenticated feedback remains bound to `auth.uid()` and is rate-limited by `0042`. Anonymous feedback is available only through the dedicated `submit-anonymous-feedback` Edge Function with the HMAC-IP quota introduced by `0048`; direct anonymous table inserts remain denied.
- The calendar route now provides agenda, day, week and month views with a Monday-first month grid; full real-account validation of create/edit/delete, recurrence, timezone and permissions remains.
- In-app reminders exist, but push and email delivery are disabled.
- `PAYMENTS_ENABLED=false`; do not enable payments without explicit product-owner approval.
- A green CI run validates the tested commit and workflows only; it does not certify every user journey or the hosted schema.

## Work remaining before a controlled family pilot

1. **Database alignment:** local staged rehearsal of migrations `0040`–`0048` is complete and green. Verify a restorable production backup, inspect the exact dry-run, then have the project owner apply the ordered migrations and verify history/schema.
2. **Core journey QA:** execute signup/recovery, create family, invite/join, Parent Home check-in/share/help, Family Council, tasks, medication, appointment, memory upload, calendar and feedback flows with at least two isolated family accounts.
3. **Security and accessibility:** test RLS and Storage isolation across families and roles; verify parent-friendly touch targets, screen-reader labels, contrast, keyboard behavior and failure states.
4. **Operational readiness:** verify reminder processor/cron and admin access; test account export/deletion using disposable accounts; configure production Auth URLs, secrets, monitoring and backups.
5. **Installable beta:** configure EAS production profiles and app assets, produce and install an Android build, run smoke tests on real devices, and prepare a rollback/support process.
6. **Usage and cost baseline:** disclose privacy-safe operational measurement; track active users/families, coarse feature use, storage and request/error totals without collecting family content; separate fixed infrastructure costs from variable cost per active user.

A closed pilot can omit nonessential paid checkout and external push/email delivery if this is clearly disclosed and the in-app coordination features work reliably. It must not be described as a public production launch.

## Release invariants

- No secret or service-role key in client code or committed files.
- RLS and server-side authorization remain authoritative; UI hiding is not security.
- No GPS, camera or microphone surveillance; missed check-ins are not emergency detection.
- Do not include family content in diagnostic reports by default.
- Keep payments and external notification delivery disabled until explicitly approved.
- Every schema change requires migration review, database tests, security review and hosted-schema reconciliation.
