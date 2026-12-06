drop policy guest_read_models on public.models;
alter policy shared_models on public.models
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy guest_read_units on public.units;
alter policy shared_units on public.units
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy guest_read_parts on public.parts;
alter policy shared_parts on public.parts
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy guest_read_model_units on public.model_units;
alter policy shared_model_units on public.model_units
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy guest_read_unit_parts on public.unit_parts;
alter policy shared_unit_parts on public.unit_parts
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);
