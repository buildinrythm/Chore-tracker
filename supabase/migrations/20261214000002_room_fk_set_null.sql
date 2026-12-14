-- Same failure as the logs/tasks fix, one level up: tasks.room_id and
-- logs.room_id both reference rooms (id) with no ON DELETE action, so
-- Postgres refuses to delete a room while any chore or log still points
-- at it. Both columns are already nullable (a chore or log with no room is
-- normal), so SET NULL is the right behavior: deleting a room just clears
-- the room on whatever referenced it, rather than deleting those rows or
-- blocking the room's own deletion.
do $$
declare
  fk_name text;
begin
  select conname into fk_name
  from pg_constraint
  where conrelid = 'tasks'::regclass
    and confrelid = 'rooms'::regclass
    and contype = 'f';

  if fk_name is not null then
    execute format('alter table tasks drop constraint %I', fk_name);
  end if;
end $$;

alter table tasks
  add constraint tasks_room_id_fkey
  foreign key (room_id) references rooms (id) on delete set null;

do $$
declare
  fk_name text;
begin
  select conname into fk_name
  from pg_constraint
  where conrelid = 'logs'::regclass
    and confrelid = 'rooms'::regclass
    and contype = 'f';

  if fk_name is not null then
    execute format('alter table logs drop constraint %I', fk_name);
  end if;
end $$;

alter table logs
  add constraint logs_room_id_fkey
  foreign key (room_id) references rooms (id) on delete set null;
