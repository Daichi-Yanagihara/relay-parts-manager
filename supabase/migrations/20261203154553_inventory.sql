begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  user_id text not null unique,
  display_name text not null,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
create policy own_profile_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy own_profile_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.models (
  id bigint generated always as identity primary key,
  model_code text not null unique check (char_length(model_code) between 1 and 40),
  model_name text not null,
  purpose text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.models enable row level security;
revoke all on public.models from public, anon, authenticated;
grant select, insert, update, delete on public.models to authenticated;
grant usage on sequence public.models_id_seq to authenticated;
create policy shared_models on public.models to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create table public.units (
  id bigint generated always as identity primary key,
  unit_code text not null unique check (char_length(unit_code) between 1 and 40),
  unit_name text not null,
  model_number text not null,
  unit_type text not null,
  summary text,
  specifications text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.units enable row level security;
revoke all on public.units from public, anon, authenticated;
grant select, insert, update, delete on public.units to authenticated;
grant usage on sequence public.units_id_seq to authenticated;
create policy shared_units on public.units to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create table public.parts (
  id bigint generated always as identity primary key,
  part_code text not null unique check (char_length(part_code) between 1 and 40),
  part_name text not null,
  part_number text,
  category text not null,
  subcategory text,
  manufacturer text,
  unit_price numeric(12,2) check (unit_price >= 0),
  unit text,
  lead_time_days integer check (lead_time_days >= 0),
  specifications text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.parts enable row level security;
revoke all on public.parts from public, anon, authenticated;
grant select, insert, update, delete on public.parts to authenticated;
grant usage on sequence public.parts_id_seq to authenticated;
create policy shared_parts on public.parts to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create table public.model_units (
  id bigint generated always as identity primary key,
  model_id bigint not null references public.models(id) on delete restrict,
  unit_id bigint not null references public.units(id) on delete restrict,
  quantity integer not null check (quantity >= 1),
  unique (model_id,unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.model_units enable row level security;
revoke all on public.model_units from public, anon, authenticated;
grant select, insert, update, delete on public.model_units to authenticated;
grant usage on sequence public.model_units_id_seq to authenticated;
create policy shared_model_units on public.model_units to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create table public.unit_parts (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.units(id) on delete restrict,
  part_id bigint not null references public.parts(id) on delete restrict,
  quantity integer not null check (quantity >= 1),
  unique (unit_id,part_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.unit_parts enable row level security;
revoke all on public.unit_parts from public, anon, authenticated;
grant select, insert, update, delete on public.unit_parts to authenticated;
grant usage on sequence public.unit_parts_id_seq to authenticated;
create policy shared_unit_parts on public.unit_parts to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create table public.unit_files (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.units(id) on delete restrict,
  file_name text not null,
  file_path text not null unique,
  file_type text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.unit_files enable row level security;
revoke all on public.unit_files from public, anon, authenticated;
grant select, insert, update, delete on public.unit_files to authenticated;
grant usage on sequence public.unit_files_id_seq to authenticated;
create policy shared_unit_files on public.unit_files to authenticated
  using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false))
  with check (not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false));

create index model_units_unit_idx on public.model_units(unit_id, model_id);
create index unit_parts_part_idx on public.unit_parts(part_id, unit_id);
create index unit_files_unit_idx on public.unit_files(unit_id);
create index models_created_idx on public.models(created_at);
create index units_updated_idx on public.units(updated_at);
create index parts_updated_idx on public.parts(updated_at);

create function public.stamp_update() returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create function public.stamp_profile() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger stamp_profile before update on public.profiles for each row execute function public.stamp_profile();
create trigger stamp_models before update on public.models for each row execute function public.stamp_update();
create trigger stamp_units before update on public.units for each row execute function public.stamp_update();
create trigger stamp_parts before update on public.parts for each row execute function public.stamp_update();
create trigger stamp_model_units before update on public.model_units for each row execute function public.stamp_update();
create trigger stamp_unit_parts before update on public.unit_parts for each row execute function public.stamp_update();
create trigger stamp_unit_files before update on public.unit_files for each row execute function public.stamp_update();

-- A missing membership argument leaves memberships intact. Editing one membership preserves all others.
create function public.save_unit(target bigint, fields jsonb, original_model bigint, selected_model bigint)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  value public.units := jsonb_populate_record(null::public.units, fields);
  saved_id bigint;
  old_quantity integer;
begin
  if target is null then
    insert into public.units(unit_code, unit_name, model_number, unit_type, summary, specifications)
      values(value.unit_code, value.unit_name, value.model_number, value.unit_type, value.summary, value.specifications)
      returning id into saved_id;
  else
    update public.units as u
      set unit_code = case when fields ? 'unit_code' then value.unit_code else u.unit_code end,
          unit_name = case when fields ? 'unit_name' then value.unit_name else u.unit_name end,
          model_number = case when fields ? 'model_number' then value.model_number else u.model_number end,
          unit_type = case when fields ? 'unit_type' then value.unit_type else u.unit_type end,
          summary = case when fields ? 'summary' then value.summary else u.summary end,
          specifications = case when fields ? 'specifications' then value.specifications else u.specifications end
      where u.id = target returning u.id into saved_id;
    if saved_id is null then raise exception using errcode = 'P0002', message = 'unit missing'; end if;
  end if;
  if original_model is distinct from selected_model then
    if original_model is not null then
      delete from public.model_units where unit_id = saved_id and model_id = original_model returning quantity into old_quantity;
      if not found then raise exception using errcode = '40001', message = 'membership changed'; end if;
    end if;
    if selected_model is not null then
      insert into public.model_units(model_id, unit_id, quantity) values (selected_model,saved_id,coalesce(old_quantity,1))
        on conflict (model_id, unit_id) do nothing;
    end if;
  end if;
  return saved_id;
end;
$$;

-- All HTTP composition writes lock the parent before reading or changing its rows.
create function public.save_unit_parts(target bigint, expected jsonb, items jsonb, operation text)
returns void language plpgsql security invoker set search_path = '' as $$
declare current_items jsonb;
begin
  perform id from public.units where id = target for update;
  if not found then raise exception using errcode = 'P0002', message = 'unit missing'; end if;
  if operation = 'replace' then
    select coalesce(jsonb_agg(jsonb_build_object('part_id', part_id, 'quantity', quantity) order by part_id), '[]')
      into current_items from public.unit_parts where unit_id = target;
    if current_items is distinct from expected then raise exception using errcode = '40001', message = 'composition changed'; end if;
    delete from public.unit_parts where unit_id = target
      and part_id not in (select part_id from jsonb_to_recordset(items) as i(part_id bigint));
    insert into public.unit_parts(unit_id,part_id,quantity)
      select target,part_id,quantity from jsonb_to_recordset(items) as i(part_id bigint,quantity integer)
      on conflict (unit_id,part_id) do update set quantity = excluded.quantity where unit_parts.quantity <> excluded.quantity;
  elsif operation = 'insert' then
    insert into public.unit_parts(unit_id,part_id,quantity)
      select target,part_id,quantity from jsonb_to_recordset(items) as i(part_id bigint,quantity integer);
  elsif operation = 'update' then
    update public.unit_parts as u set quantity = i.quantity
      from jsonb_to_recordset(items) as i(part_id bigint,quantity integer)
      where u.unit_id = target and u.part_id = i.part_id;
    if not found then raise exception using errcode = 'P0002', message = 'link missing'; end if;
  elsif operation = 'delete' then
    delete from public.unit_parts as u using jsonb_to_recordset(items) as i(part_id bigint)
      where u.unit_id = target and u.part_id = i.part_id;
    if not found then raise exception using errcode = 'P0002', message = 'link missing'; end if;
  else
    raise exception using errcode = '22023', message = 'invalid operation';
  end if;
end;
$$;
revoke all on function public.save_unit(bigint,jsonb,bigint,bigint), public.save_unit_parts(bigint,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.save_unit(bigint,jsonb,bigint,bigint), public.save_unit_parts(bigint,jsonb,jsonb,text) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('unit-documents','unit-documents', false, 4194304, array['application/pdf']);
create policy document_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'unit-documents' and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy document_read on storage.objects for select to authenticated
  using (bucket_id = 'unit-documents' and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy unreferenced_document_delete on storage.objects for delete to authenticated
  using (bucket_id = 'unit-documents' and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and not exists (select 1 from public.unit_files where file_path = storage.objects.name));
commit;
