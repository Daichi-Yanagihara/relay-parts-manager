create policy guest_delete_own_catalog_files on public.catalog_files for delete to authenticated
  using ((select auth.jwt()->>'is_anonymous') = 'true' and uploader_id = (select auth.uid()));
