-- 0025_audit_log_data_minimization.sql
-- Audit records should prove that a sensitive change occurred without
-- duplicating medication details, messages, invitation emails or other
-- personal content into a second long-lived table.

-- Redact legacy snapshots if this migration is ever applied after data exists.
update public.audit_logs a
set details = jsonb_build_object(
  'redacted', true,
  'field_names',
  (
    select coalesce(jsonb_agg(k order by k), '[]'::jsonb)
    from jsonb_object_keys(
      (case when jsonb_typeof(a.details -> 'before') = 'object'
        then a.details -> 'before' else '{}'::jsonb end)
      ||
      (case when jsonb_typeof(a.details -> 'after') = 'object'
        then a.details -> 'after' else '{}'::jsonb end)
    ) as keys(k)
  )
)
where a.details ? 'before' or a.details ? 'after';

create or replace function app.audit_row()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_family uuid;
  v_entity_id uuid;
  v_changed_fields jsonb;
begin
  if tg_op <> 'INSERT' then
    v_before := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    v_after := to_jsonb(new);
  end if;

  v_family := case tg_table_name
    when 'family_members' then coalesce(v_after ->> 'family_id', v_before ->> 'family_id')::uuid
    when 'family_invitations' then coalesce(v_after ->> 'family_id', v_before ->> 'family_id')::uuid
    when 'care_tasks' then coalesce(v_after ->> 'family_id', v_before ->> 'family_id')::uuid
    when 'task_assignments' then coalesce(v_after ->> 'family_id', v_before ->> 'family_id')::uuid
    when 'medications' then coalesce(v_after ->> 'family_id', v_before ->> 'family_id')::uuid
    else null
  end;

  if tg_table_name <> 'family_members' then
    v_entity_id := coalesce(v_after ->> 'id', v_before ->> 'id')::uuid;
  end if;

  select coalesce(jsonb_agg(k order by k), '[]'::jsonb)
    into v_changed_fields
  from jsonb_object_keys(v_before || v_after) as keys(k)
  where v_before -> k is distinct from v_after -> k;

  insert into public.audit_logs
    (actor_id, family_id, action, entity, entity_id, details)
  values (
    auth.uid(),
    v_family,
    lower(tg_op),
    tg_table_name,
    v_entity_id,
    jsonb_build_object('changed_fields', v_changed_fields)
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
