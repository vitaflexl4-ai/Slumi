-- ============================================================================
-- PAIRVA — Supabase schema, Row Level Security, audit trail, safe-to-spend
-- Run in the Supabase SQL editor (or save as supabase/migrations/0001_init.sql).
-- Status: written, NOT yet executed or tested against a live Supabase project.
-- ============================================================================

-- ---------- 0. Types ---------------------------------------------------------
create domain currency_code as text check (value in ('HTG','USD'));
create type expense_category as enum (
  'Food and groceries','Transportation','Electricity and utilities','Internet and phone',
  'Housing','Health','Personal expenses','Activities and entertainment','Giving','Other');

-- ---------- 1. Identity and shared space -------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  report_currency currency_code not null default 'HTG',
  created_at timestamptz not null default now()
);

create table spaces (                       -- a shared financial space (2 people now, N later)
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create table space_members (
  space_id uuid not null references spaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

-- Helpers used by every policy. SECURITY DEFINER so they can read space_members
-- without recursing into its own policy.
create function is_space_member(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = sid and user_id = (select auth.uid())) $$;

create function is_member_of(sid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = sid and user_id = uid)
  and is_space_member(sid) $$;

create function shares_space_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members a join space_members b on a.space_id = b.space_id
                 where a.user_id = (select auth.uid()) and b.user_id = other) $$;

-- ---------- 2. Money tables --------------------------------------------------
-- Every amount stores its ORIGINAL currency and the rate used when it was saved
-- (rate_used = HTG per 1 USD). Rates are user-entered, never invented, and
-- historical rows are never recomputed when the rate changes.

create table exchange_rates (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  htg_per_usd numeric(12,4) not null check (htg_per_usd > 0),
  effective_on date not null default current_date,
  created_by uuid not null default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);

create table incomes (                      -- always personal; never visible to the partner
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  amount numeric(14,2) not null check (amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  source text not null,
  received_on date not null,
  status text not null default 'received' check (status in ('received','expected')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),   -- person responsible
  scope text not null check (scope in ('personal','shared')),
  amount numeric(14,2) not null check (amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  description text not null,
  category expense_category not null default 'Other',
  spent_on date not null,
  payment_method text,
  notes text,
  created_by uuid not null default auth.uid() references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table budgets (                      -- category = null means overall monthly budget
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  scope text not null check (scope in ('personal','shared')),
  category expense_category,
  limit_amount numeric(14,2) not null check (limit_amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table savings_goals (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  scope text not null check (scope in ('personal','shared')),
  name text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references savings_goals(id) on delete cascade,
  contributed_by uuid not null default auth.uid() references profiles(id),
  amount numeric(14,2) not null check (amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  contributed_on date not null default current_date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table obligations (                  -- upcoming bills: rent, tuition, loans...
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  scope text not null check (scope in ('personal','shared')),
  name text not null,
  amount numeric(14,2) not null check (amount > 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  due_on date not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table fund_snapshots (               -- money the user says they have; NOT a verified balance
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  scope text not null check (scope in ('personal','shared')),
  amount numeric(14,2) not null,
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  as_of date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table savings_commitments (          -- monthly amount the user plans to set aside
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references profiles(id),
  scope text not null check (scope in ('personal','shared')),
  amount numeric(14,2) not null check (amount >= 0),
  currency currency_code not null,
  rate_used numeric(12,4) check (rate_used is null or rate_used > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on expenses (space_id, spent_on);
create index on incomes (space_id, owner_id, received_on);
create index on goal_contributions (goal_id, contributed_on);
create index on obligations (space_id, due_on);

-- ---------- 3. Audit trail and updated_at -----------------------------------
create table audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid,
  action text not null,
  actor uuid,
  changed_at timestamptz not null default now(),
  old_row jsonb,
  new_row jsonb
);
alter table audit_log enable row level security;   -- no policies: only the service role can read it

create function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log(table_name,row_id,action,actor,old_row,new_row)
  values (tg_table_name,
          coalesce((to_jsonb(new)->>'id'),(to_jsonb(old)->>'id'))::uuid,
          tg_op, auth.uid(),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['incomes','expenses','budgets','savings_goals','goal_contributions',
                           'obligations','fund_snapshots','savings_commitments','exchange_rates'] loop
    execute format('create trigger %1$s_audit after insert or update or delete on %1$I
                    for each row execute function audit_row()', t);
  end loop;
  foreach t in array array['incomes','expenses','budgets','savings_goals','obligations',
                           'fund_snapshots','savings_commitments'] loop
    execute format('create trigger %1$s_touch before update on %1$I
                    for each row execute function touch_updated_at()', t);
  end loop;
end $$;

-- ---------- 4. Row Level Security -------------------------------------------
alter table profiles enable row level security;
alter table spaces enable row level security;
alter table space_members enable row level security;
alter table exchange_rates enable row level security;
alter table incomes enable row level security;
alter table goal_contributions enable row level security;

create policy profiles_read  on profiles for select to authenticated
  using (id = (select auth.uid()) or shares_space_with(id));
create policy profiles_write on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy spaces_read on spaces for select to authenticated using (is_space_member(id));
create policy members_read on space_members for select to authenticated using (is_space_member(space_id));
-- No client INSERT/DELETE on spaces or space_members: membership is granted only
-- by the service role (seed script below) or by a future invitation function.

create policy rates_rw on exchange_rates for all to authenticated
  using (is_space_member(space_id))
  with check (is_space_member(space_id) and created_by = (select auth.uid()));

-- Income is private to its owner, always.
create policy incomes_own on incomes for all to authenticated
  using (owner_id = (select auth.uid()) and is_space_member(space_id))
  with check (owner_id = (select auth.uid()) and is_space_member(space_id));

-- Personal rows: owner only. Shared rows: any member of the space.
do $$ declare t text; begin
  foreach t in array array['expenses','budgets','savings_goals','obligations',
                           'fund_snapshots','savings_commitments'] loop
    execute format('alter table %I enable row level security', t);
    execute format($p$create policy %1$s_scoped on %1$I for all to authenticated
      using (is_space_member(space_id) and (scope = 'shared' or owner_id = (select auth.uid())))
      with check (is_space_member(space_id)
                  and (scope = 'shared' or owner_id = (select auth.uid()))
                  and is_member_of(space_id, owner_id))$p$, t);
  end loop;
end $$;

-- Contributions inherit visibility from their goal (the sub-select is itself RLS-filtered).
create policy contrib_rw on goal_contributions for all to authenticated
  using (exists (select 1 from savings_goals g where g.id = goal_id))
  with check (contributed_by = (select auth.uid())
              and exists (select 1 from savings_goals g where g.id = goal_id));

-- Safe deletion: clients soft-delete (set deleted_at). Hard DELETE is not granted.
revoke delete on incomes, expenses, budgets, savings_goals, goal_contributions,
                 obligations, fund_snapshots, savings_commitments from authenticated;

-- ---------- 5. Daily safe-to-spend (see calculation doc below) --------------
create function to_report(amt numeric, cur text, rate numeric, rep text) returns numeric
language sql immutable as $$
  select case when cur = rep then amt
              when rate is null then null           -- cannot convert: flagged, never guessed
              when cur = 'USD' then amt * rate
              else amt / rate end $$;

-- SECURITY INVOKER: runs as the caller, so RLS limits it to rows they may see.
create function safe_to_spend(p_space uuid, p_scope text, p_report text default 'HTG',
                              p_today date default current_date) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  me uuid := auth.uid();
  mstart date := date_trunc('month', p_today)::date;
  mend date := (date_trunc('month', p_today) + interval '1 month - 1 day')::date;
  days int := (mend - p_today) + 1;
  f fund_snapshots; c savings_commitments;
  v_inc numeric := 0; v_exp numeric := 0; v_sav numeric := 0; v_com numeric := 0;
  v_mon numeric := 0; v_res numeric := 0; v_funds numeric; v_av numeric; v_disc numeric;
  bad int := 0; k int;
begin
  if p_scope not in ('personal','shared') then raise exception 'scope must be personal or shared'; end if;

  select * into f from fund_snapshots
   where space_id = p_space and scope = p_scope and deleted_at is null
     and (p_scope = 'shared' or owner_id = me)
   order by as_of desc, created_at desc limit 1;
  if not found then
    return jsonb_build_object('complete', false, 'days_left', days,
                              'missing', 'Current funds have not been entered');
  end if;
  v_funds := to_report(f.amount, f.currency, f.rate_used, p_report);
  if v_funds is null then bad := bad + 1; end if;

  -- Only CONFIRMED income after the funds snapshot date; expected income never counts.
  if p_scope = 'personal' then
    select coalesce(sum(to_report(amount,currency,rate_used,p_report)),0),
           count(*) filter (where to_report(amount,currency,rate_used,p_report) is null)
      into v_inc, k from incomes
     where space_id = p_space and owner_id = me and status = 'received'
       and received_on > f.as_of and deleted_at is null;
    bad := bad + k;
  end if;

  select coalesce(sum(to_report(amount,currency,rate_used,p_report)),0),
         count(*) filter (where to_report(amount,currency,rate_used,p_report) is null)
    into v_exp, k from expenses
   where space_id = p_space and scope = p_scope and (p_scope = 'shared' or owner_id = me)
     and spent_on > f.as_of and deleted_at is null;
  bad := bad + k;

  select coalesce(sum(to_report(x.amount,x.currency,x.rate_used,p_report)) filter (where x.contributed_on > f.as_of),0),
         coalesce(sum(to_report(x.amount,x.currency,x.rate_used,p_report)) filter (where x.contributed_on >= mstart),0),
         count(*) filter (where to_report(x.amount,x.currency,x.rate_used,p_report) is null)
    into v_sav, v_mon, k
    from goal_contributions x join savings_goals g on g.id = x.goal_id
   where g.space_id = p_space and g.scope = p_scope and (p_scope = 'shared' or g.owner_id = me)
     and x.deleted_at is null;
  bad := bad + k;

  select coalesce(sum(to_report(amount,currency,rate_used,p_report)),0),
         count(*) filter (where to_report(amount,currency,rate_used,p_report) is null)
    into v_com, k from obligations
   where space_id = p_space and scope = p_scope and (p_scope = 'shared' or owner_id = me)
     and paid_at is null and due_on between p_today and mend and deleted_at is null;
  bad := bad + k;

  select * into c from savings_commitments
   where space_id = p_space and scope = p_scope and (p_scope = 'shared' or owner_id = me)
     and deleted_at is null order by created_at desc limit 1;
  if found then
    v_res := to_report(c.amount, c.currency, c.rate_used, p_report);
    if v_res is null then bad := bad + 1; v_res := 0;
    else v_res := greatest(0, v_res - v_mon); end if;   -- already saved this month reduces the reserve
  end if;

  if bad > 0 then
    return jsonb_build_object('complete', false, 'days_left', days,
      'missing', bad || ' amount(s) need an exchange rate; no figure is shown');
  end if;

  v_av := v_funds + v_inc - v_exp - v_sav;
  v_disc := v_av - v_com - v_res;
  return jsonb_build_object('complete', true, 'currency', p_report, 'days_left', days,
    'funds_entered', v_funds, 'income_received_since', v_inc, 'spent_since', v_exp,
    'saved_since', v_sav, 'available', v_av, 'committed_obligations', v_com,
    'reserved_savings', v_res, 'discretionary', v_disc, 'daily', round(v_disc / days, 2));
end $$;

-- ---------- 6. Version 2 groundwork: WhatsApp assistant (tables only) -------
-- Nothing here is active in MVP. The webhook (Cloudflare Worker / Edge Function)
-- will use the SERVICE ROLE key server-side only and must never run in the browser.
create table messaging_identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  channel text not null default 'whatsapp' check (channel in ('whatsapp')),
  phone_e164 text not null unique check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  verified_at timestamptz,                    -- set only after the user confirms a code
  created_at timestamptz not null default now()
);
create table pending_entries (              -- AI-parsed drafts awaiting the user's confirmation
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  source text not null check (source in ('whatsapp_text','whatsapp_receipt')),
  raw_text text,
  media_path text,
  parsed jsonb not null,                      -- e.g. {"amount":750,"currency":"HTG","category":"Food and groceries"}
  confidence numeric(3,2),
  status text not null default 'needs_confirmation'
    check (status in ('needs_confirmation','confirmed','rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table messaging_identities enable row level security;
alter table pending_entries enable row level security;
create policy ident_read on messaging_identities for select to authenticated using (user_id = (select auth.uid()));
create policy pending_read on pending_entries for select to authenticated using (user_id = (select auth.uid()));
create policy pending_resolve on pending_entries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- 7. Creating the two initial users -------------------------------
-- 1) Supabase dashboard > Authentication > Users > "Add user" (email + password) x2.
--    Turn OFF public sign-ups (Authentication > Providers > Email) afterwards.
-- 2) Replace the two emails below and run this block once in the SQL editor
--    (it runs as postgres, bypassing RLS, which is intended for setup only).
--
-- insert into profiles (id, display_name)
--   select id, split_part(email,'@',1) from auth.users where email in ('USER_A@example.com','USER_B@example.com');
-- with s as (insert into spaces (name, created_by)
--   select 'Our shared space', id from auth.users where email = 'USER_A@example.com' returning id)
-- insert into space_members (space_id, user_id, role)
--   select s.id, u.id, case when u.email = 'USER_A@example.com' then 'owner' else 'member' end
--   from s, auth.users u where u.email in ('USER_A@example.com','USER_B@example.com');

-- ---------- 8. Calculation rules (documentation) ----------------------------
-- available      = funds entered (as of date D)
--                + income with status 'received' dated after D     (expected income: never)
--                - expenses dated after D - goal contributions dated after D
-- committed      = unpaid obligations due from today to month end
-- reserved       = max(0, monthly savings commitment - contributed this month)
-- discretionary  = available - committed - reserved
-- daily          = discretionary / days left in month (today counts)
-- Any amount that cannot be converted (no stored rate) makes the result
-- incomplete: the function returns complete=false and no daily figure.
-- The output is an estimate from user-entered data, not a verified bank balance.
