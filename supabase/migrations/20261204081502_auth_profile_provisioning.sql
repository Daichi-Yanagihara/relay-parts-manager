create schema if not exists inventory_private;

-- The trigger runs with the migration owner's privileges. It is not a Data API endpoint.
create function inventory_private.create_auth_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(new.is_anonymous, false) then
    insert into public.profiles (id, user_id, display_name)
    values (
      new.id,
      'usr_' || replace(new.id::text, '-', ''),
      coalesce(nullif(left(btrim(new.raw_user_meta_data->>'display_name'), 80), ''), 'ユーザー')
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function inventory_private.create_auth_profile() from public, anon, authenticated;

create trigger create_inventory_auth_profile
after insert or update of is_anonymous on auth.users
for each row execute function inventory_private.create_auth_profile();

-- Accounts created before this migration receive an ID only if they have no profile.
insert into public.profiles (id, user_id, display_name)
select
  u.id,
  'usr_' || replace(u.id::text, '-', ''),
  coalesce(nullif(left(btrim(u.raw_user_meta_data->>'display_name'), 80), ''), 'ユーザー')
from auth.users u
where not coalesce(u.is_anonymous, false)
  and not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;
