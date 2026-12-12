-- Chores-first rebuild, Phase 1: a chore no longer needs a room, and
-- completing one is the only thing that marks it done (rooms.last_cleaned /
-- "mark room cleaned" stays in the schema for now but the UI stops using it).
--
-- tasks/logs currently reach their household only via room_id -> rooms.
-- household_id (see 20260909000001's tasks/logs policies). Once room is
-- optional that path breaks, so both tables get their own household_id.

alter table tasks add column if not exists household_id uuid references households (id);
update tasks set household_id = rooms.household_id
  from rooms
  where rooms.id = tasks.room_id and tasks.household_id is null;
alter table tasks alter column household_id set not null;
alter table tasks alter column room_id drop not null;

-- Who asked for this chore - lets "Waiting on others" find chores created
-- by me but not assigned to me, independent of who it's currently with.
alter table tasks add column if not exists created_by uuid references users (id);

-- Ordered member ids for "takes turns". Null/empty means no rotation -
-- completing the chore just leaves assigned_to as it was.
alter table tasks add column if not exists rotation uuid[];

alter table logs add column if not exists household_id uuid references households (id);
update logs set household_id = rooms.household_id
  from rooms
  where rooms.id = logs.room_id and logs.household_id is null;
alter table logs alter column household_id set not null;
alter table logs alter column room_id drop not null;

drop policy if exists "Members can view their household's tasks" on tasks;
create policy "Members can view their household's tasks"
  on tasks for select
  to authenticated
  using (household_id = my_household_id());

drop policy if exists "Members can manage their household's tasks" on tasks;
create policy "Members can manage their household's tasks"
  on tasks for all
  to authenticated
  using (household_id = my_household_id())
  with check (household_id = my_household_id());

drop policy if exists "Members can view their household's logs" on logs;
create policy "Members can view their household's logs"
  on logs for select
  to authenticated
  using (household_id = my_household_id());

drop policy if exists "Members can log completions" on logs;
create policy "Members can log completions"
  on logs for insert
  to authenticated
  with check (household_id = my_household_id());

-- Ticking a chore off always credits whoever tapped it (not whoever it was
-- assigned to - that's `logs.user_id = auth.uid()` below, not
-- `chore.assigned_to`), and advances a rotation if the chore has one.
create or replace function complete_chore(chore_id uuid)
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
    set last_completed = now(), assigned_to = next_assigned
    where id = chore_id
    returning * into chore;

  insert into logs (task_id, room_id, household_id, user_id, completed_at)
    values (chore.id, chore.room_id, chore.household_id, auth.uid(), now());

  return chore;
end;
$$;

-- "I'll do it" on an unassigned chore. Only takes effect while it's still
-- unclaimed, so two people tapping it at once can't both win silently.
create or replace function claim_chore(chore_id uuid)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  chore tasks;
begin
  select * into chore from tasks where id = chore_id;
  if chore.id is null then
    raise exception 'Chore not found';
  end if;
  if chore.household_id <> my_household_id() then
    raise exception 'Not authorized';
  end if;
  if chore.assigned_to is not null then
    raise exception 'Already claimed';
  end if;

  update tasks set assigned_to = auth.uid() where id = chore_id returning * into chore;
  return chore;
end;
$$;

-- Moves a rotating chore's turn on without crediting anyone - resets the
-- cycle the same way completing it would, just with no logs row.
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
    set last_completed = now(), assigned_to = next_assigned
    where id = chore_id
    returning * into chore;

  return chore;
end;
$$;
