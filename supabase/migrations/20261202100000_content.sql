-- =============================================================================
-- Pannello admin unico, passi 2–3: i contenuti del sito passano nel database
-- (piano B, documentazione/piano-pannello-admin.md).
--
-- events    tornei del palinsesto. Prima era una copia dei file
--           content/eventi aggiornata a ogni deploy (sync_events): ora è
--           l'unica fonte. Chiavi, iscrizioni e registro restano invariati.
-- series    series / festival su più giorni, con i tornei collegati
-- news      notizie
-- rankings  classifiche
-- media     cartella pubblica di Storage per le nuove locandine e immagini
--           (quelle già pubblicate restano nei file del sito, in /public)
--
-- Lettura: chiunque vede solo i contenuti pubblicati; gli admin anche le
-- bozze. Scrittura: solo admin, con le funzioni admin_save_* e
-- admin_delete_*, che controllano i dati, generano chiave e indirizzo e
-- scrivono nel registro attività.
-- =============================================================================

create extension if not exists unaccent with schema extensions;

-- -----------------------------------------------------------------------------
-- Aiuti comuni (usati solo dalle funzioni admin, nessun accesso diretto)
-- -----------------------------------------------------------------------------

-- Come slugify() del sito: minuscole, senza accenti, solo lettere e numeri
-- separati da trattini.
create function public.ng_slugify(p text)
returns text
language sql
stable
set search_path = ''
as $$
  select btrim(regexp_replace(lower(extensions.unaccent(coalesce(p, ''))), '[^a-z0-9]+', '-', 'g'), '-');
$$;

-- Primo valore libero tra base, base-2, base-3… nella colonna indicata
-- (slug o key), escludendo la riga stessa (p_key).
create function public.ng_unique_value(p_table text, p_column text, p_base text, p_key text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  candidate text := p_base;
  n int := 1;
  taken boolean;
begin
  loop
    execute format('select exists (select 1 from public.%I where %I = $1 and key is distinct from $2)', p_table, p_column)
      into taken using candidate, p_key;
    exit when not taken;
    n := n + 1;
    candidate := p_base || '-' || n;
  end loop;
  return candidate;
end;
$$;

-- Lettura dei campi dal modulo del pannello. Ogni errore è "invalid:<campo>":
-- il pannello controlla tutto prima di salvare, questi sono solo paletti.
create function public.ng_field_text(p jsonb, k text, max_len int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text;
begin
  if p -> k is null or jsonb_typeof(p -> k) = 'null' then
    return null;
  end if;
  if jsonb_typeof(p -> k) <> 'string' then
    raise exception 'invalid:%', k using errcode = 'P0001';
  end if;
  v := nullif(btrim(p ->> k), '');
  if char_length(v) > max_len then
    raise exception 'invalid:%', k using errcode = 'P0001';
  end if;
  return v;
end;
$$;

create function public.ng_field_number(p jsonb, k text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  t text := jsonb_typeof(p -> k);
  s text;
begin
  if t is null or t = 'null' then
    return null;
  end if;
  if t = 'number' then
    return (p ->> k)::numeric;
  end if;
  if t = 'string' then
    s := replace(btrim(p ->> k), ',', '.');
    if s = '' then
      return null;
    end if;
    if s ~ '^\d+(\.\d+)?$' then
      return s::numeric;
    end if;
  end if;
  raise exception 'invalid:%', k using errcode = 'P0001';
end;
$$;

create function public.ng_field_bool(p jsonb, k text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p -> k is null or jsonb_typeof(p -> k) = 'null' then
    return false;
  end if;
  if jsonb_typeof(p -> k) <> 'boolean' then
    raise exception 'invalid:%', k using errcode = 'P0001';
  end if;
  return (p ->> k)::boolean;
end;
$$;

create function public.ng_field_date(p jsonb, k text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  s text := p ->> k;
begin
  if s is null or s !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'invalid:%', k using errcode = 'P0001';
  end if;
  begin
    return s::date;
  exception when others then
    raise exception 'invalid:%', k using errcode = 'P0001';
  end;
end;
$$;

-- Locandine e immagini: percorsi del sito (/eventi/…, già pubblicati) o file
-- della cartella "media" di Supabase Storage. Al massimo 12.
create function public.ng_field_images(p jsonb)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  list text[] := '{}';
  item jsonb;
begin
  if p -> 'images' is null or jsonb_typeof(p -> 'images') = 'null' then
    return list;
  end if;
  if jsonb_typeof(p -> 'images') <> 'array' or jsonb_array_length(p -> 'images') > 12 then
    raise exception 'invalid:images' using errcode = 'P0001';
  end if;
  for item in select value from jsonb_array_elements(p -> 'images') loop
    if jsonb_typeof(item) <> 'string'
       or position('..' in item #>> '{}') > 0
       or (item #>> '{}') !~ '^(/[A-Za-z0-9._~/-]+|https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/media/[A-Za-z0-9._~/-]+)$' then
      raise exception 'invalid:images' using errcode = 'P0001';
    end if;
    list := list || (item #>> '{}');
  end loop;
  return list;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tabelle
-- -----------------------------------------------------------------------------

create table public.series (
  -- Chiave stabile, scelta alla creazione: i tornei si collegano a questa.
  key          text primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (char_length(title) between 3 and 120),
  start_date   date not null,
  end_date     date not null,
  guaranteed   numeric(12, 2) check (guaranteed >= 0),
  description  text check (char_length(description) <= 5000),
  images       text[] not null default '{}',
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint series_dates check (end_date >= start_date)
);

comment on table public.series is 'Series / festival su più giorni (pagina /tornei/serie/<slug>).';

alter table public.events
  add column buy_in          numeric(10, 2) not null default 0 check (buy_in >= 0),
  add column guaranteed      numeric(12, 2) check (guaranteed >= 0),
  add column starting_stack  integer check (starting_stack > 0),
  add column first_prize     numeric(12, 2) check (first_prize >= 0),
  add column special_price   integer check (special_price >= 0),
  add column level_duration  text check (level_duration ~ '^\d+(/\d+)*$'),
  add column series_key      text references public.series (key) on update cascade on delete set null,
  add column phase           text check (char_length(phase) <= 40),
  add column description     text check (char_length(description) <= 5000),
  add column images          text[] not null default '{}',
  -- Bozza (false) = non compare sul sito e non si possono fare iscrizioni.
  -- I tornei già presenti sono online, quindi partono pubblicati.
  add column published       boolean not null default true,
  add column created_at      timestamptz not null default now(),
  add column updated_at      timestamptz not null default now();

alter table public.events alter column published set default false;
alter table public.events drop column synced_at;
alter table public.events add constraint events_title_len check (char_length(title) between 3 and 120);
create unique index events_slug_key on public.events (slug);
create index events_series_idx on public.events (series_key);

comment on table public.events is 'Tornei del palinsesto. La chiave (key) non cambia mai: le iscrizioni sono collegate a quella.';
comment on column public.events.key is 'Chiave stabile, scelta alla creazione (AAAA-MM-GG-titolo). Non cambia se si modificano titolo o data.';
comment on column public.events.removed is 'Torneo eliminato con iscrizioni: sparisce dal sito, le iscrizioni restano.';

create table public.news (
  key          text primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (char_length(title) between 3 and 160),
  date         date not null,
  category     text not null check (category in ('Risultati', 'Comunicato', 'Evento speciale')),
  excerpt      text not null check (char_length(excerpt) between 10 and 300),
  -- Un elemento per paragrafo.
  body         text[] not null check (cardinality(body) between 1 and 100),
  images       text[] not null default '{}',
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.news is 'Notizie (pagine /news e /news/<slug>).';

create table public.rankings (
  key            text primary key,
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title          text not null check (char_length(title) between 3 and 120),
  -- Data di ultimo aggiornamento mostrata sul sito.
  updated_on     date not null,
  series_active  boolean not null default true,
  -- Righe [{position, playerName, points, events}], in ordine di posizione.
  standings      jsonb not null default '[]'::jsonb check (jsonb_typeof(standings) = 'array'),
  published      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.rankings is 'Classifiche (pagina /classifiche).';

-- -----------------------------------------------------------------------------
-- Lettura: pubblicati per tutti, bozze solo per gli admin
-- -----------------------------------------------------------------------------

drop policy "tornei: lettura pubblica" on public.events;
create policy "tornei: pubblicati" on public.events
  for select to anon using (published);
create policy "tornei: pubblicati o admin" on public.events
  for select to authenticated using (published or (select public.is_admin()));

alter table public.series   enable row level security;
alter table public.news     enable row level security;
alter table public.rankings enable row level security;

revoke all on public.series, public.news, public.rankings from anon, authenticated;
grant select on public.series, public.news, public.rankings to anon, authenticated;

create policy "series: pubblicate" on public.series for select to anon using (published);
create policy "series: pubblicate o admin" on public.series
  for select to authenticated using (published or (select public.is_admin()));
create policy "news: pubblicate" on public.news for select to anon using (published);
create policy "news: pubblicate o admin" on public.news
  for select to authenticated using (published or (select public.is_admin()));
create policy "classifiche: pubblicate" on public.rankings for select to anon using (published);
create policy "classifiche: pubblicate o admin" on public.rankings
  for select to authenticated using (published or (select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Iscrizioni: niente iscrizioni ai tornei in bozza
-- -----------------------------------------------------------------------------

create or replace function public.register_for_event(p_event_key text, p_source text default 'web')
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
  if not found or ev.removed or not ev.published then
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

-- -----------------------------------------------------------------------------
-- Tornei
-- -----------------------------------------------------------------------------

-- Salva un torneo (nuovo se "key" è vuota). Indirizzo come prima:
-- titolo-GG-MM, con l'anno (e poi -2, -3…) se è già usato da un altro torneo.
-- Se titolo e data non cambiano, l'indirizzo resta quello di prima.
create function public.admin_save_event(p jsonb)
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

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug);
end;
$$;

-- Elimina un torneo. Se ha iscrizioni (anche annullate) non lo cancella: lo
-- toglie dal sito e tiene le iscrizioni. Risponde "deleted" o "hidden".
create function public.admin_delete_event(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev public.events;
  result text;
begin
  perform public.assert_admin();
  select * into ev from public.events where key = p_key for update;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.registrations where event_key = p_key) then
    update public.events set removed = true, updated_at = now() where key = p_key;
    result := 'hidden';
  else
    delete from public.events where key = p_key;
    result := 'deleted';
  end if;
  insert into public.audit_log (admin_id, action, event_key, details)
  values ((select auth.uid()), 'delete_event', p_key, jsonb_build_object('title', ev.title, 'result', result));
  return jsonb_build_object('result', result, 'slug', ev.slug);
end;
$$;

-- Rimette sul sito un torneo eliminato che aveva iscrizioni.
create function public.admin_restore_event(p_key text)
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
  return jsonb_build_object('slug', ev.slug);
end;
$$;

-- -----------------------------------------------------------------------------
-- Series
-- -----------------------------------------------------------------------------

-- Indirizzo: titolo-AAAA (anno di inizio), come prima.
create function public.admin_save_series(p jsonb)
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

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug);
end;
$$;

-- Elimina una series: i tornei collegati restano, senza series né fase.
create function public.admin_delete_series(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.series;
begin
  perform public.assert_admin();
  update public.events set phase = null, updated_at = now() where series_key = p_key;
  delete from public.series where key = p_key returning * into s;
  if not found then
    raise exception 'series_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), 'delete_series', jsonb_build_object('key', p_key, 'title', s.title));
  return jsonb_build_object('slug', s.slug);
end;
$$;

-- -----------------------------------------------------------------------------
-- News
-- -----------------------------------------------------------------------------

-- Indirizzo: titolo-GG-MM, con l'anno (e poi -2…) se è già usato.
create function public.admin_save_news(p jsonb)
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

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug);
end;
$$;

create function public.admin_delete_news(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.news;
begin
  perform public.assert_admin();
  delete from public.news where key = p_key returning * into n;
  if not found then
    raise exception 'news_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), 'delete_news', jsonb_build_object('key', p_key, 'title', n.title));
  return jsonb_build_object('slug', n.slug);
end;
$$;

-- -----------------------------------------------------------------------------
-- Classifiche
-- -----------------------------------------------------------------------------

-- Righe: [{position, playerName, points, events}], al massimo 2.000,
-- salvate in ordine di posizione.
create function public.admin_save_ranking(p jsonb)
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

  return jsonb_build_object('key', v_key, 'slug', v_slug, 'previous_slug', v_old.slug);
end;
$$;

create function public.admin_delete_ranking(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rankings;
begin
  perform public.assert_admin();
  delete from public.rankings where key = p_key returning * into r;
  if not found then
    raise exception 'ranking_not_found' using errcode = 'P0001';
  end if;
  insert into public.audit_log (admin_id, action, details)
  values ((select auth.uid()), 'delete_ranking', jsonb_build_object('key', p_key, 'title', r.title));
  return jsonb_build_object('slug', r.slug);
end;
$$;

-- -----------------------------------------------------------------------------
-- Portale e registro: bozze riconoscibili, titoli anche dei contenuti eliminati
-- -----------------------------------------------------------------------------

drop function public.admin_events();
create function public.admin_events()
returns table (
  key text, slug text, title text, starts_at timestamptz,
  registrations_open boolean, removed boolean, published boolean, registered_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select e.key, e.slug, e.title, e.starts_at, e.registrations_open, e.removed, e.published,
           (select count(*) from public.registrations r where r.event_key = e.key and r.status = 'registered')
      from public.events e
     where e.starts_at > now() - interval '60 days'
        or exists (select 1 from public.registrations r where r.event_key = e.key and r.status = 'registered' and e.starts_at > now() - interval '12 months')
     order by e.starts_at;
end;
$$;

create or replace function public.admin_audit_log(p_limit int default 100)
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
           coalesce(e.title, a.details ->> 'title', a.event_key),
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
-- La copia dei tornei dai file non serve più
-- -----------------------------------------------------------------------------

drop function if exists public.sync_events(jsonb, boolean, boolean);

-- -----------------------------------------------------------------------------
-- Storage: cartella pubblica "media" (solo immagini, max 5 MB ciascuna)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "media: caricamento admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and (select public.is_admin()));
create policy "media: modifica admin" on storage.objects
  for update to authenticated using (bucket_id = 'media' and (select public.is_admin()));
create policy "media: eliminazione admin" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and (select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Permessi
-- -----------------------------------------------------------------------------

revoke execute on function public.ng_slugify(text)                           from public, anon, authenticated;
revoke execute on function public.ng_unique_value(text, text, text, text)    from public, anon, authenticated;
revoke execute on function public.ng_field_text(jsonb, text, int)            from public, anon, authenticated;
revoke execute on function public.ng_field_number(jsonb, text)               from public, anon, authenticated;
revoke execute on function public.ng_field_bool(jsonb, text)                 from public, anon, authenticated;
revoke execute on function public.ng_field_date(jsonb, text)                 from public, anon, authenticated;
revoke execute on function public.ng_field_images(jsonb)                     from public, anon, authenticated;

revoke execute on function public.admin_save_event(jsonb)      from public, anon;
revoke execute on function public.admin_delete_event(text)     from public, anon;
revoke execute on function public.admin_restore_event(text)    from public, anon;
revoke execute on function public.admin_save_series(jsonb)     from public, anon;
revoke execute on function public.admin_delete_series(text)    from public, anon;
revoke execute on function public.admin_save_news(jsonb)       from public, anon;
revoke execute on function public.admin_delete_news(text)      from public, anon;
revoke execute on function public.admin_save_ranking(jsonb)    from public, anon;
revoke execute on function public.admin_delete_ranking(text)   from public, anon;
revoke execute on function public.admin_events()               from public, anon;

grant execute on function public.admin_save_event(jsonb)      to authenticated;
grant execute on function public.admin_delete_event(text)     to authenticated;
grant execute on function public.admin_restore_event(text)    to authenticated;
grant execute on function public.admin_save_series(jsonb)     to authenticated;
grant execute on function public.admin_delete_series(text)    to authenticated;
grant execute on function public.admin_save_news(jsonb)       to authenticated;
grant execute on function public.admin_delete_news(text)      to authenticated;
grant execute on function public.admin_save_ranking(jsonb)    to authenticated;
grant execute on function public.admin_delete_ranking(text)   to authenticated;
grant execute on function public.admin_events()               to authenticated;
