alter table public.fishing_trips
  add column preparation_note text,
  add column preparation_noted_at timestamptz,
  add column reflection_note text,
  add column reflection_noted_at timestamptz,
  add column wind_note text,
  add column wave_note text,
  add column sea_noted_at timestamptz,
  add constraint fishing_trips_journal_note_lengths check (
    char_length(preparation_note) <= 500 and char_length(reflection_note) <= 500
    and char_length(wind_note) <= 120 and char_length(wave_note) <= 120
  );

-- Run with the caller's privileges. The existing row-owner policies stay in force.
create function public.stamp_fishing_trip_journal_notes()
returns trigger language plpgsql set search_path = '' as $$
declare
  prior public.fishing_trips%rowtype;
  saved_at timestamptz := statement_timestamp();
begin
  if tg_op = 'UPDATE' then prior := old; end if;

  new.preparation_note := nullif(regexp_replace(new.preparation_note, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  new.reflection_note := nullif(regexp_replace(new.reflection_note, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  new.wind_note := nullif(regexp_replace(new.wind_note, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  new.wave_note := nullif(regexp_replace(new.wave_note, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');

  if new.preparation_note is distinct from prior.preparation_note and new.status <> 'planned' then
    raise exception 'Preparation notes can only be changed on planned trips' using errcode = '23514';
  end if;
  if (
    new.reflection_note is distinct from prior.reflection_note
    or new.wind_note is distinct from prior.wind_note
    or new.wave_note is distinct from prior.wave_note
  ) and (new.status <> 'done' or new.completed_at > saved_at) then
    raise exception 'Reflection and sea conditions require a completed trip' using errcode = '23514';
  end if;

  -- Ignore any client-supplied stamp. Clearing a note clears its stamp.
  new.preparation_noted_at := case when new.preparation_note is not null
    then coalesce(prior.preparation_noted_at, saved_at) end;
  new.reflection_noted_at := case when new.reflection_note is not null
    then coalesce(prior.reflection_noted_at, saved_at) end;
  new.sea_noted_at := case when new.wind_note is not null and new.wave_note is not null
    then coalesce(prior.sea_noted_at, saved_at) end;
  return new;
end;
$$;

create trigger fishing_trips_stamp_journal_notes
before insert or update of preparation_note, preparation_noted_at, reflection_note,
  reflection_noted_at, wind_note, wave_note, sea_noted_at
on public.fishing_trips for each row execute function public.stamp_fishing_trip_journal_notes();
