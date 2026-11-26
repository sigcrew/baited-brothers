alter table public.fishing_trips
  add column reported_no_catch boolean,
  add constraint fishing_trips_reported_no_catch_requires_done
    check (
      reported_no_catch is null
      or (reported_no_catch is true and status = 'done')
    );

comment on column public.fishing_trips.reported_no_catch is
  'True only when the angler explicitly reports no catch on completion. Null is unreported, including existing trips.';
