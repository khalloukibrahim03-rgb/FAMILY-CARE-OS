# Roadmap

The current codebase is consolidated on `main` through the account-lifecycle/security-hardening milestone.

| Area | Status | Notes |
|---|---|---|
| 1. Architecture, repository, database, authentication | **implemented** | Expo/TypeScript foundation; live Supabase project; migrations 0001–0039 recorded as applied |
| 2. Onboarding, family creation, invitations, permissions | **implemented** | Family creation/join RPCs, invite links, role/permission guards |
| 3. Family Council + Parent Home | **implemented** | Family feed, media, comments/reactions, parent actions |
| 4. Dashboard + coordination | **implemented** | Check-ins, care requests, tasks, assignment and recurrence logic |
| 5. Medications + appointments | **implemented** | Schedules, dose confirmations, appointments, family timezone handling |
| 6. Smart notifications | **implemented (in-app)** | Private inbox, reminder queue, quiet hours, scheduled processor; push/email disabled |
| Account lifecycle and security hardening | **implemented; validation pending** | Export/delete functions deployed; migrations 0019–0039 and regression tests; real-account E2E tests remain |
| 7. Memory Vault + family calendar | **implemented; end-to-end validation pending** | Text memories, private photo uploads, author/admin deletion, shared appointment/event agenda, yearly recurrence, EN/AR/FR strings; photo upload security and database tests passed in PR #21 |
| 8. Feedback & Suggestion Center | **partially implemented** | Feedback screen and schema exist; abuse/rate-limit and full lifecycle validation remain |
| 9. Subscription infrastructure | **foundation only** | Plans/settings exist; payments and checkout remain disabled |
| 10. Protected administration panel | **partially implemented** | Protected platform-admin area supports feedback, feature requests, bug reports, ratings, and status changes; platform-wide user/family/subscription metrics and operational controls remain |
| 11. Security, accessibility, testing, optimization | **in progress** | pgTAP suite and CI exist; security review and real-world tests remain |
| 12. Android/iOS/web release preparation | **not complete** | Production URLs, device validation, privacy/legal materials, monitoring and store preparation remain |

## Next development priorities

1. Finish security audit items that affect authentication, deep links, feedback abuse, profile visibility, and mutation boundaries.
2. Complete real-account export, deletion, invitation, and tenant-isolation tests with dedicated test accounts.
3. Finish feedback abuse/rate-limit review and protected administration workflows.
4. Finish feedback/admin workflows and accessibility checks.
5. Prepare production Auth URLs, hosting, monitoring, privacy materials, and platform release builds.

## Cross-phase obligations

- Every change: review code, typecheck, unit tests, database tests when applicable, update docs.
- Never commit secrets or expose service-role credentials to clients.
- Payments and external notification delivery stay disabled until explicitly authorized.
