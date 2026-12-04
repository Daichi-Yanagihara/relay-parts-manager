create sequence inventory_private.signup_user_id_seq
  as integer minvalue 1 maxvalue 9999999 no cycle;

revoke all on sequence inventory_private.signup_user_id_seq from public, anon, authenticated;

create or replace function inventory_private.create_auth_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  issued_id text;
begin
  if coalesce(new.is_anonymous, false)
     or exists (select 1 from public.profiles where id = new.id) then
    return new;
  end if;

  loop
    issued_id := 'u' || lpad(nextval('inventory_private.signup_user_id_seq')::text, 7, '0');
    insert into public.profiles (id, user_id, display_name)
    values (
      new.id,
      issued_id,
      coalesce(nullif(left(btrim(new.raw_user_meta_data->>'display_name'), 80), ''), 'ユーザー')
    )
    on conflict (user_id) do nothing;
    exit when found;
  end loop;
  return new;
end;
$$;
