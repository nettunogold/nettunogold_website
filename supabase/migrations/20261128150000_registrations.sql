-- =============================================================================
-- Fase 7.2 — Iscrizioni ai tornei
--
-- events         copia dei tornei del sito, aggiornata a ogni deploy da
--                scripts/sync-events.ts (funzione sync_events)
-- registrations  iscrizioni: una per giocatore per torneo
--
-- Le iscrizioni si scrivono SOLO tramite register_for_event() e
-- cancel_registration(), che controllano profilo, blocchi e orari.
-- Rimandati (non sviluppare finché non richiesto): posti massimi, lista
-- d'attesa, regole su disdette e assenze.
-- =============================================================================

create table public.events (
  -- Nome del file in content/eventi/ (senza .json): non cambia se dal
  -- pannello si modificano titolo o data.
  key                 text primary key,
  slug                text not null,
  title               text not null,
  starts_at           timestamptz not null,
  registrations_open  boolean not null default false,
  -- Torneo eliminato dal pannello: le iscrizioni restano, il torneo non è più
  -- prenotabile.
  removed             boolean not null default false,
  synced_at           timestamptz not null default now()
);

comment on table public.events is 'Copia dei tornei del sito, aggiornata a ogni pubblicazione.';

create table public.registrations (
  id            bigint generated always as identity primary key,
  event_key     text not null references public.events (key) on update cascade,
  -- Diventa null quando l'iscrizione viene anonimizzata (12 mesi dopo il
  -- torneo) o resta collegata finché l'account esiste.
  user_id       uuid references auth.users (id) on delete cascade,
  status        text not null default 'registered'
                check (status in ('registered', 'cancelled', 'removed')),
  source        text not null default 'web' check (source in ('web', 'app')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  cancelled_at  timestamptz,
  constraint registrations_one_per_event unique (event_key, user_id)
);

create index registrations_user_idx on public.registrations (user_id);

comment on table public.registrations is 'Iscrizioni ai tornei. Si scrivono solo tramite le funzioni register_for_event e cancel_registration.';

-- -----------------------------------------------------------------------------
-- Iscrizione e annullamento (chiamate dal sito e, in futuro, dall'app)
-- -----------------------------------------------------------------------------

create function public.register_for_event(p_event_key text, p_source text default 'web')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ev  public.events;
  current_status text;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where id = uid and status = 'blocked') then
    raise exception 'account_blocked' using errcode = 'P0001';
  end if;
  if not public.is_profile_complete(uid) then
    raise exception 'profile_incomplete' using errcode = 'P0001';
  end if;

  select * into ev from public.events where key = p_event_key;
  if not found or ev.removed then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  if not ev.registrations_open then
    raise exception 'registrations_closed' using errcode = 'P0001';
  end if;
  if ev.starts_at <= now() then
    raise exception 'event_started' using errcode = 'P0001';
  end if;

  select status into current_status
    from public.registrations where event_key = p_event_key and user_id = uid
    for update;

  if current_status = 'removed' then
    raise exception 'removed_by_club' using errcode = 'P0001';
  elsif current_status = 'registered' then
    return; -- già iscritto: nessun errore
  elsif current_status = 'cancelled' then
    update public.registrations
       set status = 'registered', updated_at = now(), cancelled_at = null,
           source = case when p_source = 'app' then 'app' else 'web' end
     where event_key = p_event_key and user_id = uid;
  else
    insert into public.registrations (event_key, user_id, source)
    values (p_event_key, uid, case when p_source = 'app' then 'app' else 'web' end)
    on conflict (event_key, user_id) do nothing;
  end if;
end;
$$;

create function public.cancel_registration(p_event_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ev  public.events;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  select * into ev from public.events where key = p_event_key;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  if ev.starts_at <= now() then
    raise exception 'event_started' using errcode = 'P0001';
  end if;

  update public.registrations
     set status = 'cancelled', updated_at = now(), cancelled_at = now()
   where event_key = p_event_key and user_id = uid and status = 'registered';
end;
$$;

-- -----------------------------------------------------------------------------
-- Copia dei tornei dal sito (chiamata a ogni deploy con la chiave segreta)
-- -----------------------------------------------------------------------------

-- p_events: [{ "key", "slug", "title", "date": "AAAA-MM-GG", "time": "HH:MM",
--              "registrationsOpen": bool }, ...]  — TUTTI i tornei del sito.
-- Data e ora sono quelle italiane. I tornei non più presenti vengono segnati
-- come rimossi, senza cancellare le iscrizioni.
create function public.sync_events(p_events jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  upserted int;
  removed_count int;
begin
  if jsonb_typeof(p_events) <> 'array' then
    raise exception 'sync_events: serve un array';
  end if;

  with incoming as (
    select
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
   where not removed
     and key not in (select e ->> 'key' from jsonb_array_elements(p_events) as e);
  get diagnostics removed_count = row_count;

  return jsonb_build_object('upserted', upserted, 'removed', removed_count);
end;
$$;

-- -----------------------------------------------------------------------------
-- Conservazione (D7): 12 mesi dopo il torneo le iscrizioni vengono
-- anonimizzate (resta il numero di iscritti, non chi erano).
-- -----------------------------------------------------------------------------

create function public.anonymize_old_registrations()
returns int
language sql
security definer
set search_path = ''
as $$
  with done as (
    update public.registrations r
       set user_id = null, updated_at = now()
      from public.events e
     where e.key = r.event_key
       and r.user_id is not null
       and e.starts_at < now() - interval '12 months'
    returning 1
  )
  select count(*)::int from done;
$$;

create extension if not exists pg_cron;

select cron.schedule(
  'anonimizza-iscrizioni',
  '30 3 1 * *', -- il primo di ogni mese alle 03:30 UTC
  $$ select public.anonymize_old_registrations(); $$
);

-- -----------------------------------------------------------------------------
-- Permessi e regole di accesso
-- -----------------------------------------------------------------------------

alter table public.events        enable row level security;
alter table public.registrations enable row level security;

revoke all on public.events        from anon, authenticated;
revoke all on public.registrations from anon, authenticated;

-- I tornei sono informazioni pubbliche.
grant select on public.events to anon, authenticated;
create policy "tornei: lettura pubblica"
  on public.events for select to anon, authenticated
  using (true);

-- Ognuno vede le proprie iscrizioni; gli admin tutte.
grant select on public.registrations to authenticated;
create policy "iscrizioni: lettura propria o admin"
  on public.registrations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke execute on function public.register_for_event(text, text)   from public, anon;
revoke execute on function public.cancel_registration(text)        from public, anon;
revoke execute on function public.sync_events(jsonb)               from public, anon, authenticated;
revoke execute on function public.anonymize_old_registrations()    from public, anon, authenticated;

grant execute on function public.register_for_event(text, text) to authenticated;
grant execute on function public.cancel_registration(text)      to authenticated;
grant execute on function public.sync_events(jsonb)             to service_role;
