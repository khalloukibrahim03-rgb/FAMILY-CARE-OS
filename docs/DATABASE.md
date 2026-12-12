# Database

Postgres (Supabase). Everything is applied through versioned SQL migrations in `supabase/migrations/`; never make undocumented schema changes through the dashboard.

## Hosted baseline

The connected project `nazpagmkoayxpuiqdsov` records live migrations through `0066`. `supabase/tests/0064_two_family_cross_write_isolation.test.sql` is a pgTAP test, not a migration. The checked-in `main` tree contains 0065 but is missing the source for live migration 0066 (`family_posts_author_select_returning`). The hosted ledger uses timestamp version IDs while repository filenames use four-digit prefixes; this mapping is not yet reconciled. **Do not run `supabase db push` against the hosted project until both discrepancies are resolved.** Deployed Edge Functions: `delete-account` and `export-account` (JWT verification enabled), and `submit-anonymous-feedback` (JWT verification disabled; server-side request validation and rate limiting).

## Schema map (by migration)

| Migration | Contents |
|---|---|
| `0001_init.sql` | extensions, `app` schema, RLS helpers, timestamp trigger |
| `0002_profiles.sql` | profiles, self-service policies, profile guards |
| `0003_families.sql` | families, members, invitations, owner guard, family/invitation RPCs |
| `0004_council.sql` | family posts, media, comments, reactions |
| `0005_care_daily.sql` | daily check-ins and care requests |
| `0006_coordination.sql` | care tasks, assignments, rotation |
| `0007_medications.sql` | medications, schedules, logs |
| `0008_appointments_events.sql` | appointments and family events |
| `0009_memory_vault.sql` | family albums and memories |
| `0010_notifications.sql` | notifications and notification preferences |
| `0011_feedback.sql` | feedback, feature requests, bug reports, ratings |
| `0012_billing_settings.sql` | subscription plans, subscriptions, payment events, system settings, app config; payments disabled |
| `0013_storage.sql` | family media, avatars, feedback screenshot buckets and policies |
| `0014_audit.sql` | audit logs and sensitive-table triggers |
| `0015_server_functions.sql` | server-side helper functions |
| `0016_member_guard.sql` | member role/permission/rotation privilege guard |
| `0017_dashboard_coordination.sql` | permitted helper care-request claims |
| `0018_request_guard.sql` | care-request transition and claimant validation |
| `0019_security_hardening.sql` | notification identity guard, protected feedback notes, two-phase deletion |
| `0020_family_owner_cascade.sql` | owner invariants and safe family deletion locking |
| `0021_tenant_scope_and_notification_guards.sql` | tenant anchors, child-record consistency, notification mutation guards |
| `0022_protect_deletion_state.sql` | server-only deletion-state lock |
| `0024_care_request_admin_claims.sql` | safe admin assignment of open care requests |
| `0025_audit_log_data_minimization.sql` | remove sensitive row snapshots from audit records |
| `0026_family_media_object_authorization.sql` | Storage object authorization tied to parent records and visibility |
| `0027_active_membership_mutation_guards.sql` | revoke former members' access and mutations |
| `0028_invitation_membership_integrity.sql` | duplicate invitation and role-downgrade protections |
| `0029_family_membership_update_guard.sql` | family membership identity/update guard |
| `0030_lock_profiles_during_account_deletion.sql` | lock profile and uploads during deletion |
| `0031_data_api_grants.sql` | explicit least-privilege Data API grants |
| `0032_public_config_view_rls.sql` | secure app config view access |
| `0033_public_config_base_table_grant.sql` | base table privileges for config view |
| `0034_scope_admin_settings_policy.sql` | admin-only settings policy |
| `0035_smart_reminder_queue.sql` | server-owned reminder queue |
| `0036_reminder_processor_and_cron.sql` | queue processor, retries, dedupe, scheduled Cron |
| `0037_account_lifecycle_rpc_guards.sql` | auth/input checks and execution grants for family/invitation RPCs |
| `0038_move_citext_to_extensions.sql` | move citext extension out of public schema |
| `0039_refresh_invitation_citext_reference.sql` | refresh invitation acceptance function after extension move |
| `0040_security_advisor_cleanup.sql` | remove redundant index and normalize system-settings policies |
| `0041_admin_authorization_rpc.sql` | protected platform-admin authorization RPC |
| `0042_feedback_rate_limit.sql` | authenticated feedback rate limits |
| `0043_memory_media_upload_policy.sql` | private memory media upload policy |
| `0044_admin_platform_metrics.sql` | protected aggregate admin metrics |
| `0045_memory_media_video_audio.sql` | private memory video/audio support |
| `0046_family_memory_tenant_integrity.sql` | family-memory tenant and metadata guards |
| `0047_council_media_upload_limits.sql` | Council media MIME, size and count limits |
| `0048_secure_anonymous_feedback.sql` | private IP-hash quota and anonymous-feedback server path |
| `0049_require_invitation_email_match.sql` | bind invitation acceptance to the invited email |
| `0050_atomic_task_creation.sql` | atomically create tasks and assignments |
| `0051_atomic_task_completion.sql` | atomically complete assignments and recurring tasks |
| `0052_task_assignment_tenant_guard.sql` | enforce task-assignment tenant boundaries |
| `0053_atomic_medication_creation_and_tenant_guards.sql` | atomic medication/schedule creation and tenant guards |
| `0054_appointment_assignee_update_scope.sql` | restrict appointment assignee updates |
| `0055_atomic_council_reactions.sql` | atomic reaction toggles |
| `0056_daily_checkin_timestamp_integrity.sql` | server-authoritative check-in timestamps |
| `0057_care_request_resolution_timestamp.sql` | server-authoritative care-request resolution timestamps |
| `0058_family_media_delete_membership_scope.sql` | active-membership guard for family-media deletion |
| `0059_rls_initplan_optimization.sql` | optimize JWT helper evaluation in RLS policies |
| `0060_validate_reminder_source_before_delivery.sql` | revalidate reminder source before delivery |
| `0061_restore_council_media_delete_membership_scope.sql` | restore Council media deletion membership scope |
| `0062_anonymous_feedback_rate_limit_retention.sql` | remove stale anonymous IP hashes after 30 days |
| `0063_medication_dose_idempotency.sql` | prevent duplicate scheduled-dose confirmations |
| `0065_public_anonymous_feedback_rate_limit_rpc.sql` | expose a service-role-only PostgREST bridge for anonymous-feedback rate limiting |
| `0066` (live only; source missing from current main) | `family_posts_author_select_returning`; current live policy lets authors select their own post rows as well as rows visible through `app.can_view_post` |

`0064` is the two-family cross-write isolation pgTAP test, not a schema migration.

## RLS model

All exposed public tables have RLS enabled. Policies combine role checks with family/record ownership predicates; `TO authenticated` alone is not considered authorization. Privileged functions use explicit authentication checks and locked search paths.

Important visibility rules:

- Check-ins are visible to the parent and members granted the relevant permission.
- Care requests are scoped by family permissions.
- Notifications and preferences are recipient-only; recipients can update read state only.
- Family-scoped records cannot be moved across family boundaries.
- Feedback submissions may be anonymous; platform admins can review them, and ordinary users can see only their own submissions.
- The reminder queue is not accessible to anon/authenticated client roles.

## Storage

Paths are namespaced by family or user ID: `family-media/{family_id}/…`, `avatars/{user_id}/…`, and `feedback-screenshots/{user_id}/…`. Storage policies validate membership, record visibility, and ownership.

## Billing seed

Plans and subscription tables exist. `system_settings.payments_enabled = false`; checkout and subscription enforcement are not active. Do not enable payments without explicit product-owner approval.

## Testing

Database regression tests live in `supabase/tests/` and run against an isolated local Supabase stack through GitHub Actions. Never run reset/seed/test commands against the hosted production project.
