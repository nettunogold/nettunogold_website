-- =============================================================================
-- Fase 7.1 — Account dei giocatori
--
-- Tabelle:
--   profiles  un profilo per ogni account (creato in automatico al primo accesso)
--   admins    chi può entrare nei pannelli di gestione (D8: solo due admin)
--
-- La regola "profilo completo" sta in UN SOLO punto: profile_missing_fields().
-- Per aggiungere in futuro un campo obbligatorio:
--   1. aggiungere la colonna a profiles;
--   2. aggiungere una riga in profile_missing_fields();
--   3. aggiungere il campo al form del sito/app.
-- Chi ha già un account compilerà solo il campo nuovo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabelle
-- -----------------------------------------------------------------------------

create table public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  email                 text,
  first_name            text,
  last_name             text,
  birth_date            date,
  -- Formato internazionale, es. +393331234567. Un account per numero.
  phone                 text,
  privacy_accepted_at   timestamptz,
  marketing_consent     boolean not null default false,
  marketing_consent_at  timestamptz,
  -- Prima volta in cui il profilo è risultato completo. Da quel momento nome,
  -- cognome e data di nascita li può correggere solo un admin.
  completed_at          timestamptz,
  status                text not null default 'active' check (status in ('active', 'blocked')),
  admin_note            text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint profiles_first_name_len check (first_name is null or char_length(first_name) between 1 and 60),
  constraint profiles_last_name_len  check (last_name  is null or char_length(last_name)  between 1 and 60),
  constraint profiles_phone_format   check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  constraint profiles_birth_date_min check (birth_date is null or birth_date >= date '1900-01-01')
);

create unique index profiles_phone_key on public.profiles (phone);

comment on table public.profiles is 'Profilo dei giocatori. Uno per account, creato al primo accesso.';

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);

comment on table public.admins is 'Account con accesso ai pannelli di gestione. Si modifica solo dalla dashboard di Supabase.';

-- -----------------------------------------------------------------------------
-- Funzioni di supporto
-- -----------------------------------------------------------------------------

-- Vero se l'utente collegato è un admin.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- L'UNICA definizione di "profilo completo": elenca i campi che mancano.
-- Le chiavi sono le stesse usate dal form del sito.
create function public.profile_missing_fields(p public.profiles)
returns text[]
language sql
stable
set search_path = ''
as $$
  select array_remove(array[
    case when p.first_name          is null then 'first_name' end,
    case when p.last_name           is null then 'last_name'  end,
    case when p.birth_date          is null then 'birth_date' end,
    case when p.phone               is null then 'phone'      end,
    case when p.email               is null then 'email'      end,
    case when p.privacy_accepted_at is null then 'privacy'    end
  ], null);
$$;

-- Campi mancanti del profilo dell'utente collegato (usata dal sito).
create function public.my_missing_fields()
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  select public.profile_missing_fields(p) from public.profiles p where p.id = (select auth.uid());
$$;

-- Vero se il profilo indicato è completo (servirà alle iscrizioni, fase 7.2).
create function public.is_profile_complete(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select cardinality(public.profile_missing_fields(p)) = 0 from public.profiles p where p.id = uid),
    false
  );
$$;

-- -----------------------------------------------------------------------------
-- Controlli su ogni salvataggio del profilo
-- -----------------------------------------------------------------------------

create function public.profiles_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Il giocatore stesso (non un admin, non il sistema).
  is_player boolean := (select auth.uid()) is not null and not public.is_admin();
begin
  -- Pulizia dei testi.
  new.first_name := nullif(btrim(regexp_replace(new.first_name, '\s+', ' ', 'g')), '');
  new.last_name  := nullif(btrim(regexp_replace(new.last_name,  '\s+', ' ', 'g')), '');
  new.phone      := nullif(btrim(new.phone), '');

  if tg_op = 'UPDATE' and is_player then
    -- Campi che il giocatore non può toccare.
    new.id           := old.id;
    new.email        := old.email;
    new.status       := old.status;
    new.admin_note   := old.admin_note;
    new.completed_at := old.completed_at;
    new.created_at   := old.created_at;

    -- Dopo il primo salvataggio completo, i dati anagrafici sono bloccati.
    if old.completed_at is not null and (
         new.first_name is distinct from old.first_name
      or new.last_name  is distinct from old.last_name
      or new.birth_date is distinct from old.birth_date
    ) then
      raise exception 'locked_fields' using
        errcode = 'P0001',
        hint = 'Nome, cognome e data di nascita li può correggere solo il club.';
    end if;

    -- L'accettazione della privacy si registra una volta, con l'ora del server.
    if old.privacy_accepted_at is not null then
      new.privacy_accepted_at := old.privacy_accepted_at;
    elsif new.privacy_accepted_at is not null then
      new.privacy_accepted_at := now();
    end if;
  end if;

  -- Data e ora del consenso promozionale, a ogni cambio.
  if tg_op = 'INSERT' or new.marketing_consent is distinct from old.marketing_consent then
    new.marketing_consent_at := case when new.marketing_consent then now() else null end;
  end if;

  -- Maggiore età.
  if new.birth_date is not null then
    if new.birth_date > current_date then
      raise exception 'invalid_birth_date' using errcode = 'P0001';
    end if;
    if new.birth_date > (current_date - interval '18 years')::date then
      raise exception 'underage' using errcode = 'P0001';
    end if;
  end if;

  if new.completed_at is null and cardinality(public.profile_missing_fields(new)) = 0 then
    new.completed_at := now();
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- -----------------------------------------------------------------------------
-- Collegamento con gli account di Supabase Auth
-- -----------------------------------------------------------------------------

-- Al primo accesso crea il profilo. Con Google precompila nome e cognome,
-- che il giocatore conferma o corregge.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text  := btrim(coalesce(meta ->> 'full_name', meta ->> 'name', ''));
  given     text  := nullif(btrim(coalesce(meta ->> 'given_name', '')), '');
  family    text  := nullif(btrim(coalesce(meta ->> 'family_name', '')), '');
begin
  if given is null and full_name <> '' then
    given  := split_part(full_name, ' ', 1);
    family := nullif(btrim(substr(full_name, char_length(given) + 1)), '');
  end if;

  insert into public.profiles (id, email, first_name, last_name)
  values (new.id, new.email, left(given, 60), left(family, 60))
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Tiene allineata l'email del profilo quando cambia quella dell'account.
create function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Account già esistenti prima di questa migrazione (es. utenti di prova).
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Elimina account (obbligatorio per il GDPR e per Apple)
-- -----------------------------------------------------------------------------

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

-- -----------------------------------------------------------------------------
-- Permessi e regole di accesso (Row Level Security)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.admins   enable row level security;

-- Nessun accesso per i visitatori non collegati.
revoke all on public.profiles from anon, authenticated;
revoke all on public.admins   from anon, authenticated;

-- I giocatori collegati leggono il proprio profilo e modificano solo questi campi.
grant select on public.profiles to authenticated;
grant update (first_name, last_name, birth_date, phone, privacy_accepted_at, marketing_consent)
  on public.profiles to authenticated;

create policy "profilo: lettura propria o admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profilo: modifica propria o admin"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

-- admins: nessuna policy, quindi nessun accesso dal sito. Si gestisce dalla dashboard.

-- Funzioni: per default Postgres le rende eseguibili da tutti.
revoke execute on function public.is_admin()                               from public, anon;
revoke execute on function public.profile_missing_fields(public.profiles)  from public, anon;
revoke execute on function public.my_missing_fields()                      from public, anon;
revoke execute on function public.is_profile_complete(uuid)                from public, anon, authenticated;
revoke execute on function public.profiles_before_write()                  from public, anon, authenticated;
revoke execute on function public.handle_new_user()                        from public, anon, authenticated;
revoke execute on function public.handle_user_email_change()               from public, anon, authenticated;
revoke execute on function public.delete_my_account()                      from public, anon;

grant execute on function public.is_admin()          to authenticated;
grant execute on function public.profile_missing_fields(public.profiles) to authenticated;
grant execute on function public.my_missing_fields() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
