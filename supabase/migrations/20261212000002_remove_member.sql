-- Any household member can remove any other member (including themselves,
-- which doubles as "leave household") - this is a trusted family household,
-- not a multi-tenant org, so there's no separate admin/owner role to gate
-- this behind.
--
-- Removing someone just clears their household_id, rather than deleting
-- their `users` row or any history: their past logs and chores they created
-- stay intact (displayName()/initials() already degrade gracefully for a
-- member who's no longer in the `members` list), and useChoreData treats a
-- `users` row with no household_id the same as having no row at all, so
-- fetchAll sends them straight back to onboarding.
create or replace function remove_member(member_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_household uuid;
begin
  select household_id into target_household from users where id = member_id;
  if target_household is null or target_household <> my_household_id() then
    raise exception 'Not authorized';
  end if;

  -- Pull them out of any turn rotations first...
  update tasks
    set rotation = array_remove(rotation, member_id)
    where household_id = target_household
      and rotation is not null
      and member_id = any(rotation);

  -- ...then hand off anything currently assigned to them: to the next
  -- person in what's left of the rotation, or back to unclaimed.
  update tasks
    set assigned_to = case
        when rotation is not null and array_length(rotation, 1) > 0 then rotation[1]
        else null
      end
    where household_id = target_household
      and assigned_to = member_id;

  update users set household_id = null where id = member_id;
end;
$$;
