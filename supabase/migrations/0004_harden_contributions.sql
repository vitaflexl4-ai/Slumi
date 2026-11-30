-- SLUMI — harden contribution balance validation.
-- This migration is additive and has NOT been applied to any live project.
--
-- The original guard only ran BEFORE INSERT. That left two gaps:
-- 1) concurrent withdrawals could both validate against the same old balance;
-- 2) UPDATEs to amount/deleted_at could bypass the non-negative balance guard.
--
-- Locking the parent goal row serializes all balance-changing operations for that
-- goal. Recalculate the prospective balance while excluding the OLD row on UPDATE.

create or replace function guard_contribution()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  g savings_goals;
  bal numeric;
  exclude_id uuid := null;
begin
  if tg_op = 'UPDATE' then
    exclude_id := old.id;
    -- Ledger entries are immutable in identity and ownership. Corrections should
    -- be new signed rows, not edits that move an entry to another goal/user.
    if new.goal_id is distinct from old.goal_id
       or new.currency is distinct from old.currency
       or new.contributed_by is distinct from old.contributed_by then
      raise exception 'goal, currency, and contributor cannot be changed';
    end if;
  end if;

  -- Serialize all balance-changing operations on this goal.
  select * into g
    from savings_goals
   where id = new.goal_id
   for update;

  if not found then
    raise exception 'savings goal not found or not accessible';
  end if;

  if new.currency <> g.currency then
    raise exception 'contribution currency must match the goal currency';
  end if;

  select coalesce(sum(amount), 0)
    into bal
    from goal_contributions
   where goal_id = new.goal_id
     and deleted_at is null
     and (exclude_id is null or id <> exclude_id);

  if new.deleted_at is null then
    bal := bal + new.amount;
  end if;

  if bal < 0 then
    raise exception 'balance cannot go below zero';
  end if;

  return new;
end;
$$;

drop trigger if exists contributions_guard on goal_contributions;

create trigger contributions_guard
before insert or update on goal_contributions
for each row execute function guard_contribution();
