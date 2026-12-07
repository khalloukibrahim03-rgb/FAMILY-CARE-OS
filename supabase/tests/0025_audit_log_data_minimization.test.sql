begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0250000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'audit-minimal@example.invalid',
  '', now(), now(), now()
);

insert into public.families (id, name)
values ('a0250000-0000-4000-8000-000000000010', 'Audit minimization test');

insert into public.family_members (family_id, user_id, role)
values (
  'a0250000-0000-4000-8000-000000000010',
  'a0250000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.medications (id, family_id, name, dosage, created_by)
values (
  'a0250000-0000-4000-8000-000000000100',
  'a0250000-0000-4000-8000-000000000010',
  'Test medication', 'INITIAL-SECRET-DOSAGE',
  'a0250000-0000-4000-8000-000000000001'
);

update public.medications
set dosage = 'UPDATED-SECRET-DOSAGE'
where id = 'a0250000-0000-4000-8000-000000000100';

select ok(
  not (
    select details::text like '%UPDATED-SECRET-DOSAGE%'
    from public.audit_logs
    where entity = 'medications'
      and entity_id = 'a0250000-0000-4000-8000-000000000100'
    order by id desc limit 1
  ),
  'audit records do not copy sensitive medication values'
);

select ok(
  (
    select details ? 'changed_fields'
       and not (details ? 'before')
       and not (details ? 'after')
    from public.audit_logs
    where entity = 'medications'
      and entity_id = 'a0250000-0000-4000-8000-000000000100'
    order by id desc limit 1
  ),
  'audit records retain changed field names without row snapshots'
);

select ok(
  (
    select details -> 'changed_fields' ? 'dosage'
    from public.audit_logs
    where entity = 'medications'
      and entity_id = 'a0250000-0000-4000-8000-000000000100'
    order by id desc limit 1
  ),
  'audit records still identify which field changed'
);

select * from finish();
rollback;
