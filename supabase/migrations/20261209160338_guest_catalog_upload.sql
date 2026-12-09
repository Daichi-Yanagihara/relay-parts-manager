alter table public.catalog_files add column uploader_id uuid default auth.uid();

create policy guest_read_own_catalog_files on public.catalog_files for select to authenticated
  using ((select auth.jwt()->>'is_anonymous') = 'true' and uploader_id = (select auth.uid()));
create policy guest_upload_catalog_files on public.catalog_files for insert to authenticated
  with check (
    (select auth.jwt()->>'is_anonymous') = 'true'
    and uploader_id = (select auth.uid())
    and split_part(file_path, '/', 1) = (select auth.uid())::text
  );

create policy guest_upload_catalog_objects on storage.objects for insert to authenticated
  with check (
    bucket_id = 'catalog-documents' and (select auth.jwt()->>'is_anonymous') = 'true'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );
create policy guest_read_own_catalog_objects on storage.objects for select to authenticated
  using (
    bucket_id = 'catalog-documents' and (select auth.jwt()->>'is_anonymous') = 'true'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );
create policy guest_cleanup_unreferenced_catalog_objects on storage.objects for delete to authenticated
  using (
    bucket_id = 'catalog-documents' and (select auth.jwt()->>'is_anonymous') = 'true'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and not exists (select 1 from public.catalog_files where file_path = storage.objects.name)
  );
