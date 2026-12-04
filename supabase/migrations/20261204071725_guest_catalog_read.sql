-- Anonymous Auth sessions use the authenticated role, but may only read catalog records.
create policy guest_read_models on public.models for select to authenticated
  using ( (select auth.jwt()->>'is_anonymous') = 'true' );
create policy guest_read_units on public.units for select to authenticated
  using ( (select auth.jwt()->>'is_anonymous') = 'true' );
create policy guest_read_parts on public.parts for select to authenticated
  using ( (select auth.jwt()->>'is_anonymous') = 'true' );
create policy guest_read_model_units on public.model_units for select to authenticated
  using ( (select auth.jwt()->>'is_anonymous') = 'true' );
create policy guest_read_unit_parts on public.unit_parts for select to authenticated
  using ( (select auth.jwt()->>'is_anonymous') = 'true' );
