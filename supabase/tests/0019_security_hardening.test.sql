begin;
select * from no_plan();

select hasnt_column('public', 'feature_requests', 'admin_notes',
  'feedback submitters cannot read feature-request admin notes');
select hasnt_column('public', 'bug_reports', 'admin_notes',
  'feedback submitters cannot read bug-report admin notes');
select has_table('public', 'feedback_admin_notes',
  'internal feedback notes have a dedicated table');
select has_trigger('public', 'care_requests', 'care_requests_claimant_guard',
  'care request claims require a claimant');
select has_trigger('public', 'notifications', 'notifications_id_immutable',
  'notification primary keys are immutable');
select has_function('public', 'finalize_account_deletion', array['uuid'],
  'account deletion has a separate finalization step');
select ok(
  not has_function_privilege('authenticated', 'public.prepare_account_deletion(uuid)', 'EXECUTE'),
  'authenticated clients cannot prepare account deletion'
);
select ok(
  not has_function_privilege('authenticated', 'public.finalize_account_deletion(uuid)', 'EXECUTE'),
  'authenticated clients cannot finalize account deletion'
);

select * from finish();
rollback;
