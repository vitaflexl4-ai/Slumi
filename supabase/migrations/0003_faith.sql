-- SLUMI — Daily Bible Encouragement, favorites, recently shown, Financial Foundation.
-- Run after slumi_ranks.sql. Written, not yet run or tested.
-- Seed bible_verses from the 31 verses and 12 category notes in the prototype
-- (pairva.html: VS, VC, NT arrays), after checking each against a KJV source.

create table bible_categories (
  id smallint primary key,
  name text not null unique,
  reflection text not null,          -- application note, not Scripture
  daily_reminder text not null
);
create table bible_verses (
  id uuid primary key default gen_random_uuid(),
  category_id smallint not null references bible_categories(id),
  reference text not null,
  translation text not null default 'KJV',
  text text not null,
  active boolean not null default true,
  unique (reference, translation)
);
-- Favorites: personal by default; shared = visible to the other member of the space.
create table verse_favorites (
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  verse_id uuid not null references bible_verses(id),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, verse_id)
);
-- Recently shown, per user. The app prefers verses not in the latest rows.
create table verse_views (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  verse_id uuid not null references bible_verses(id),
  viewed_at timestamptz not null default now()
);
create index on verse_views (user_id, viewed_at desc);
-- Our Financial Foundation: one commitment per principle for the shared space.
create table foundation_commitments (
  space_id uuid not null references spaces(id) on delete cascade,
  principle text not null,
  commitment text,
  agreed boolean not null default false,
  updated_by uuid default auth.uid() references profiles(id),
  updated_at timestamptz not null default now(),
  primary key (space_id, principle)
);

alter table bible_categories enable row level security;
alter table bible_verses enable row level security;
alter table verse_favorites enable row level security;
alter table verse_views enable row level security;
alter table foundation_commitments enable row level security;

create policy cat_read on bible_categories for select to authenticated using (true);
create policy verse_read on bible_verses for select to authenticated using (active);
create policy fav_read on verse_favorites for select to authenticated
  using (user_id = (select auth.uid()) or (shared and is_space_member(space_id)));
create policy fav_write on verse_favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_space_member(space_id));
create policy views_own on verse_views for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy foundation_rw on foundation_commitments for all to authenticated
  using (is_space_member(space_id)) with check (is_space_member(space_id));
-- Verses and categories have no client write policies: only the service role edits the library.
