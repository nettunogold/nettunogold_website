-- =============================================================================
-- Portale tornei del pannello /admin unico (piano pannello admin, passo 1).
--
-- - admin_event_registrations: ora restituisce anche chi ha annullato
--   (il pannello li mostra a parte) con la data di annullamento.
-- - admin_overview: numeri di riepilogo e iscrizioni degli ultimi 30 giorni.
-- - admin_event_timeline: iscrizioni di un torneo giorno per giorno, contate
--   in "giorni prima del torneo", più l'edizione precedente (stesso nome) per
--   il confronto.
--
-- Nota sui conteggi: si contano le iscrizioni ancora valide, per giorno di
-- iscrizione. Chi annulla e poi si riscrive conserva la data della prima
-- iscrizione. Per grafici di andamento basta e avanza.
-- =============================================================================

-- --- Iscritti di un torneo, annullati compresi -------------------------------

drop function public.admin_event_registrations(text);

create function public.admin_event_registrations(p_event_key text)
returns table (
  user_id uuid, status text, source text, registered_at timestamptz, cancelled_at timestamptz,
  first_name text, last_name text, birth_date date, phone text, email text,
  account_status text, possible_duplicate boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select r.user_id, r.status, r.source, r.created_at, r.cancelled_at,
           p.first_name, p.last_name, p.birth_date, p.phone, p.email, p.status,
           exists (
             select 1 from public.profiles o
              where o.id <> p.id and public.person_key(o) = public.person_key(p)
           )
      from public.registrations r
      left join public.profiles p on p.id = r.user_id
     where r.event_key = p_event_key
     order by case r.status when 'registered' then 0 when 'removed' then 1 else 2 end,
              lower(p.last_name), lower(p.first_name);
end;
$$;

-- --- Riepilogo per la pagina iniziale ----------------------------------------

create function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Rome')::date;
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'today', today,
    'registrations_7d', (
      select count(*) from public.registrations r
       where r.status = 'registered'
         and (r.created_at at time zone 'Europe/Rome')::date > today - 7),
    'registrations_prev_7d', (
      select count(*) from public.registrations r
       where r.status = 'registered'
         and (r.created_at at time zone 'Europe/Rome')::date > today - 14
         and (r.created_at at time zone 'Europe/Rome')::date <= today - 7),
    'cancellations_7d', (
      select count(*) from public.registrations r
       where r.status = 'cancelled'
         and (r.cancelled_at at time zone 'Europe/Rome')::date > today - 7),
    'players_total', (
      select count(*) from public.profiles p where p.completed_at is not null),
    'players_new_7d', (
      select count(*) from public.profiles p
       where (p.completed_at at time zone 'Europe/Rome')::date > today - 7),
    'players_new_prev_7d', (
      select count(*) from public.profiles p
       where (p.completed_at at time zone 'Europe/Rome')::date > today - 14
         and (p.completed_at at time zone 'Europe/Rome')::date <= today - 7),
    'upcoming_events', (
      select count(*) from public.events e where not e.removed and e.starts_at > now()),
    'upcoming_registered', (
      select count(*) from public.registrations r
        join public.events e on e.key = r.event_key
       where r.status = 'registered' and not e.removed and e.starts_at > now()),
    'daily', (
      select jsonb_agg(jsonb_build_object(
               'day', g.d,
               'registrations', (
                 select count(*) from public.registrations r
                  where r.status = 'registered'
                    and (r.created_at at time zone 'Europe/Rome')::date = g.d),
               'players', (
                 select count(*) from public.profiles p
                  where (p.completed_at at time zone 'Europe/Rome')::date = g.d)
             ) order by g.d)
        from (select (today - i) as d from generate_series(0, 29) as i) g)
  );
end;
$$;

-- --- Andamento di un torneo ---------------------------------------------------

-- Iscrizioni valide di un torneo raggruppate per "giorni prima del torneo"
-- (0 = il giorno stesso). Uso interno, non chiamabile dal sito.
create function public.event_registrations_by_days_before(p_event_key text, p_starts_at timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('d', t.d, 'n', t.n) order by t.d desc), '[]'::jsonb)
    from (
      select greatest((p_starts_at at time zone 'Europe/Rome')::date
                      - (r.created_at at time zone 'Europe/Rome')::date, 0) as d,
             count(*) as n
        from public.registrations r
       where r.event_key = p_event_key and r.status = 'registered'
       group by 1
    ) t;
$$;

create function public.admin_event_timeline(p_event_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ev   public.events;
  prev public.events;
begin
  perform public.assert_admin();

  select * into ev from public.events where key = p_event_key;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;

  -- Edizione precedente: stesso nome, data prima di questa, non eliminata.
  select * into prev
    from public.events e
   where e.key <> ev.key
     and lower(btrim(e.title)) = lower(btrim(ev.title))
     and e.starts_at < ev.starts_at
     and not e.removed
   order by e.starts_at desc
   limit 1;

  return jsonb_build_object(
    'starts_at', ev.starts_at,
    'points', public.event_registrations_by_days_before(ev.key, ev.starts_at),
    'cancelled', (select count(*) from public.registrations r
                   where r.event_key = ev.key and r.status = 'cancelled'),
    'previous', case when prev.key is null then null else jsonb_build_object(
      'key', prev.key,
      'title', prev.title,
      'starts_at', prev.starts_at,
      'points', public.event_registrations_by_days_before(prev.key, prev.starts_at)
    ) end
  );
end;
$$;

-- --- Permessi -----------------------------------------------------------------

revoke execute on function public.admin_event_registrations(text)                       from public, anon;
revoke execute on function public.admin_overview()                                      from public, anon;
revoke execute on function public.admin_event_timeline(text)                            from public, anon;
revoke execute on function public.event_registrations_by_days_before(text, timestamptz) from public, anon, authenticated;

grant execute on function public.admin_event_registrations(text) to authenticated;
grant execute on function public.admin_overview()                to authenticated;
grant execute on function public.admin_event_timeline(text)      to authenticated;
