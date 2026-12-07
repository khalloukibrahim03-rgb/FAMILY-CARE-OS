# Security & Privacy

## Principles

1. **RLS is the access boundary.** Treat every client as untrusted and enforce authorization in PostgreSQL policies and server-side functions.
2. **Least-privilege keys.** The app uses a Supabase publishable key only. Service-role keys belong only in server-side secrets.
3. **Respect and independence.** Check-ins and care requests are voluntary family coordination features, not surveillance or emergency monitoring.
4. **Data minimization.** Collect only information needed for the requested family features. Do not infer a person's health or safety from inactivity.

## Account lifecycle

- Authentication is provided by Supabase Auth; session material uses platform secure storage.
- Password recovery uses Supabase email templates and app deep links.
- The authenticated `delete-account` Edge Function is deployed with JWT verification enabled. It validates family ownership, purges private Storage objects, finalizes eligible empty-family deletion, and deletes the Auth user last.
- The authenticated `export-account` Edge Function is deployed with JWT verification enabled. It exports authorized user-visible structured data and media object paths. It does **not** currently package the binary image/video/audio files.
- Account deletion requires the family owner to resolve ownership/transfer requirements first. Test deletion only with a disposable account and isolated test Storage objects.
- Real signed-in end-to-end validation of export, deletion, and two-account invitation flows remains a launch-readiness task.

## Invitation and membership security

- Invitation tokens are generated and validated server-side; token hashes are stored rather than raw tokens.
- Invitation acceptance must match the signed-in user's invited email.
- Membership roles and ownership changes are enforced by database functions and triggers, not client-side UI checks.
- Ownership transfer preserves exactly one family owner.

## Database hardening

Migrations `0019`–`0039` add layered protections, including:

- Care-request transition and claimant validation; immutable notification identity and recipient-only read state.
- Single-owner invariants, safe family deletion locking, immutable family tenant anchors, and active-membership checks.
- Parent/child family consistency for family-scoped records and media authorization tied to the owning records.
- Audit data minimization: audit entries retain changed field names rather than full row snapshots or sensitive content.
- Server-only reminder queue with RLS enabled and no client-role access.
- Authenticated account lifecycle RPC guards, fixed search paths, and explicit execution grants.
- Relocation of `citext` into the `extensions` schema and refreshed invitation function references.

The hosted Supabase project records migrations `0001`–`0039` as applied (migration `0023` is intentionally absent from the sequence). The database has RLS enabled on all 32 public tables at the last verification. Account lifecycle Edge Functions are deployed and JWT verification is enabled.

## Automated tests

The repository includes pgTAP regression tests for family isolation, membership integrity, Storage authorization, notification/reminder protections, data grants, and account lifecycle RPC permissions. The isolated database suite last passed 154 assertions across 18 files. GitHub Actions runs the database suite on relevant pull requests and pushes to `main`.

## Supabase findings that remain visible

The Supabase security advisor currently reports four authenticated-callable `SECURITY DEFINER` RPCs: `create_family`, `create_invitation`, `accept_invitation`, and `revoke_invitation`. These are intentional authenticated workflows. They include explicit authentication/input checks, fixed search paths, and execution is not granted to `anon` or `PUBLIC`. The advisor warning is therefore documented and must be re-reviewed if any function body or grant changes; it is not represented as a clean/no-warning security scan.

## Notifications and reminders

- The protected in-app inbox reads only the signed-in recipient's notifications.
- Medication reminders are replenished for the next seven days; appointment reminders are queued at 24 hours and 2 hours.
- The server-owned `care_reminder_jobs` queue uses deduplication, bounded atomic claims, leases, retries/backoff, and cancellation safeguards.
- Postgres Cron invokes the processor every five minutes.
- Quiet hours use recipient preferences and the family's timezone.
- Queue payloads contain IDs and generic reminder types, not medication names/doses, appointment titles, notes, or addresses.
- Delivery is in-app only. Push and email delivery are not active.
- The processor does not infer emergencies, adherence, or safety status from inactivity.

## Platform administration metrics

- The admin dashboard obtains platform totals through the `get_admin_metrics` database RPC.
- The RPC returns aggregate counts only (users, families, active subscriptions, and paid subscriptions); it does not expose user, family, or subscription records.
- The function is `SECURITY DEFINER`, checks platform-admin status inside the database, and is executable only by authenticated users. Table-level RLS remains the access boundary for detailed review queues.
- Do not expand this endpoint to return personal or family-level data without a separate authorization and privacy review.

## Payments

Payments remain disabled while `PAYMENTS_ENABLED=false`. Do not enable checkout or subscription gates without explicit product-owner approval.

## Regulatory posture

We do not claim HIPAA compliance. Assess legal, contractual, and jurisdictional requirements before handling regulated health information or entering a covered-entity/business-associate relationship.

## Remaining security and launch work

Continue auditing deep-link/session handling, feedback abuse/rate limits, Auth URL configuration, profile visibility, and column-level mutation boundaries. Complete real-account export/deletion and two-account isolation tests. Review Supabase Advisor findings after each database change. Never commit `.env`, a service-role key, or a database password.
