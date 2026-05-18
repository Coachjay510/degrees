-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ── people ──────────────────────────────────────────────────────────
create table if not exists people (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  image_url   text,
  wikidata_id text unique,
  spotify_id  text unique,
  type        text not null default 'public' check (type in ('user','celebrity','public')),
  bio         text,
  user_id     uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index on people(user_id);
create index on people(wikidata_id);
create index on people(spotify_id);

alter table people enable row level security;

create policy "public read people"
  on people for select using (true);

create policy "users insert own person"
  on people for insert with check (auth.uid() = user_id);

create policy "users update own person"
  on people for update using (auth.uid() = user_id);

-- ── connections ─────────────────────────────────────────────────────
create table if not exists connections (
  id           uuid primary key default gen_random_uuid(),
  person_a_id  uuid not null references people(id) on delete cascade,
  person_b_id  uuid not null references people(id) on delete cascade,
  relationship text not null,
  label        text not null,
  verified     boolean not null default false,
  proof_url    text,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint no_self_loop check (person_a_id <> person_b_id),
  constraint unique_pair unique (person_a_id, person_b_id)
);

create index on connections(person_a_id);
create index on connections(person_b_id);

alter table connections enable row level security;

create policy "public read verified connections"
  on connections for select using (verified = true);

create policy "users read own unverified"
  on connections for select using (auth.uid() = created_by);

create policy "auth users insert"
  on connections for insert with check (auth.uid() = created_by);

-- ── connection_requests ─────────────────────────────────────────────
create table if not exists connection_requests (
  id             uuid primary key default gen_random_uuid(),
  from_person_id uuid not null references people(id) on delete cascade,
  to_person_id   uuid not null references people(id) on delete cascade,
  relationship   text not null,
  label          text not null,
  message        text,
  status         text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at     timestamptz not null default now()
);

alter table connection_requests enable row level security;

create policy "parties read own requests"
  on connection_requests for select using (
    auth.uid() in (
      select user_id from people where id = from_person_id
      union
      select user_id from people where id = to_person_id
    )
  );

create policy "auth users send requests"
  on connection_requests for insert with check (
    auth.uid() = (select user_id from people where id = from_person_id)
  );

create policy "requestee updates status"
  on connection_requests for update using (
    auth.uid() = (select user_id from people where id = to_person_id)
  );

-- ── profiles (thin wrapper on auth.users) ──────────────────────────
create table if not exists profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  person_id  uuid references people(id) on delete set null,
  username   text unique,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "public read profiles"
  on profiles for select using (true);

create policy "users update own profile"
  on profiles for update using (auth.uid() = id);

-- auto-create profile on signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
