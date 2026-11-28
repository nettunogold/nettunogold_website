-- =============================================================================
-- Fase 7.3 — Pannello /staff (solo admin, D8)
--
-- audit_log   registro delle azioni degli admin
-- Funzioni admin_*: ognuna controlla is_admin() e, se modifica qualcosa,
-- scrive nel registro. Il sito non ha altri modi per leggere i dati di tutti.
-- =============================================================================

create table public.audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  admin_id     uuid references auth.users (id) on delete set null,
  action       text not null,
  target_user  uuid references auth.users (id) on delete set null,
  event_key    text,
  details      jsonb not null default '{}'::jsonb
);

create index audit_log_at_idx on public.audit_log (at desc);

comment on table public.audit_log is 'Registro delle azioni degli admin (rimozioni, blocchi).';

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;

create function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
end;
$$;

-- Chiave per riconoscere i possibili doppioni: stesso nome, cognome e data di nascita.
create function public.person_key(p public.profiles)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p.first_name is null or p.last_name is null or p.birth_date is null then null
    else lower(p.first_name) || '|' || lower(p.last_name) || '|' || p.birth_date::text end;
$$;

-- -----------------------------------------------------------------------------
-- Letture
-- -----------------------------------------------------------------------------

-- Tornei con numero di iscritti (dai 60 giorni passati in avanti).
create function public.admin_events()
returns table (
  key text, slug text, title text, starts_at timestamptz,
  registrations_open boolean, removed boolean, registered_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select e.key, e.slug, e.title, e.starts_at, e.registrations_open, e.removed,
           (select count(*) from public.registrations r where r.event_key = e.key and r.status = 'registered')
      from public.events e
     where e.starts_at > now() - interval '60 days'
        or exists (select 1 from public.registrations r where r.event_key = e.key and r.status = 'registered' and e.starts_at > now() - interval '12 months')
     order by e.starts_at;
end;
$$;

-- Iscritti di un torneo (anche quelli rimossi dal club; non gli annullati).
create function public.admin_event_registrations(p_event_key text)
returns table (
  user_id uuid, status text, source text, registered_at timestamptz,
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
    select r.user_id, r.status, r.source, r.created_at,
           p.first_name, p.last_name, p.birth_date, p.phone, p.email, p.status,
           exists (
             select 1 from public.profiles o
              where o.id <> p.id and public.person_key(o) = public.person_key(p)
           )
      from public.registrations r
      left join public.profiles p on p.id = r.user_id
     where r.event_key = p_event_key and r.status <> 'cancelled'
     order by r.status, lower(p.last_name), lower(p.first_name);
end;
$$;

-- Ricerca giocatori per nome, cognome, email o telefono.
create function public.admin_search_players(p_query text)
returns table (
  user_id uuid, first_name text, last_name text, birth_date date, phone text, email text,
  account_status text, admin_note text, created_at timestamptz,
  active_registrations bigint, possible_duplicate boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := '%' || lower(btrim(coalesce(p_query, ''))) || '%';
  digits text := regexp_replace(coalesce(p_query, ''), '\D', '', 'g');
begin
  perform public.assert_admin();
  if char_length(btrim(coalesce(p_query, ''))) < 2 then
    return;
  end if;
  return query
    select p.id, p.first_name, p.last_name, p.birth_date, p.phone, p.email,
           p.status, p.admin_note, p.created_at,
           (select count(*) from public.registrations r
              join public.events e on e.key = r.event_key
             where r.user_id = p.id and r.status = 'registered' and e.starts_at > now()),
           exists (
             select 1 from public.profiles o
              where o.id <> p.id and public.person_key(o) = public.person_key(p)
           )
      from public.profiles p
     where lower(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')) like q
        or lower(coalesce(p.last_name, '') || ' ' || coalesce(p.first_name, '')) like q
        or lower(coalesce(p.email, '')) like q
        or (char_length(digits) >= 4 and p.phone like '%' || digits || '%')
     order by lower(p.last_name), lower(p.first_name)
     limit 50;
end;
$$;

-- Ultime azioni degli admin.
create function public.admin_audit_log(p_limit int default 100)
returns table (
  at timestamptz, action text, admin_name text, target_name text, event_title text, details jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select a.at, a.action,
           coalesce(ap.first_name || ' ' || ap.last_name, ap.email, 'admin'),
           coalesce(tp.first_name || ' ' || tp.last_name, tp.email, a.details ->> 'target_name'),
           coalesce(e.title, a.event_key),
           a.details
      from public.audit_log a
      left join public.profiles ap on ap.id = a.admin_id
      left join public.profiles tp on tp.id = a.target_user
      left join public.events e on e.key = a.event_key
     order by a.at desc
     limit least(greatest(p_limit, 1), 500);
end;
$$;

-- -----------------------------------------------------------------------------
-- Azioni (scrivono nel registro)
-- -----------------------------------------------------------------------------

create function public.admin_remove_registration(p_event_key text, p_user_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.registrations
     set status = 'removed', updated_at = now()
   where event_key = p_event_key and user_id = p_user_id and status = 'registered';
  if not found then
    raise exception 'registration_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, target_user, event_key, details)
  values ((select auth.uid()), 'remove_registration', p_user_id, p_event_key,
          jsonb_build_object('reason', nullif(btrim(coalesce(p_reason, '')), '')));
end;
$$;

-- Ripristina un'iscrizione rimossa per errore.
create function public.admin_restore_registration(p_event_key text, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.registrations
     set status = 'registered', updated_at = now()
   where event_key = p_event_key and user_id = p_user_id and status = 'removed';
  if not found then
    raise exception 'registration_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, target_user, event_key)
  values ((select auth.uid()), 'restore_registration', p_user_id, p_event_key);
end;
$$;

-- Blocca o sblocca un account. Un account bloccato non può iscriversi; le
-- iscrizioni già fatte restano finché un admin non le rimuove.
create function public.admin_set_blocked(p_user_id uuid, p_blocked boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_user_id = (select auth.uid()) then
    raise exception 'cannot_block_self' using errcode = 'P0001';
  end if;
  update public.profiles
     set status = case when p_blocked then 'blocked' else 'active' end,
         admin_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), admin_note)
   where id = p_user_id;
  if not found then
    raise exception 'player_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, target_user, details)
  values ((select auth.uid()), case when p_blocked then 'block' else 'unblock' end, p_user_id,
          jsonb_build_object('note', nullif(btrim(coalesce(p_note, '')), '')));
end;
$$;

-- -----------------------------------------------------------------------------
-- Permessi
-- -----------------------------------------------------------------------------

revoke execute on function public.assert_admin()                                from public, anon, authenticated;
revoke execute on function public.person_key(public.profiles)                   from public, anon, authenticated;
revoke execute on function public.admin_events()                                from public, anon;
revoke execute on function public.admin_event_registrations(text)               from public, anon;
revoke execute on function public.admin_search_players(text)                    from public, anon;
revoke execute on function public.admin_audit_log(int)                          from public, anon;
revoke execute on function public.admin_remove_registration(text, uuid, text)   from public, anon;
revoke execute on function public.admin_restore_registration(text, uuid)        from public, anon;
revoke execute on function public.admin_set_blocked(uuid, boolean, text)        from public, anon;

grant execute on function public.admin_events()                                to authenticated;
grant execute on function public.admin_event_registrations(text)               to authenticated;
grant execute on function public.admin_search_players(text)                    to authenticated;
grant execute on function public.admin_audit_log(int)                          to authenticated;
grant execute on function public.admin_remove_registration(text, uuid, text)   to authenticated;
grant execute on function public.admin_restore_registration(text, uuid)        to authenticated;
grant execute on function public.admin_set_blocked(uuid, boolean, text)        to authenticated;
