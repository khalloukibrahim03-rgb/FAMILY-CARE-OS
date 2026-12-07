# Database

Postgres (Supabase). Everything below is applied through versioned SQL
migrations in `supabase/migrations/` — never by hand in the dashboard.

## Schema map (by migration)

| Migration | Contents |
|---|---|
| `0001_init.sql` | extensions (`pgcrypto`, `citext`), `app` schema, RLS helper functions, `updated_at` trigger |
| `0002_profiles.sql` | `profiles`, self-service policies, profile guard trigger (role/email immutable by user) |
| `0003_families.sql` | `families`, `family_members`, `family_invitations`, single-owner guard, `create_family()`, invitation RPCs |
| `0004_council.sql` | `family_posts`, `post_media`, `post_comments`, `post_reactions`, `can_view_post()` |
| `0005_care_daily.sql` | `daily_checkins` (one per UTC day), `care_requests` |
| `0006_coordination.sql` | `care_tasks`, `task_assignments`, rotation columns |
| `0007_medications.sql` | `medications`, `medication_schedules`, `medication_logs`, membership validation trigger |
| `0008_appointments_events.sql` | `appointments`, `family_events` |
| `0009_memory_vault.sql` | `family_albums`, `family_memories` |
| `0010_notifications.sql` | `notifications` (dedupe key), `notification_preferences` |
| `0011_feedback.sql` | `feedback`, `feature_requests`, `bug_reports`, `app_ratings` |
| `0012_billing_settings.sql` | `subscription_plans` (seeded Free / Family Plus / Family Premium), `subscriptions`, `payment_events`, `system_settings` (`payments_enabled = false`), `app_config` view, `handle_new_user` trigger (auto free plan) |
| `0013_storage.sql` | buckets `family-media`, `avatars`, `feedback-screenshots` + storage policies |
| `0014_audit.sql` | `audit_logs` + triggers on sensitive tables |
| `0016_member_guard.sql` | trigger: non-admins can never change their own `role`/`permissions`/`rotation_order` (privilege-escalation guard) |
| `0017_dashboard_coordination.sql` | request-claim update policy for permitted family helpers |
| `0018_request_guard.sql` | field-level care-request transition and claimant guard |
| `0019_security_hardening.sql` | notification ID guard, protected feedback admin notes, two-phase account deletion |
| `0020_family_owner_cascade.sql` | owner invariants, family deletion lock, safe owner-membership cascade |
| `0021_tenant_scope_and_notification_guards.sql` | immutable family tenant anchors and notification read-only guard |
| `0022_protect_deletion_state.sql` | server-only control of the account-deletion lock |

## RLS model

Deny-by-default everywhere. Helpers (schema `app`, all `security definer`
with locked `search_path`):

- `app.is_platform_admin()` — `profiles.app_role = 'admin'`
- `app.family_role(family_id)` — caller's role or NULL
- `app.is_family_member(family_id)` / `app.is_family_admin(family_id)`
- `app.can_view_post(post_id)` — membership + post visibility
- `app.require_family_member(family_id, user_id)` — used by validation
  triggers (assignee/responsible/transport member must belong to the family)

Visibility rules worth noting:

- `daily_checkins` are readable by the parent themself and by members whose
  `family_members.permissions->>'viewCheckins'` is true.
- `care_requests` visibility is governed by
  `permissions->>'viewRequests'`.
- `notifications` and `notification_preferences` are recipient-only; nobody
  else can read them. Notification rows are inserted only by Edge Functions
  (service role), and recipients can only change `read_at`.
- Family-scoped rows keep an immutable `family_id`; child rows are checked
  against their parent family's identity.
- Feedback (`feedback`, `feature_requests`, `bug_reports`, `app_ratings`)
  allows anonymous submissions (`user_id` NULL); platform admins can read
  all, users only their own. No family identifiers exist in feedback tables.

## Conventions

- UUID primary keys (`gen_random_uuid()`), `timestamptz` timestamps,
  `updated_at` via trigger, soft enum status columns with CHECKs.
- Denormalized `family_id` on child tables (logs, media, notifications) to
  keep RLS policies single-hop.
- Check-in uniqueness is per UTC day (generated `checkin_date` column) —
  product decides display semantics per family timezone.
- Storage paths are namespaced by family/user id:
  `family-media/{family_id}/…`, `avatars/{user_id}/…`,
  `feedback-screenshots/{user_id}/…`; storage policies mirror the same
  membership logic.

## Billing seed

`subscription_plans`: free $0; family_plus $7.99/mo or $69.99/yr;
family_premium $12.99/mo or $109.99/yr. `limits` JSONB per plan (storage,
history depth, max members) is the single configurable source used by the
app. `system_settings.payments_enabled = 'false'` until the product owner
explicitly enables monetization.
