-- ============================================================================
-- SLUMI — savings ranks, achievements, email notification logs
-- Run AFTER pairva_schema.sql (same Supabase project). Written, not yet run or tested.
-- Rank logic lives in the database so it is atomic: a rank, achievement and
-- notification row are created in the SAME transaction as the contribution,
-- computed from the verified stored balance. Nothing is emailed unless that commits.
-- ============================================================================

create table rank_progression (
  rank_index smallint primary key,
  name text not null,
  min_pct numeric not null
);
insert into rank_progression values
  (0,'Seed',0),(1,'Starter',5),(2,'Builder',15),(3,'Saver',25),(4,'Climber',40),
  (5,'Achiever',55),(6,'Champion',70),(7,'Elite',85),(8,'Goal Keeper',100);
alter table rank_progression enable row level security;
create policy rank_read on rank_progression for select to authenticated using (true);

alter table savings_goals add column current_rank smallint not null default 0 references rank_progression(rank_index);

-- Contributions: deposits, withdrawals and corrections are all signed rows on the goal's own
-- balance. Expenses live in a different table and can never reach this one.
alter table goal_contributions drop constraint goal_contributions_amount_check;
alter table goal_contributions add column kind text not null default 'deposit'
  check (kind in ('deposit','withdrawal','correction'));
alter table goal_contributions add constraint goal_contributions_sign_check check (
  (kind = 'deposit' and amount > 0) or (kind = 'withdrawal' and amount < 0) or (kind = 'correction' and amount <> 0));

-- Contribution currency must match the goal, and the balance can never go below zero.
create function guard_contribution() returns trigger language plpgsql as $$
declare g savings_goals; bal numeric;
begin
  select * into g from savings_goals where id = new.goal_id;
  if new.currency <> g.currency then raise exception 'contribution currency must match the goal currency'; end if;
  select coalesce(sum(amount),0) into bal from goal_contributions where goal_id = new.goal_id and deleted_at is null;
  if bal + new.amount < 0 then raise exception 'balance cannot go below zero'; end if;
  return new;
end $$;
create trigger contributions_guard before insert on goal_contributions
  for each row execute function guard_contribution();

-- Where each person receives achievement emails (set by each user in app settings).
create table notification_recipients (
  space_id uuid not null references spaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_at timestamptz not null default now(),
  primary key (space_id, user_id)
);
alter table notification_recipients enable row level security;
create policy recipients_read on notification_recipients for select to authenticated using (is_space_member(space_id));
create policy recipients_write on notification_recipients for all to authenticated
  using (user_id = (select auth.uid()) and is_space_member(space_id))
  with check (user_id = (select auth.uid()) and is_space_member(space_id));

-- One achievement per goal and rank, ever. Withdrawing and re-climbing cannot duplicate it.
create table achievements (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references savings_goals(id),
  rank_index smallint not null references rank_progression(rank_index),
  percent numeric(7,2) not null,
  amount_saved numeric(14,2) not null,
  target_amount numeric(14,2) not null,
  currency currency_code not null,
  contribution_id uuid references goal_contributions(id),
  achieved_at timestamptz not null default now(),
  unique (goal_id, rank_index)
);

-- One notification row per achievement and recipient. A retry updates only that row.
create table email_notification_logs (
  id uuid primary key default gen_random_uuid(),
  achievement_id uuid not null references achievements(id),
  recipient_user_id uuid not null references profiles(id),
  to_email text,
  status text not null default 'pending' check (status in ('pending','sent','failed','skipped_no_address')),
  attempts int not null default 0,
  last_error text,
  provider_message_id text,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (achievement_id, recipient_user_id)
);

alter table achievements enable row level security;
alter table email_notification_logs enable row level security;
create policy ach_read on achievements for select to authenticated
  using (exists (select 1 from savings_goals g where g.id = goal_id));   -- inherits goal visibility
create policy logs_read on email_notification_logs for select to authenticated
  using (exists (select 1 from achievements a where a.id = achievement_id));
-- No client write policies on either table: only the trigger and the email service write.
revoke insert, update, delete on achievements, email_notification_logs from authenticated;

-- ---- The rank engine ------------------------------------------------------------
create function on_contribution_recorded() returns trigger
language plpgsql security definer set search_path = public as $$
declare g savings_goals; bal numeric; pct numeric; r record; a_id uuid;
begin
  select * into g from savings_goals where id = new.goal_id;
  select coalesce(sum(amount),0) into bal from goal_contributions where goal_id = g.id and deleted_at is null;
  pct := bal / g.target_amount * 100;

  -- Current rank follows the real balance (it can go down after a withdrawal).
  update savings_goals set current_rank = (select max(rank_index) from rank_progression where min_pct <= pct)
   where id = g.id;

  -- Achievements are permanent; ON CONFLICT makes each (goal, rank) fire exactly once.
  for r in select * from rank_progression where rank_index > 0 and min_pct <= pct order by rank_index loop
    a_id := null;
    insert into achievements (goal_id, rank_index, percent, amount_saved, target_amount, currency, contribution_id)
    values (g.id, r.rank_index, round(pct,2), bal, g.target_amount, g.currency, new.id)
    on conflict (goal_id, rank_index) do nothing
    returning id into a_id;

    if a_id is not null then     -- both people in the space get the same email
      insert into email_notification_logs (achievement_id, recipient_user_id, to_email, status)
      select a_id, sm.user_id, nr.email, case when nr.email is null then 'skipped_no_address' else 'pending' end
        from space_members sm
        left join notification_recipients nr on nr.space_id = sm.space_id and nr.user_id = sm.user_id
       where sm.space_id = g.space_id;
    end if;
  end loop;
  return null;
end $$;
create trigger contributions_rank after insert or update of amount, deleted_at on goal_contributions
  for each row execute function on_contribution_recorded();

-- ---- Retry queue: safe under concurrent workers --------------------------------
create function claim_email_logs(batch int) returns setof email_notification_logs
language sql security definer set search_path = public as $$
  update email_notification_logs set attempts = attempts + 1, last_attempt_at = now()
   where id in (select id from email_notification_logs
                 where status in ('pending','failed') and attempts < 5 and to_email is not null
                   and (last_attempt_at is null or last_attempt_at < now() - interval '2 minutes')
                 order by created_at limit batch for update skip locked)
  returning * $$;
revoke execute on function claim_email_logs(int) from public, anon, authenticated;
