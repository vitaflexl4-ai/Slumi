-- SLUMI — restrict contribution edits to the person who created them.
-- Shared-space members may read contributions attached to goals they can see,
-- and may add their own contributions. They may not edit another member's rows.
-- Soft deletion is an UPDATE and is therefore limited to the original contributor.

drop policy if exists contrib_rw on goal_contributions;

create policy contrib_read on goal_contributions
  for select to authenticated
  using (
    exists (
      select 1
        from savings_goals g
       where g.id = goal_id
    )
  );

create policy contrib_insert_own on goal_contributions
  for insert to authenticated
  with check (
    contributed_by = (select auth.uid())
    and exists (
      select 1
        from savings_goals g
       where g.id = goal_id
    )
  );

create policy contrib_update_own on goal_contributions
  for update to authenticated
  using (
    contributed_by = (select auth.uid())
    and exists (
      select 1
        from savings_goals g
       where g.id = goal_id
    )
  )
  with check (
    contributed_by = (select auth.uid())
    and exists (
      select 1
        from savings_goals g
       where g.id = goal_id
    )
  );

-- No DELETE policy is created. Clients use the guarded soft-delete UPDATE path.
