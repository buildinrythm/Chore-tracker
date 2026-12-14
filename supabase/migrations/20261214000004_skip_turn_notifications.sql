-- In-app notifications - currently just "someone passed you a chore".
-- Recipients read and mark their own rows; everything else happens
-- server-side (skip_turn below), so there's no client-facing insert policy.
-- Created before skip_turn is redefined below, since that function inserts
-- into it.
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id),
  user_id uuid not null references users (id),
  actor_id uuid references users (id),
  task_id uuid references tasks (id) on delete set null,
  type text not null,
  read_at timestamptz,
  created_at timestamptz default now()
);

alter table notifications enable row level security;

drop policy if exists "Members can view their own notifications" on notifications;
create policy "Members can view their own notifications"
  on notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Members can mark their own notifications read" on notifications;
create policy "Members can mark their own notifications read"
  on notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- skip_turn was setting last_completed = now(), which is exactly what
-- marks a chore "done" for a cycle (see isCompletedInCurrentCycle) - so
-- skipping a turn looked identical to the next person having already done
-- it. Skipping should only hand the chore to the next person in the
-- rotation; it shouldn't touch last_completed at all.
create or replace function skip_turn(chore_id uuid)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  chore tasks;
  current_idx int;
  next_assigned uuid;
begin
  select * into chore from tasks where id = chore_id;
  if chore.id is null then
    raise exception 'Chore not found';
  end if;
  if chore.household_id <> my_household_id() then
    raise exception 'Not authorized';
  end if;

  if chore.rotation is not null and array_length(chore.rotation, 1) > 0 then
    current_idx := array_position(chore.rotation, chore.assigned_to);
    if current_idx is null then
      next_assigned := chore.rotation[1];
    else
      next_assigned := chore.rotation[(current_idx % array_length(chore.rotation, 1)) + 1];
    end if;
  else
    next_assigned := chore.assigned_to;
  end if;

  update tasks
    set assigned_to = next_assigned
    where id = chore_id
    returning * into chore;

  if next_assigned is not null and next_assigned <> auth.uid() then
    insert into notifications (household_id, user_id, actor_id, task_id, type)
      values (chore.household_id, next_assigned, auth.uid(), chore.id, 'turn_passed');
  end if;

  return chore;
end;
$$;
