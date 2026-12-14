-- Optional free-text description for a chore, shown in Chore Details and
-- editable from the quick-add/edit sheet. Nullable and hidden entirely
-- when empty - most chores don't need one.
alter table tasks add column if not exists description text;
