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

Repository migrations `0019`–`0048` add layered protections, including:

- Care-request transition and claimant validation; immutable notification identity and recipient-only read state.
- Single-owner invariants, safe family deletion locking, immutable family tenant anchors, and active-membership checks.
- Parent/child family consistency for family-scoped records and media authorization tied to the owning records.
- Private memory photo/video/audio Storage uploads with per-media MIME/size limits; family-memory updates/deletes require active membership, and family identity, creator, media type and linked object path are guarded against tampering.
- Family Council uploads are bound to a `post_media` metadata row before Storage upload; MIME type must match the declared media type, with server-enforced image/video/audio size limits and a six-attachment cap.
- Audit data minimization: audit entries retain changed field names rather than full row snapshots or sensitive content.
- Server-only reminder queue with RLS enabled and no client-role access.
- Authenticated account lifecycle RPC guards, fixed search paths, and explicit execution grants.
- Relocation of `citext` into the `extensions` schema and refreshed invitation function references.
- Migration `0040` removes redundant/unsafe settings policies and duplicate index state; `0041` adds the platform-admin authorization RPC; `0042` hardens feedback ownership and applies a combined authenticated-user rate limit; `0043` adds private memory-media upload policy; `0044` adds aggregate-only admin metrics; `0045` bounds memory video/audio media; `0046` enforces memory tenant integrity; `0047` binds Council uploads to metadata and upload limits; `0048` adds a server-mediated anonymous feedback quota keyed by an HMAC IP hash.

The hosted Supabase project currently records migrations `0001`–`0039` (migration `0023` is intentionally absent). Repository migrations `0040`–`0048` are newer and have passed the staged local rehearsal, but have **not** been applied to the hosted project. Do not treat the hosted database as aligned with the latest repository schema until the reviewed backup, dry-run, ordered apply and post-apply verification are completed.

## Automated tests

The repository includes pgTAP regression tests for family isolation, membership integrity, Storage authorization, notification/reminder protections, data grants, and account lifecycle RPC permissions. GitHub Actions runs the database suite on relevant pull requests and pushes to `main`.

Passing automated tests apply to the exact commit and test environment. They do not replace real-account end-to-end tests, production configuration checks, or a full tenant-isolation review.

## Supabase findings that remain visible

The Supabase security advisor has reported authenticated-callable `SECURITY DEFINER` RPCs including `create_family`, `create_invitation`, `accept_invitation`, and `revoke_invitation`. These workflows require explicit authentication/input checks, fixed search paths, narrowly scoped grants and review of their function bodies whenever changed. Do not describe the security scan as warning-free without a fresh advisor result.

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

- Authenticated feedback, feature requests and bug reports require `user_id = auth.uid()` and are rate-limited together to 10 submissions per rolling 24 hours per user by migration `0042`.
- Anonymous feedback is supported only through the dedicated `submit-anonymous-feedback` Edge Function; direct anonymous table inserts remain denied. Migration `0048` adds an atomic quota of five requests per HMAC IP hash per fixed 24-hour window. The function uses a server-side HMAC key and service-role client; never expose either credential to the app.
- Migration `0048` deliberately permits a service-role insert with a null user ID after the Edge Function has consumed quota. This leaves a documented service-role bypass risk if a privileged credential is misused; service-role credentials must remain server-side and must never be read, copied into client configuration, or committed.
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

Verify deep-link/session handling and memory-media playback on real devices; continue auditing Auth URL configuration, profile visibility, and remaining column-level mutation boundaries. Complete real-account export/deletion and two-account isolation tests. Review Supabase Advisor findings after each database change. Never commit `.env`, a service-role key, or a database password.
