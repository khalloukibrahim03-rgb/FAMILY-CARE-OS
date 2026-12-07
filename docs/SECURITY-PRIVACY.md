# Security & Privacy

## Principles

1. **RLS is the access boundary.** Treat every client as untrusted and enforce
   authorization in PostgreSQL policies and server-side functions.
2. **Least-privilege keys.** The app uses the Supabase publishable key only.
   Service-role keys belong only in server-side secrets.
3. **Respect and independence.** Check-ins and care requests are voluntary
   family coordination features, not surveillance or emergency monitoring.
4. **Data minimization.** Collect only information needed for the requested
   family features. Do not infer a person's health or safety from inactivity.

## Account lifecycle

- Authentication is provided by Supabase Auth.
- Session material is stored using the platform secure-storage facilities.
- Password recovery uses Supabase email templates and the configured app link.
- The authenticated `delete-account` Edge Function implements the deletion
  sequence: validate family ownership, purge private Storage objects, finalize
  eligible empty-family deletion, and delete the auth user last. It is not yet
  deployed to the hosted project, and the Settings screen is not yet wired to
  invoke it.
- If Storage cleanup fails, deletion stops and returns a retryable error;
  family rows and the auth account are retained for a safe retry.
- Data export remains a separate release-readiness requirement.

## Invitation and membership security

- Invitation tokens are generated and validated server-side.
- Invitation acceptance must match the signed-in user's invited email.
- Membership roles and ownership changes must be enforced by database
  functions and triggers, not client-side UI checks.
- Ownership transfer must preserve exactly one family owner.

## Phase 1.1 database hardening

Migration `0019_security_hardening.sql` adds:

- A claimant requirement for every `open` to `claimed` care-request transition.
- Immutable notification primary keys.
- A separate admin-only table for internal feedback notes. Existing note text is
  copied before the submitter-readable columns are dropped.
- Two-phase account deletion so Storage cleanup succeeds before database rows
  are removed.

Migration `0020_family_owner_cascade.sql` strengthens the account lifecycle:

- The family owner invariant is enforced for inserts, updates and deletes.
- Family membership identity cannot be moved between families.
- Account deletion marks an eligible empty family as `deletion_pending` while
  holding its row lock. Membership changes take the same lock, preventing a
  new member from joining after Storage has been purged.
- A family cascade can remove its owner membership, while direct removal of
  the only owner remains blocked.

Migration `0021_tenant_scope_and_notification_guards.sql` adds tenant-boundary
protections:

- Mutable family-scoped records cannot change their `family_id` after creation.
- Child records for posts, tasks, medications and memories are validated
  against their parent family's identity.
- Notification content and routing fields are server-owned; recipients may
  only mark a notification as read.

Migration `0022_protect_deletion_state.sql` makes `deletion_pending` a
server-controlled lock; family admins cannot clear it through ordinary table
updates.

Migration `0024_care_request_admin_claims.sql` preserves the documented
admin workflow: an owner/admin may assign an open request to another member
of that same family, while a regular helper may only claim for themself.

Migration `0025_audit_log_data_minimization.sql` removes full row snapshots
from new audit entries. Audit records retain the changed field names, not
medication values, message content, invitation tokens or other row data. It
also redacts any legacy snapshots if the migration is applied to a database
that already contains audit records.

Migration `0026_family_media_object_authorization.sql` aligns Storage
permissions with content visibility and ownership. Family members can read
only media attached to posts they are allowed to view; admins-only post media
stays hidden from ordinary members. Only the post author can upload media
into their post folder; the post author or a family admin can delete it.
Memory and album media are authorized
against their owning database records and creator/admin permissions. Media
object paths are bound to the family and post IDs in their metadata rows.

Migration `0027_active_membership_mutation_guards.sql` requires active
family membership for reads and mutations of family content. A person removed
from a family loses access to their former posts and can no longer edit or
delete records they previously authored or were assigned. The same rule
applies to family media mutations.

Migration `0028_invitation_membership_integrity.sql` prevents duplicate
invitations to current family members and prevents an older pending invitation
from downgrading a member who was added before they accepted it. Acceptance
locks the invitation row and uses conflict-safe insertion without replacing
an existing member's role or permissions.

Migration `0030_lock_profiles_during_account_deletion.sql` locks the profile
before Storage cleanup begins. Family access helpers treat the profile as
inactive, membership insertion is blocked, and the user cannot keep creating
family content while deletion runs. Avatar and feedback-screenshot uploads
also require an active profile, closing the remaining Storage upload race.
Direct deletion of `profiles` is revoked for client roles so the
Storage-aware Auth deletion workflow cannot be bypassed; only the trusted
Auth/service roles retain the cascade path.

The account-deletion Edge Function also removes media attached to the
departing user's authored posts, memories and albums in shared families
before profile deletion cascades remove those rows. It validates that each
object path belongs to the family recorded on its row, then purges objects
from shared-family folders individually; eligible empty owned families are
still purged by their complete private folder.

The RLS regression suite also includes
`supabase/tests/0023_rls_family_isolation.test.sql`, which exercises actual
authenticated-role reads and updates across two isolated families.

Regression tests are in `supabase/tests/0019_security_hardening.test.sql`,
`0020_family_owner_cascade.test.sql`,
`0021_tenant_scope_and_notification_guards.test.sql`,
`0023_rls_family_isolation.test.sql`,
`0024_care_request_admin_claims.test.sql`,
`0025_audit_log_data_minimization.test.sql`,
`0026_family_media_object_authorization.test.sql`,
`0027_active_membership_mutation_guards.test.sql`,
`0028_invitation_membership_integrity.test.sql`, and
`0030_lock_profiles_during_account_deletion.test.sql`. GitHub Actions runs
TypeScript/unit checks and the database migration + pgTAP suite against an
isolated local Supabase stack. The hosted project has the migrations applied;
production family data and external notification providers are not yet in use.


## Live Supabase connection and Data API grants

Migrations `0001`–`0036` are applied to the connected Supabase project.
The database currently contains the application schema and reference plan rows,
but no family/member/medication/appointment user data has been seeded.

Migrations `0031`–`0034` explicitly remove inherited anonymous/public
Data API access, grant only the operations required by the app, and keep
`app_config` as a security-invoker view. Anonymous access is limited to the
approved feedback submission path and the single `payments_enabled` setting.
The admin-only settings policy is scoped to authenticated users.

## Phase 6 reminder queue

Migrations `0035`–`0036` add a server-owned reminder queue and a five-minute
Postgres Cron processor:

- `care_reminder_jobs` has RLS enabled and intentionally has no client policy;
  anon/authenticated receive no table privileges. Only the server role and
  database-owned processor can operate it.
- Queue deduplication, bounded atomic claims, short leases, retries, and
  appointment cancellation/rescheduling safeguards prevent duplicate or stale
  delivery.
- Quiet hours use the recipient's preferences and the family's timezone.
- Queue payloads and notification metadata contain only IDs and generic
  reminder types. They do not copy medication names/doses, appointment titles,
  notes, or addresses.
- The inbox is in-app only. Push and email delivery are not active, and no
  service-role key is stored in the Cron job.
- The processor does not infer emergencies, medical adherence, or safety
  status from inactivity.

The hosted database was verified after deployment: RLS is enabled on the
reminder queue; anon and authenticated cannot read it; service_role has the
required processing privileges; the Cron job is registered every five
minutes; and a manual processor run completed without errors. The project has
no family data yet, so the queue and inbox are currently empty.

## Payments

Payments remain disabled while `PAYMENTS_ENABLED=false`. Do not enable checkout
or subscription gates without explicit product-owner approval.

## Regulatory posture

We do not claim HIPAA compliance. Assess legal, contractual, and jurisdictional
requirements before handling regulated health information or entering a
covered-entity/business-associate relationship.

## Remaining security work

This phase is not a complete security certification. Continue auditing every
RLS policy, invitation and membership function, Storage policy, audit-log path,
rate limit, account export/deletion path, and the product's multi-family
membership design. Never commit `.env` or a service-role key.
