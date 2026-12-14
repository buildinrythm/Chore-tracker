-- Deleting a chore (e.g. from "Done recently") was failing with "Could not
-- delete this chore" because logs.task_id -> tasks.id has no ON DELETE
-- action: Postgres refuses the delete rather than leave a log row pointing
-- at a task that no longer exists. Every "Done recently" chore has at least
-- one log by definition, so this blocked every single one of them.
--
-- SET NULL keeps the log itself intact - weekly totals and the per-chore
-- History list key off user_id/completed_at, not task_id - while letting
-- the now-deleted chore stop blocking its own deletion.
do $$
declare
  fk_name text;
begin
  select conname into fk_name
  from pg_constraint
  where conrelid = 'logs'::regclass
    and confrelid = 'tasks'::regclass
    and contype = 'f';

  if fk_name is not null then
    execute format('alter table logs drop constraint %I', fk_name);
  end if;
end $$;

alter table logs
  add constraint logs_task_id_fkey
  foreign key (task_id) references tasks (id) on delete set null;
