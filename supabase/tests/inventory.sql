-- Run with the migration and seed already applied, on a test database.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001","is_anonymous":false}', true);

do $$
declare
  p bigint;
  u bigint;
  m bigint;
  snapshot jsonb;
  replacement jsonb;
  row_count integer;
  attachment_id bigint;
  registered_at timestamptz;
begin
  select id into strict p from public.parts where part_code = 'P-001';
  select id into strict u from public.units where unit_code = 'U-001';
  select id into strict m from public.models where model_code = 'M-001';

  select count(*) into row_count from public.unit_parts up
    join public.model_units mu using(unit_id) where up.part_id = p;
  assert row_count = 3, 'shared part should have three model/unit paths';
  assert not exists (select 1 from public.unit_parts up join public.parts pa on pa.id = up.part_id where pa.part_code = 'P-005');

  begin
    delete from public.parts where id = p;
    raise exception 'referenced part was deleted';
  exception when foreign_key_violation or restrict_violation then null;
  end;
  begin
    insert into public.model_units(model_id,unit_id,quantity) values(m,u,1);
    raise exception 'duplicate membership was inserted';
  exception when unique_violation then null;
  end;
  begin
    update public.unit_parts set quantity = 0 where unit_id = u and part_id = p;
    raise exception 'zero quantity was accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.save_unit(null,
      '{"unit_code":"SQL-ROLLBACK","unit_name":"SQL test","model_number":"SQL","unit_type":"演算"}', null, -1);
    raise exception 'invalid membership was accepted';
  exception when foreign_key_violation then null;
  end;
  assert not exists (select 1 from public.units where unit_code = 'SQL-ROLLBACK');

  select jsonb_agg(jsonb_build_object('part_id',part_id,'quantity',quantity) order by part_id)
    into snapshot from public.unit_parts where unit_id = u;
  replacement := jsonb_build_array(jsonb_build_object('part_id',p,'quantity',9));
  perform public.save_unit_parts(u, snapshot, replacement, 'replace');
  assert (select quantity = 9 from public.unit_parts where unit_id = u and part_id = p);
  assert (select count(*) = 1 from public.unit_parts where unit_id = u);
  begin
    perform public.save_unit_parts(u, snapshot, '[]', 'replace');
    raise exception 'stale composition was accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.save_unit_parts(u, replacement, '[{"part_id":-1,"quantity":1}]', 'replace');
    raise exception 'invalid replacement was accepted';
  exception when foreign_key_violation then null;
  end;
  assert (select quantity = 9 from public.unit_parts where unit_id = u and part_id = p);

  insert into public.unit_files(unit_id,file_name,file_path,file_type)
    values(u,'sample.pdf','sql-test/sample.pdf','application/pdf')
    returning id,created_at into attachment_id,registered_at;
  update public.unit_files
    set file_name = 'replacement.pdf', file_path = 'sql-test/replacement.pdf', created_at = '2000-01-01'
    where id = attachment_id;
  assert (select created_at = registered_at and updated_at >= registered_at
    from public.unit_files where id = attachment_id);
end;
$$;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000002","is_anonymous":true}', true);
do $$
begin
  assert exists (select 1 from public.parts), 'a guest can read the catalog';
  assert not exists (select 1 from public.unit_files), 'a guest cannot read attachment metadata';
  insert into public.parts(part_code,part_name,category) values('GUEST-TEST','guest','test');
  assert exists (select 1 from public.parts where part_code = 'GUEST-TEST');
  update public.parts set notes = 'guest-test' where part_code = 'GUEST-TEST';
  assert found and exists (select 1 from public.parts where part_code = 'GUEST-TEST' and notes = 'guest-test');
  delete from public.parts where part_code = 'GUEST-TEST';
  assert found and not exists (select 1 from public.parts where part_code = 'GUEST-TEST');
end;
$$;

set local role anon;
do $$
begin
  begin
    perform id from public.parts;
    raise exception 'anon has access to parts';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
