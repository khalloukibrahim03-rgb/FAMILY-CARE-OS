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
- The authenticated `export-account` Edge Function is deployed with JWT verification enabled. It exports authorized user-visible structured data and media object paths in stable pages (with an explicit per-table safety ceiling). It does **not** currently package the binary image/video/audio files.
- The `submit-anonymous-feedback` Edge Function is deployed with JWT verification disabled by design; it bounds and validates request bodies, consumes a service-role-only IP-hash quota, and only then inserts anonymous feedback.
- Account deletion requires the family owner to resolve ownership/transfer requirements first. Test deletion only with a disposable account and isolated test Storage objects.
- Real signed-in end-to-end validation of export, deletion, and two-account invitation flows remains a launch-readiness task.

## Invitation and membership security

- Invitation tokens are generated and validated server-side; token hashes are stored rather than raw tokens.
- Invitation acceptance must match the signed-in user's invited email.
- Membership roles and ownership changes are enforced by database functions and triggers, not client-side UI checks.
- Ownership transfer preserves exactly one family owner.

## Database hardening

Repository migrations `0019`–`0063` add layered protections, including:

- Care-request transition and claimant validation; immutable notification identity and recipient-only read state.
- Single-owner invariants, safe family deletion locking, immutable family tenant anchors, and active-membership checks.
- Parent/child family consistency for family-scoped records and media authorization tied to the owning records.
- Private memory photo/video/audio Storage uploads with per-media MIME/size limits; family-memory updates/deletes require active membership, and family identity, creator, media type and linked object path are guarded against tampering.
- Family Council uploads are bound to a `post_media` metadata row before Storage upload; MIME type must match the declared media type, with server-enforced image/video/audio size limits and a six-attachment cap.
- Audit data minimization: audit entries retain changed field names rather than full row snapshots or sensitive content.
- Server-only reminder queue with RLS enabled and no client-role access.
- Authenticated account lifecycle RPC guards, fixed search paths, and explicit execution grants.
- Relocation of `citext` into the `extensions` schema and refreshed invitation function references.
- Atomic task creation/completion, tenant-safe task assignments, medication/schedule creation and validation, and appointment assignee mutation limits.
- Atomic Council reactions, server-authoritative check-in/resolution timestamps, and active-membership checks for family-media deletion.
- Revalidation of reminder source records immediately before delivery, plus RLS JWT-helper init-plan optimization.
- Anonymous feedback is accepted only through the service-role Edge Function after an IP-hash rate limit; direct anon/authenticated table inserts remain denied. Request bodies are capped at 24 KiB, and migration `0062` schedules deletion of stale IP hashes after 30 days.

The hosted Supabase migration ledger currently matches all 63 checked-in migrations: `0001`–`0063` except `0023`, plus `0065`. `0023` is intentionally absent; `0064` is a pgTAP isolation test, not a migration. The database has 33 public tables and all 33 have RLS enabled. This ledger reconciliation does not replace ongoing schema-drift, backup/restore, and real-account testing.

## Automated tests

The repository includes pgTAP regression tests for family isolation, membership integrity, Storage authorization, notification/reminder protections, data grants, and account lifecycle RPC permissions. GitHub Actions runs the database suite on relevant pull requests and pushes to `main`.

Passing automated tests apply to the exact commit and test environment. They do not replace real-account end-to-end tests, production configuration checks, or a full tenant-isolation review.

## Supabase findings that remain visible

The live Supabase security advisor currently reports 10 authenticated-callable `SECURITY DEFINER` RPCs. They are intentional application entry points for family, invitation, task, medication, Council-reaction, and platform-admin flows. Live grant inspection confirmed that anon cannot execute these RPCs; authenticated execution is deliberate, with fixed search paths and in-function authentication, membership, or platform-admin checks. Keep their pgTAP permission/body tests and re-review each function whenever changed. Two informational RLS-without-policy findings are for the server-only `anonymous_feedback_rate_limits` and `care_reminder_jobs` tables; both intentionally have no client-role access.

## Notifications and reminders

- The in-app inbox is designed to read only the signed-in recipient's notifications.
- Medication reminders are replenished for the next seven days; appointment reminders are queued at 24 hours and 2 hours.
- The server-owned `care_reminder_jobs` queue uses deduplication, bounded atomic claims, leases, retries/backoff, and cancellation safeguards.
- Postgres Cron invokes the processor every five minutes.
- Quiet hours use recipient preferences and the family's timezone.
- Queue payloads contain IDs and generic reminder types, not medication names/doses, appointment titles, notes, or addresses.
- Delivery is in-app only. Push and email delivery are not active.
- The processor does not infer emergencies, adherence, or safety status from inactivity.

## Feedback privacy and abuse controls

- Current general feedback, feature requests, bug reports and ratings are authenticated submissions. The app API supplies the signed-in user ID; RLS and database-side rate limiting are the enforcement boundary.
- Migration `0042` rejects direct anonymous inserts and requires authenticated submissions to match `auth.uid()`.
- Migration `0048` adds a separate anonymous path through `submit-anonymous-feedback`, with server-side field validation and a five-per-IP-hash/24-hour limit. The Edge Function uses the service-role key only server-side; the client cannot call the rate-limit table or RPC.
- Request bodies are bounded to 24 KiB before JSON parsing. IP hashes are retained for no more than 30 days by the scheduled cleanup migration `0062`.
- Direct anon/authenticated inserts into feedback tables remain denied. Do not weaken those table policies.
- Bug reports must not attach family content, medication details, photos or other private records automatically.

## Platform administration metrics

- The admin dashboard obtains platform totals through the `get_admin_metrics` database RPC.
- The RPC returns aggregate counts only (users, families, active subscriptions, and paid subscriptions); it does not expose user, family, or subscription records.
- The function checks platform-admin status inside the database and is executable only by authenticated users. Table-level RLS remains the access boundary for detailed review queues.
- Do not expand this endpoint to return personal or family-level data without a separate authorization and privacy review.

## Payments

Payments remain disabled while `PAYMENTS_ENABLED=false`. Do not enable checkout or subscription gates without explicit product-owner approval.

## Regulatory posture

We do not claim HIPAA compliance. Assess legal, contractual, and jurisdictional requirements before handling regulated health information or entering a covered-entity/business-associate relationship.

## Remaining security and launch work

- Enable Supabase Auth leaked-password protection in the project Auth security settings; the live advisor currently reports it disabled. This is a dashboard-level Auth setting, not a SQL migration.
- Supabase Auth leaked-password protection is still disabled and should be enabled before public launch.
- The hosted migration ledger matches all checked-in migrations through `0065`; do not replay them. A disposable upgrade rehearsal from the historical `0039` baseline and verified backup/restore evidence remain useful release checks, but they are not prerequisites for schema-ledger alignment.
- Re-run Supabase security/performance advisors after database changes. The reminder queue and anonymous-feedback quota table intentionally have RLS enabled with no client policies and no anon/authenticated table privileges.
- Re-run the Supabase security/performance advisors after the migration batch. The reminder queue intentionally has RLS enabled with no client policies and no anon/authenticated table privileges; it is service-role-only.
- Verify deep-link/session handling and memory-media playback on real devices; complete real-account export/deletion and two-family isolation tests.
- Review Supabase Advisor findings after each database change. Never commit `.env`, a service-role key, or a database password.
