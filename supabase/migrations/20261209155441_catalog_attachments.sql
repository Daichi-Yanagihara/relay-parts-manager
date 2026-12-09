create table public.catalog_files (
  id bigint generated always as identity primary key,
  model_id bigint references public.models(id) on delete restrict,
  part_id bigint references public.parts(id) on delete restrict,
  file_name text not null,
  file_path text not null unique,
  file_type text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(model_id, part_id) = 1)
);
create index catalog_files_model_idx on public.catalog_files(model_id) where model_id is not null;
create index catalog_files_part_idx on public.catalog_files(part_id) where part_id is not null;
alter table public.catalog_files enable row level security;
revoke all on public.catalog_files from public, anon, authenticated;
grant select, insert, update, delete on public.catalog_files to authenticated;
grant usage on sequence public.catalog_files_id_seq to authenticated;
create policy member_catalog_files on public.catalog_files to authenticated
  using ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') = 'false');
create trigger stamp_catalog_files before update on public.catalog_files
  for each row execute function public.stamp_update();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalog-documents','catalog-documents',false,4194304,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/csv','text/plain','image/png','image/jpeg']);

create policy catalog_document_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog-documents' and (select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') = 'false');
create policy catalog_document_read on storage.objects for select to authenticated
  using (bucket_id = 'catalog-documents' and (select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') = 'false');
create policy unreferenced_catalog_document_delete on storage.objects for delete to authenticated
  using (bucket_id = 'catalog-documents' and (select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') = 'false'
    and not exists (select 1 from public.catalog_files where file_path = storage.objects.name));
