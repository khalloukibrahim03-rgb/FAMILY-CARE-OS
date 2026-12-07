-- 0031_data_api_grants.sql
-- Supabase changed the default for new projects: public tables are no longer
-- automatically exposed through the Data API. Grant only the operations the
-- client needs; RLS remains the row-level authorization boundary.
--
-- IMPORTANT: no grants to anon for family, profile, care, medication, or
-- notification data. Anonymous submissions are limited to feedback forms.

grant usage on schema public to anon, authenticated, service_role;

-- Supabase's local/legacy default ACLs may grant access through PUBLIC. Remove
-- inherited access first, then explicitly add only the documented exceptions.
revoke all on all tables in schema public from public, anon;
revoke all on all sequences in schema public from public, anon;
revoke all on all functions in schema public from public, anon, authenticated;

-- Internal authorization helpers are not part of the exposed Data API schema.
revoke all on schema app from public, anon;
grant usage on schema app to authenticated, service_role;
revoke execute on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;

-- Trusted server-side operations.
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- User profiles: no direct profile deletion; the account-deletion workflow
-- and Supabase Auth's internal role are the only deletion paths.
grant select, insert, update on public.profiles to authenticated;

-- Family and coordination data. RLS policies enforce active membership,
-- role, ownership, and per-family permissions for every operation.
grant select, update, delete on public.families to authenticated;
grant select, insert, update, delete on public.family_members to authenticated;
grant select, update on public.family_invitations to authenticated;

grant select, insert, update, delete on public.family_posts to authenticated;
grant select, insert, delete on public.post_media to authenticated;
grant select, insert, update, delete on public.post_comments to authenticated;
grant select, insert, delete on public.post_reactions to authenticated;

grant select, insert, delete on public.daily_checkins to authenticated;
grant select, insert, update, delete on public.care_requests to authenticated;
grant select, insert, update, delete on public.care_tasks to authenticated;
grant select, insert, update, delete on public.task_assignments to authenticated;

-- Medication and appointment records are family-entered; this app does not
-- prescribe medication or alter clinician instructions.
grant select, insert, update, delete on public.medications to authenticated;
grant select, insert, update, delete on public.medication_schedules to authenticated;
grant select, insert, update, delete on public.medication_logs to authenticated;
grant select, insert, update, delete on public.appointments to authenticated;
grant select, insert, update, delete on public.family_events to authenticated;

-- Private family memories and media metadata.
grant select, insert, update, delete on public.family_albums to authenticated;
grant select, insert, update, delete on public.family_memories to authenticated;

-- Server-created notifications: clients can read and mark as read only.
grant select, update on public.notifications to authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

-- Feedback: allow anonymous submissions, but never anonymous reads.
grant insert, select on public.feedback to authenticated;
grant insert, select, update, delete on public.feature_requests to authenticated;
grant insert, select, update, delete on public.bug_reports to authenticated;
grant insert, select on public.app_ratings to authenticated;
grant insert on public.feedback, public.feature_requests, public.bug_reports to anon;

-- Public catalogue/config is deliberately read-only and contains no family
-- or personal data. The app_config view exposes only payments_enabled.
grant select on public.subscription_plans to anon, authenticated;
grant select on public.app_config to anon, authenticated;

-- Billing, platform configuration, and audit records remain read-only to
-- clients, with their existing RLS policies limiting rows to the owner/admin.
grant select on public.subscriptions to authenticated;
grant select on public.payment_events to authenticated;
grant select, update on public.system_settings to authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert, update, delete on public.feedback_admin_notes to authenticated;

-- Lock down the known public SECURITY DEFINER RPC surface. Trigger functions
-- remain executable by their owning role when fired by their triggers.
revoke all on function public.create_family(text, text) from public, anon;
revoke all on function public.create_invitation(uuid, citext, public.family_member_role) from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.revoke_invitation(uuid) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.create_invitation(uuid, citext, public.family_member_role) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
revoke all on function public.finalize_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
grant execute on function public.finalize_account_deletion(uuid) to service_role;
