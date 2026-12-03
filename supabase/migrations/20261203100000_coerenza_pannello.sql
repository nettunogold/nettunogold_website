-- =============================================================================
-- Correzioni di coerenza del pannello /admin (controllo del 3/12/2026)
--
-- 1. Un torneo pubblicato non torna in bozza: si può solo eliminare (con la
--    conferma del pannello). La bozza esiste solo per i tornei appena creati
--    e mai pubblicati. Prima, rimettere in bozza un torneo con iscritti lo
--    faceva sparire anche dalle iscrizioni dei giocatori, senza avvisi.
-- 2. Salvataggi contemporanei: il pannello manda la data dell'ultima modifica
--    del contenuto che ha aperto (updated_at). Se nel frattempo qualcun altro
--    l'ha cambiato, il salvataggio viene rifiutato ("stale_content") invece di
--    cancellare in silenzio le modifiche dell'altro. Vale per tornei, series,
--    news e classifiche. Le funzioni rispondono anche con la nuova data, che il
--    pannello usa per il salvataggio successivo.
-- 3. Giocatori: il numero di iscrizioni conta solo i tornei visibili sul sito
--    (non quelli eliminati), come le vede il giocatore.
-- =============================================================================

-- Rifiuta il salvataggio se il contenuto è cambiato dopo che l'admin l'ha
-- aperto. Senza "updated_at" (contenuto nuovo) non controlla nulla.
create function public.ng_assert_fresh(p jsonb, current_version timestamptz)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  seen timestamptz;
begin
  if p -> 'updated_at' is null or jsonb_typeof(p -> 'updated_at') = 'null' then
    return;
  end if;
  if jsonb_typeof(p -> 'updated_at') <> 'string' then
    raise exception 'invalid:updated_at' using errcode = 'P0001';
  end if;
  begin
    seen := (p ->> 'updated_at')::timestamptz;
  exception when others then
    raise exception 'invalid:updated_at' using errcode = 'P0001';
  end;
  if seen is distinct from current_version then
    raise exception 'stale_content' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.ng_assert_fresh(jsonb, timestamptz) from public, anon, authenticated;

comment on column public.events.published is
  'Falso = bozza (mai pubblicato). Un torneo pubblicato non torna in bozza: si elimina (removed).';

-- -----------------------------------------------------------------------------
-- Tornei
-- -----------------------------------------------------------------------------

create or replace function public.admin_save_event(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key        text;
  v_title      text;
  v_date       date;
  v_time       text;
  v_buy_in     numeric;
  v_level      text;
  v_series     text;
  v_phase      text;
  v_published  boolean;
  v_old        public.events;
  v_base       text;
  v_slug       text;
  v_created    boolean := false;
begin
  perform public.assert_admin();

  v_key       := public.ng_field_text(p, 'key', 200);
  v_title     := public.ng_field_text(p, 'title', 120);
  v_date      := public.ng_field_date(p, 'date');
  v_time      := public.ng_field_text(p, 'time', 5);
  v_buy_in    := public.ng_field_number(p, 'buy_in');
  v_level     := nullif(replace(coalesce(public.ng_field_text(p, 'level_duration', 40), ''), ' ', ''), '');
  v_series    := public.ng_field_text(p, 'series_key', 200);
  v_phase     := case when v_series is null then null else public.ng_field_text(p, 'phase', 40) end;
  v_published := public.ng_field_bool(p, 'published');

  if v_title is null or char_length(v_title) < 3 or public.ng_slugify(v_title) = '' then
    raise exception 'invalid:title' using errcode = 'P0001';
  end if;
  if v_time is null or v_time !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    raise exception 'invalid:time' using errcode = 'P0001';
  end if;
  if v_buy_in is null then
    raise exception 'invalid:buy_in' using errcode = 'P0001';
  end if;
  if v_level is not null and v_level !~ '^\d+(/\d+)*$' then
    raise exception 'invalid:level_duration' using errcode = 'P0001';
  end if;
  if v_series is not null and not exists (select 1 from public.series where key = v_series) then
    raise exception 'invalid:series_key' using errcode = 'P0001';
  end if;

  if v_key is not null then
    select * into v_old from public.events where key = v_key for update;
    if not found then
      raise exception 'event_not_found' using errcode = 'P0001';
    end if;
    perform public.ng_assert_fresh(p, v_old.updated_at);
    if v_old.published and not v_published then
      raise exception 'cannot_unpublish' using errcode = 'P0001';
    end if;
  end if;

  v_base := public.ng_slugify(v_title) || '-' || to_char(v_date, 'DD-MM');
  if v_old.slug is not null and v_old.slug ~ ('^' || v_base || '(-\d{4})?(-\d+)?$') then
    v_slug := v_old.slug;
  elsif exists (select 1 from public.events where slug = v_base and key is distinct from v_key) then
    v_slug := public.ng_unique_value('events', 'slug', v_base || '-' || to_char(v_date, 'YYYY'), v_key);
  else
    v_slug := v_base;
  end if;

  if v_key is null then
    v_key := public.ng_unique_value('events', 'key', to_char(v_date, 'YYYY-MM-DD') || '-' || public.ng_slugify(v_title), null);
    v_created := true;
    insert into public.events (key, slug, title, starts_at) values (v_key, v_slug, v_title, now());
  end if;

  update public.events set
    slug               = v_slug,
    title              = v_title,
    starts_at          = (v_date + v_time::time) at time zone 'Europe/Rome',
    buy_in             = v_buy_in,
    guaranteed         = public.ng_field_number(p, 'guaranteed'),
    starting_stack     = public.ng_field_number(p, 'starting_stack')::integer,
    first_prize        = public.ng_field_number(p, 'first_prize'),
    special_price      = public.ng_field_number(p, 'special_price')::integer,
    level_duration     = v_level,
    series_key         = v_series,
    phase              = v_phase,
    description        = public.ng_field_text(p, 'description', 5000),
    images             = public.ng_field_images(p),
    registrations_open = public.ng_field_bool(p, 'registrations_open'),
    published          = v_published,
    updated_at         = now()
  where key = v_key;

  insert into public.audit_log (admin_id, action, event_key, details)
  values ((select auth.uid()), case when v_created then 'create_event' else 'update_event' end, v_key,
          jsonb_build_object('title', v_title, 'published', v_published));

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug, 'updated_at', now());
end;
$$;

create or replace function public.admin_restore_event(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev public.events;
begin
  perform public.assert_admin();
  update public.events set removed = false, updated_at = now() where key = p_key and removed
  returning * into ev;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, event_key, details)
  values ((select auth.uid()), 'restore_event', p_key, jsonb_build_object('title', ev.title));
  return jsonb_build_object('slug', ev.slug, 'updated_at', ev.updated_at);
end;
$$;

-- -----------------------------------------------------------------------------
-- Series
-- -----------------------------------------------------------------------------

create or replace function public.admin_save_series(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key        text;
  v_title      text;
  v_start      date;
  v_end        date;
  v_published  boolean;
  v_old        public.series;
  v_base       text;
  v_slug       text;
  v_created    boolean := false;
begin
  perform public.assert_admin();

  v_key       := public.ng_field_text(p, 'key', 200);
  v_title     := public.ng_field_text(p, 'title', 120);
  v_start     := public.ng_field_date(p, 'start_date');
  v_end       := public.ng_field_date(p, 'end_date');
  v_published := public.ng_field_bool(p, 'published');

  if v_title is null or char_length(v_title) < 3 or public.ng_slugify(v_title) = '' then
    raise exception 'invalid:title' using errcode = 'P0001';
  end if;
  if v_end < v_start then
    raise exception 'invalid:end_date' using errcode = 'P0001';
  end if;

  if v_key is not null then
    select * into v_old from public.series where key = v_key for update;
    if not found then
      raise exception 'series_not_found' using errcode = 'P0001';
    end if;
    perform public.ng_assert_fresh(p, v_old.updated_at);
  end if;

  v_base := public.ng_slugify(v_title) || '-' || to_char(v_start, 'YYYY');
  if v_old.slug is not null and v_old.slug ~ ('^' || v_base || '(-\d+)?$') then
    v_slug := v_old.slug;
  else
    v_slug := public.ng_unique_value('series', 'slug', v_base, v_key);
  end if;

  if v_key is null then
    v_key := public.ng_unique_value('series', 'key', v_base, null);
    v_created := true;
    insert into public.series (key, slug, title, start_date, end_date) values (v_key, v_slug, v_title, v_start, v_end);
  end if;

  update public.series set
    slug        = v_slug,
    title       = v_title,
    start_date  = v_start,
    end_date    = v_end,
    guaranteed  = public.ng_field_number(p, 'guaranteed'),
    description = public.ng_field_text(p, 'description', 5000),
    images      = public.ng_field_images(p),
    published   = v_published,
    updated_at  = now()
  where key = v_key;

  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), case when v_created then 'create_series' else 'update_series' end,
          jsonb_build_object('key', v_key, 'title', v_title, 'published', v_published));

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug, 'updated_at', now());
end;
$$;

-- -----------------------------------------------------------------------------
-- News
-- -----------------------------------------------------------------------------

create or replace function public.admin_save_news(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key        text;
  v_title      text;
  v_date       date;
  v_category   text;
  v_excerpt    text;
  v_body       text[] := '{}';
  v_published  boolean;
  v_old        public.news;
  v_base       text;
  v_slug       text;
  v_created    boolean := false;
  item         jsonb;
begin
  perform public.assert_admin();

  v_key       := public.ng_field_text(p, 'key', 200);
  v_title     := public.ng_field_text(p, 'title', 160);
  v_date      := public.ng_field_date(p, 'date');
  v_category  := public.ng_field_text(p, 'category', 40);
  v_excerpt   := public.ng_field_text(p, 'excerpt', 300);
  v_published := public.ng_field_bool(p, 'published');

  if v_title is null or char_length(v_title) < 3 or public.ng_slugify(v_title) = '' then
    raise exception 'invalid:title' using errcode = 'P0001';
  end if;
  if v_category is null or v_category not in ('Risultati', 'Comunicato', 'Evento speciale') then
    raise exception 'invalid:category' using errcode = 'P0001';
  end if;
  if v_excerpt is null or char_length(v_excerpt) < 10 then
    raise exception 'invalid:excerpt' using errcode = 'P0001';
  end if;
  if coalesce(jsonb_typeof(p -> 'body'), '') <> 'array' or jsonb_array_length(p -> 'body') > 100 then
    raise exception 'invalid:body' using errcode = 'P0001';
  end if;
  for item in select value from jsonb_array_elements(p -> 'body') loop
    if jsonb_typeof(item) <> 'string' or char_length(item #>> '{}') > 5000 then
      raise exception 'invalid:body' using errcode = 'P0001';
    end if;
    if btrim(item #>> '{}') <> '' then
      v_body := v_body || btrim(item #>> '{}');
    end if;
  end loop;
  if cardinality(v_body) = 0 then
    raise exception 'invalid:body' using errcode = 'P0001';
  end if;

  if v_key is not null then
    select * into v_old from public.news where key = v_key for update;
    if not found then
      raise exception 'news_not_found' using errcode = 'P0001';
    end if;
    perform public.ng_assert_fresh(p, v_old.updated_at);
  end if;

  v_base := public.ng_slugify(v_title) || '-' || to_char(v_date, 'DD-MM');
  if v_old.slug is not null and v_old.slug ~ ('^' || v_base || '(-\d{4})?(-\d+)?$') then
    v_slug := v_old.slug;
  elsif exists (select 1 from public.news where slug = v_base and key is distinct from v_key) then
    v_slug := public.ng_unique_value('news', 'slug', v_base || '-' || to_char(v_date, 'YYYY'), v_key);
  else
    v_slug := v_base;
  end if;

  if v_key is null then
    v_key := public.ng_unique_value('news', 'key', to_char(v_date, 'YYYY-MM-DD') || '-' || public.ng_slugify(v_title), null);
    v_created := true;
    insert into public.news (key, slug, title, date, category, excerpt, body)
    values (v_key, v_slug, v_title, v_date, v_category, v_excerpt, v_body);
  end if;

  update public.news set
    slug       = v_slug,
    title      = v_title,
    date       = v_date,
    category   = v_category,
    excerpt    = v_excerpt,
    body       = v_body,
    images     = public.ng_field_images(p),
    published  = v_published,
    updated_at = now()
  where key = v_key;

  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), case when v_created then 'create_news' else 'update_news' end,
          jsonb_build_object('key', v_key, 'title', v_title, 'published', v_published));

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug, 'updated_at', now());
end;
$$;

-- -----------------------------------------------------------------------------
-- Classifiche
-- -----------------------------------------------------------------------------

create or replace function public.admin_save_ranking(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key        text;
  v_title      text;
  v_updated    date;
  v_published  boolean;
  v_rows       jsonb := '[]'::jsonb;
  v_old        public.rankings;
  v_base       text;
  v_slug       text;
  v_created    boolean := false;
  item         jsonb;
  v_name       text;
begin
  perform public.assert_admin();

  v_key       := public.ng_field_text(p, 'key', 200);
  v_title     := public.ng_field_text(p, 'title', 120);
  v_updated   := public.ng_field_date(p, 'updated_on');
  v_published := public.ng_field_bool(p, 'published');

  if v_title is null or char_length(v_title) < 3 or public.ng_slugify(v_title) = '' then
    raise exception 'invalid:title' using errcode = 'P0001';
  end if;
  if coalesce(jsonb_typeof(p -> 'standings'), '') <> 'array'
     or jsonb_array_length(p -> 'standings') not between 1 and 2000 then
    raise exception 'invalid:standings' using errcode = 'P0001';
  end if;
  for item in select value from jsonb_array_elements(p -> 'standings') loop
    v_name := btrim(coalesce(item ->> 'playerName', ''));
    if jsonb_typeof(item) <> 'object'
       or jsonb_typeof(item -> 'position') <> 'number' or (item ->> 'position')::numeric <= 0
       or (item ->> 'position')::numeric <> trunc((item ->> 'position')::numeric)
       or char_length(v_name) not between 2 and 80
       or jsonb_typeof(item -> 'points') <> 'number' or (item ->> 'points')::numeric < 0
       or (item -> 'events' is not null and jsonb_typeof(item -> 'events') <> 'null'
           and (jsonb_typeof(item -> 'events') <> 'number' or (item ->> 'events')::numeric < 0
                or (item ->> 'events')::numeric <> trunc((item ->> 'events')::numeric))) then
      raise exception 'invalid:standings' using errcode = 'P0001';
    end if;
    v_rows := v_rows || jsonb_build_object(
      'position', (item ->> 'position')::int,
      'playerName', v_name,
      'points', (item ->> 'points')::numeric,
      'events', coalesce((item ->> 'events')::int, 0));
  end loop;
  select jsonb_agg(x.v order by (x.v ->> 'position')::int) into v_rows from jsonb_array_elements(v_rows) as x(v);

  if v_key is not null then
    select * into v_old from public.rankings where key = v_key for update;
    if not found then
      raise exception 'ranking_not_found' using errcode = 'P0001';
    end if;
    perform public.ng_assert_fresh(p, v_old.updated_at);
  end if;

  v_base := public.ng_slugify(v_title);
  if v_old.slug is not null and v_old.slug ~ ('^' || v_base || '(-\d+)?$') then
    v_slug := v_old.slug;
  else
    v_slug := public.ng_unique_value('rankings', 'slug', v_base, v_key);
  end if;

  if v_key is null then
    v_key := public.ng_unique_value('rankings', 'key', v_base, null);
    v_created := true;
    insert into public.rankings (key, slug, title, updated_on) values (v_key, v_slug, v_title, v_updated);
  end if;

  update public.rankings set
    slug          = v_slug,
    title         = v_title,
    updated_on    = v_updated,
    series_active = public.ng_field_bool(p, 'series_active'),
    standings     = v_rows,
    published     = v_published,
    updated_at    = now()
  where key = v_key;

  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), case when v_created then 'create_ranking' else 'update_ranking' end,
          jsonb_build_object('key', v_key, 'title', v_title, 'published', v_published));

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug, 'updated_at', now());
end;
$$;

-- -----------------------------------------------------------------------------
-- Giocatori: iscrizioni contate come le vede il giocatore
-- -----------------------------------------------------------------------------

create or replace function public.admin_search_players(p_query text)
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
             where r.user_id = p.id and r.status = 'registered' and e.starts_at > now()
               and e.published and not e.removed),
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
