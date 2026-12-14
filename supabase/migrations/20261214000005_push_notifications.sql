-- Device tokens for native push (Android via FCM for now; iOS once there's
-- an Apple Developer account to generate an APNs key). One row per
-- device/install - `token` is unique so re-registering (reinstall, token
-- rotation, or a shared device switching users) just moves the row rather
-- than needing its own delete-then-insert dance.
create table if not exists device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  token text not null unique,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table device_tokens enable row level security;

drop policy if exists "Members can view their own device tokens" on device_tokens;
create policy "Members can view their own device tokens"
  on device_tokens for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Members can delete their own device tokens" on device_tokens;
create policy "Members can delete their own device tokens"
  on device_tokens for delete
  to authenticated
  using (user_id = auth.uid());

-- Registration always goes through this (not a plain client upsert) so a
-- reused token changing hands to a different logged-in user doesn't need
-- its own update policy - the function acts as auth.uid() regardless of
-- who owned the row before.
create or replace function register_device_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_platform not in ('ios', 'android') then
    raise exception 'Invalid platform';
  end if;

  insert into device_tokens (user_id, platform, token)
    values (auth.uid(), p_platform, p_token)
    on conflict (token) do update
      set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

-- Fires a push for every new in-app notification. pg_net makes the HTTP
-- call async so it never blocks whatever inserted the row (skip_turn,
-- etc). Auth between Postgres and the function is a shared secret kept in
-- Vault - not a user JWT, since the caller here is Postgres itself - so the
-- actual secret value never has to live in a migration file in git.
create extension if not exists pg_net;

create or replace function trigger_send_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  webhook_secret text;
begin
  select decrypted_secret into webhook_secret
    from vault.decrypted_secrets where name = 'push_webhook_secret';
  if webhook_secret is null then
    return new;
  end if;

  perform net.http_post(
    url := 'https://qndbxftsfdzvjzwmiyjy.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret),
    body := jsonb_build_object('notification_id', new.id)
  );
  return new;
end;
$$;

drop trigger if exists on_notification_created_send_push on notifications;
create trigger on_notification_created_send_push
  after insert on notifications
  for each row execute function trigger_send_push();
