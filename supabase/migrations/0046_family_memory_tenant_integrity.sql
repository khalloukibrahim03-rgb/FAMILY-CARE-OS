-- 0046_family_memory_tenant_integrity.sql
-- Keep private family memories and albums inside the tenant that owns them.
-- A former member must not retain update/delete access through created_by alone.

drop policy if exists albums_update on public.family_albums;
create policy albums_update
  on public.family_albums
  for update
  using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  )
  with check (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists albums_delete on public.family_albums;
create policy albums_delete
  on public.family_albums
  for delete
  using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists memories_update on public.family_memories;
create policy memories_update
  on public.family_memories
  for update
  using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  )
  with check (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists memories_delete on public.family_memories;
create policy memories_delete
  on public.family_memories
  for delete
  using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

create or replace function app.guard_family_media_tenant_fields()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'UPDATE' and (
    new.family_id is distinct from old.family_id
    or new.created_by is distinct from old.created_by
  ) then
    raise exception using
      errcode = '42501',
      message = 'family_media_tenant_immutable';
  end if;

  if tg_table_name = 'family_memories' then
    if tg_op = 'UPDATE' and new.media_type is distinct from old.media_type then
      raise exception using
        errcode = '42501',
        message = 'family_memory_media_type_immutable';
    end if;

    if tg_op = 'UPDATE' and old.storage_path is not null
      and new.storage_path is distinct from old.storage_path then
      raise exception using
        errcode = '42501',
        message = 'family_memory_storage_path_immutable';
    end if;

    if new.media_type = 'note' and new.storage_path is not null then
      raise exception using
        errcode = '42501',
        message = 'family_memory_storage_path_invalid';
    end if;

    if new.storage_path is not null
      and new.storage_path not like
        new.family_id::text || '/memories/' || new.id::text || '.%' then
      raise exception using
        errcode = '42501',
        message = 'family_memory_storage_path_invalid';
    end if;

    if new.album_id is not null and not exists (
      select 1
      from public.family_albums a
      where a.id = new.album_id
        and a.family_id = new.family_id
    ) then
      raise exception using
        errcode = '42501',
        message = 'family_memory_album_mismatch';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function app.guard_family_media_tenant_fields() from public, anon, authenticated;

drop trigger if exists family_albums_tenant_guard on public.family_albums;
create trigger family_albums_tenant_guard
  before insert or update on public.family_albums
  for each row execute function app.guard_family_media_tenant_fields();

drop trigger if exists family_memories_tenant_guard on public.family_memories;
create trigger family_memories_tenant_guard
  before insert or update on public.family_memories
  for each row execute function app.guard_family_media_tenant_fields();
