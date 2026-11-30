-- =============================================================================
-- Audit C3 — Sicura sulla copia dei tornei (sync_events)
--
-- La copia parte solo dopo una build riuscita del sito ufficiale (vedi
-- scripts/sync-events.ts). Qui, in più, il database rifiuta gli elenchi che
-- sembrano sbagliati, per esempio una copia lanciata da file vecchi:
--   - elenco vuoto, o con tornei senza chiave, data o orario;
--   - elenco che toglierebbe 3 o più tornei futuri E più di metà di quelli
--     futuri ancora attivi.
-- In questi casi non cambia NIENTE e la build si ferma con un errore.
-- p_force = true salta la sicura (solo a mano, quando si è sicuri).
-- p_dry_run = true mostra cosa cambierebbe senza toccare nulla.
--
-- Nota: «rimosso» non cancella mai niente. Le iscrizioni restano; se il file
-- del torneo torna, il torneo torna prenotabile con tutti i suoi iscritti.
-- =============================================================================

drop function if exists public.sync_events(jsonb);

create function public.sync_events(
  p_events  jsonb,
  p_force   boolean default false,
  p_dry_run boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  incoming_keys text[];
  to_add        text[];
  to_remove     text[];
  with_regs     text[];
  future_active int;
  future_remove int;
  upserted      int := 0;
  removed_count int := 0;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'sync_events: serve un array';
  end if;
  if jsonb_array_length(p_events) = 0 and not p_force then
    raise exception 'sync_events: elenco vuoto, copia rifiutata';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_events) e
     where coalesce(e ->> 'key', '') = ''
        or coalesce(e ->> 'slug', '') = ''
        or coalesce(e ->> 'title', '') = ''
        or coalesce(e ->> 'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
        or coalesce(e ->> 'time', '') !~ '^\d{2}:\d{2}$'
  ) then
    raise exception 'sync_events: elenco con tornei incompleti (chiave, titolo, data o orario), copia rifiutata';
  end if;

  select array_agg(distinct e ->> 'key') into incoming_keys
    from jsonb_array_elements(p_events) e;

  select coalesce(array_agg(k order by k), '{}') into to_add
    from unnest(incoming_keys) k
   where not exists (select 1 from public.events ev where ev.key = k);

  select coalesce(array_agg(ev.key order by ev.starts_at), '{}') into to_remove
    from public.events ev
   where not ev.removed and not (ev.key = any (incoming_keys));

  -- Tornei che verrebbero tolti e hanno iscritti attivi (solo per il resoconto).
  select coalesce(array_agg(distinct r.event_key), '{}') into with_regs
    from public.registrations r
   where r.status = 'registered' and r.event_key = any (to_remove);

  select count(*) into future_active
    from public.events where not removed and starts_at > now();
  select count(*) into future_remove
    from public.events where key = any (to_remove) and starts_at > now();

  if not p_force and future_remove >= 3 and future_remove * 2 > future_active then
    raise exception 'sync_events: elenco sospetto, toglierebbe % tornei futuri su % (%). Copia rifiutata: controlla di pubblicare dai file giusti',
      future_remove, future_active, array_to_string(to_remove, ', ');
  end if;

  if not p_dry_run then
    with incoming as (
      select distinct on (e ->> 'key')
        e ->> 'key'   as key,
        e ->> 'slug'  as slug,
        e ->> 'title' as title,
        ((e ->> 'date') || ' ' || (e ->> 'time'))::timestamp at time zone 'Europe/Rome' as starts_at,
        coalesce((e ->> 'registrationsOpen')::boolean, false) as registrations_open
      from jsonb_array_elements(p_events) as e
    )
    insert into public.events as t (key, slug, title, starts_at, registrations_open, removed, synced_at)
    select key, slug, title, starts_at, registrations_open, false, now() from incoming
    on conflict (key) do update
      set slug = excluded.slug,
          title = excluded.title,
          starts_at = excluded.starts_at,
          registrations_open = excluded.registrations_open,
          removed = false,
          synced_at = now();
    get diagnostics upserted = row_count;

    update public.events
       set removed = true, registrations_open = false, synced_at = now()
     where key = any (to_remove);
    get diagnostics removed_count = row_count;
  end if;

  return jsonb_build_object(
    'dry_run', p_dry_run,
    'upserted', upserted,
    'added', to_jsonb(to_add),
    'removed', to_jsonb(to_remove),
    'removed_with_registrations', to_jsonb(with_regs)
  );
end;
$$;

comment on function public.sync_events(jsonb, boolean, boolean) is
  'Copia dei tornei dal sito. Rifiuta elenchi vuoti, incompleti o sospetti (salvo p_force). Non cancella mai iscrizioni.';

revoke execute on function public.sync_events(jsonb, boolean, boolean) from public, anon, authenticated;
grant  execute on function public.sync_events(jsonb, boolean, boolean) to service_role;
