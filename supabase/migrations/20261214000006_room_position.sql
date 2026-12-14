-- Lets members drag-reorder rooms (Household tab); that order then also
-- drives the "Around the house" room list on the dashboard, since both
-- read rooms ordered by this column instead of alphabetically.
alter table rooms add column if not exists position integer;

-- Backfill existing rooms with their current (alphabetical) order so
-- nothing visibly reshuffles until someone actually drags a room.
with ordered as (
  select id, row_number() over (partition by household_id order by name, id) - 1 as rn
  from rooms
  where position is null
)
update rooms set position = ordered.rn
from ordered
where rooms.id = ordered.id;

alter table rooms alter column position set default 0;
alter table rooms alter column position set not null;
