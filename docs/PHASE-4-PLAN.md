# Phase 4 — Integration QA and Controlled-Pilot Readiness

**Status:** IN PROGRESS  
**Base:** `main` at `a93fac0d38f122627ba570fcb7f3b2e2208595c7`  
**Scope:** prove complete user journeys and tenant/security boundaries before any controlled pilot. This phase does not authorize production deployment or distribution.

## Entry evidence

- Phases 1–3 engineering changes are merged to `main`.
- Current `main` CI and isolated Supabase database-tests passed on `a93fac0d38f122627ba570fcb7f3b2e2208595c7`.
- Repository migrations extend through `0063`; hosted migration history was last verified through `0039`.
- Android EAS configuration is present, but a fresh install and real-device smoke test are not yet evidenced.

## Workstreams and exit criteria

### 4.1 Database migration rehearsal
- Reconfirm hosted migration history read-only; never infer hosted state from repository files.
- Reconcile migrations `0040`–`0063` in dependency order, explicitly reviewing `0048` separately because it changes anonymous-feedback behavior.
- Reproduce the exact hosted `0039` baseline in a disposable local/staging database.
- Apply migrations one at a time; run each dedicated pgTAP test and the full database suite.
- Inspect policies, grants, SECURITY DEFINER functions, triggers, indexes, bucket MIME/size settings and migration ledger after each relevant step.
- Record backup/restore and private Storage-object backup requirements. A database dump alone is not a Storage backup.

**Exit:** clean migration rehearsal from 0039 through 0063, all relevant tests passing, and a documented recovery plan. Hosted migrations remain owner-operated after explicit approval.

### 4.2 Real user-journey verification
Use disposable accounts in at least two isolated families. Cover:
- signup, email confirmation, password recovery, invitation create/accept/revoke, multi-family switching;
- Parent Home check-in/share/help and Family Council create/comment/react/media upload;
- task create/assign/claim/reassign/complete and care-request lifecycle;
- medication CRUD, scheduled-dose confirmation/idempotency and appointment CRUD/timezones;
- Memory Vault upload/playback/signed URL expiry/delete;
- calendar recurrence and timezone boundaries;
- feedback submission/history/admin triage;
- account export and deletion with disposable accounts.

**Exit:** recorded pass/fail evidence per journey, including expected permission denials, retries, empty/error states and cleanup after partial failures.

### 4.3 Security, privacy and accessibility
- Verify cross-family RLS and Storage isolation for reads, writes, signed URLs and deletes.
- Verify revoked-member access, role boundaries and invitation-token handling.
- Review SECURITY DEFINER function ownership, fixed search_path, grants and input validation.
- Verify screen-reader labels, touch-target sizes, contrast, keyboard behavior and failure-state accessibility.
- Confirm diagnostics do not expose family content or secrets.

**Exit:** no unresolved critical/high security or tenant-isolation defects; medium/low findings documented with owner and mitigation.

### 4.4 Operational and Android verification
- Verify reminder processor/cron, deduplication, quiet hours, retry behavior and recipient isolation; external push/email remain disabled unless separately approved.
- Review admin access, backups, monitoring, privacy/support/incident-response materials and production Auth redirect configuration.
- Produce a fresh internal Android preview build; install on a physical device and test launch, auth, deep links, media, offline/error behavior and upgrade path.
- Do not distribute the APK/AAB as a beta until owner approval.

**Exit:** test evidence, reproducible build metadata and an explicit unresolved-risk register.

## Hard safety gates

- No hosted migration execution, Auth setting changes, Edge Function deployment, production writes, payment enablement, beta distribution or store publication in this phase without explicit owner approval.
- Never commit secrets, service-role keys, production dumps or family data.
- Keep `PAYMENTS_ENABLED=false`; external push/email delivery remains disabled.
- Claude's independent review and owner physical-device acceptance are required before release.
- A green CI run is evidence for its exact commit and workflow only; it is not proof of end-to-end or production readiness.

## Evidence log

| Date (UTC) | Area | Evidence / commit | Result |
|---|---|---|---|
| 2026-12-10 | Entry CI | `a93fac0d38f122627ba570fcb7f3b2e2208595c7` — CI run `48523631113` | PASS |
| 2026-12-10 | Entry database tests | `a93fac0d38f122627ba570fcb7f3b2e2208595c7` — database-tests run `48523630766` | PASS |
| Pending | Migration rehearsal | Disposable DB from hosted baseline 0039 | NOT RUN |
| Pending | Two-family E2E | Disposable accounts | NOT RUN |
| Pending | Physical Android device | Fresh EAS preview build | NOT RUN |

## Completion rule

Phase 4 may be marked **engineering complete** only when all automated and staging evidence is attached and all critical/high findings are resolved. It may be marked **pilot approved** only after Claude review, owner acceptance, physical-device verification, and explicit approval of any hosted changes.
