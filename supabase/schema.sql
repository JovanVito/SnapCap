-- Apply to the existing staging project to create an isolated SnapCap schema.
-- The Vercel API is the only client allowed to access these tables; it uses
-- SUPABASE_SERVICE_ROLE_KEY on the server and never exposes that key to browsers.

create extension if not exists pg_cron with schema pg_catalog;
create schema if not exists snapcap;
revoke all on schema snapcap from public, anon, authenticated;
grant usage on schema snapcap to service_role;

create table if not exists snapcap.snapcap_rooms (
  id text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  layout text not null default '2x4' check (layout in ('2x2', '2x4', '2x6')),
  theme text not null default 'classic' check (theme in ('classic', 'christmas', 'valentine', 'halloween', 'retro')),
  effect text not null default 'none' check (effect in ('none', 'sparkles', 'hearts', 'snow', 'confetti')),
  character text not null default 'none' check (character in ('none', 'classic', 'christmas', 'valentine', 'halloween', 'retro')),
  timer smallint not null default 3 check (timer in (3, 5)),
  sequence bigint not null default 0
);

create table if not exists snapcap.snapcap_participants (
  room_id text not null references snapcap.snapcap_rooms(id) on delete cascade,
  peer_id text not null,
  name text not null default 'Guest',
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, peer_id)
);

create table if not exists snapcap.snapcap_events (
  room_id text not null references snapcap.snapcap_rooms(id) on delete cascade,
  seq bigint not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  sender_id text,
  recipient_id text,
  created_at timestamptz not null default now(),
  primary key (room_id, seq)
);

create index if not exists snapcap_rooms_expires_at_idx on snapcap.snapcap_rooms (expires_at);
create index if not exists snapcap_events_room_seq_idx on snapcap.snapcap_events (room_id, seq);
create index if not exists snapcap_participants_last_seen_idx on snapcap.snapcap_participants (room_id, last_seen);

alter table snapcap.snapcap_rooms enable row level security;
alter table snapcap.snapcap_participants enable row level security;
alter table snapcap.snapcap_events enable row level security;

revoke all on snapcap.snapcap_rooms, snapcap.snapcap_participants, snapcap.snapcap_events from anon, authenticated;
grant all on snapcap.snapcap_rooms, snapcap.snapcap_participants, snapcap.snapcap_events to service_role;

create or replace function snapcap.snapcap_join_room(p_room_id text, p_peer_id text, p_name text)
returns jsonb
language plpgsql
set search_path = snapcap, pg_temp
as $$
declare
  v_room snapcap.snapcap_rooms%rowtype;
  v_count integer;
  v_sequence bigint;
  v_participants jsonb;
begin
  select * into v_room
  from snapcap.snapcap_rooms
  where id = p_room_id
  for update;

  if not found or v_room.expires_at <= now() then
    return jsonb_build_object('error', 'ROOM_EXPIRED');
  end if;

  delete from snapcap.snapcap_participants
  where room_id = p_room_id and last_seen < now() - interval '15 seconds';

  select count(*) into v_count
  from snapcap.snapcap_participants where room_id = p_room_id;
  if not exists (
    select 1 from snapcap.snapcap_participants
    where room_id = p_room_id and peer_id = p_peer_id
  ) and v_count >= 6 then
    return jsonb_build_object('error', 'ROOM_FULL');
  end if;

  insert into snapcap.snapcap_participants(room_id, peer_id, name, joined_at, last_seen)
  values (p_room_id, p_peer_id, left(coalesce(nullif(p_name, ''), 'Guest'), 24), now(), now())
  on conflict (room_id, peer_id) do update
    set name = excluded.name, last_seen = excluded.last_seen;

  select coalesce(jsonb_agg(jsonb_build_object('peer_id', peer_id, 'name', name) order by joined_at), '[]'::jsonb)
  into v_participants
  from snapcap.snapcap_participants where room_id = p_room_id;

  update snapcap.snapcap_rooms set sequence = sequence + 1
  where id = p_room_id returning sequence into v_sequence;
  insert into snapcap.snapcap_events(room_id, seq, event_type, payload, sender_id)
  values (p_room_id, v_sequence, 'participants', v_participants, p_peer_id);

  select * into v_room from snapcap.snapcap_rooms where id = p_room_id;
  return jsonb_build_object('room', to_jsonb(v_room), 'participants', v_participants, 'sequence', v_sequence);
end;
$$;

create or replace function snapcap.snapcap_append_event(
  p_room_id text,
  p_peer_id text,
  p_event_type text,
  p_payload jsonb,
  p_recipient_id text default null
)
returns jsonb
language plpgsql
set search_path = snapcap, pg_temp
as $$
declare
  v_room snapcap.snapcap_rooms%rowtype;
  v_sequence bigint;
  v_type text := p_event_type;
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_start_at bigint;
begin
  select * into v_room
  from snapcap.snapcap_rooms
  where id = p_room_id
  for update;

  if not found or v_room.expires_at <= now() then
    return jsonb_build_object('error', 'ROOM_EXPIRED');
  end if;
  if not exists (
    select 1 from snapcap.snapcap_participants
    where room_id = p_room_id and peer_id = p_peer_id
  ) then
    return jsonb_build_object('error', 'NOT_A_PARTICIPANT');
  end if;

  update snapcap.snapcap_participants set last_seen = now()
  where room_id = p_room_id and peer_id = p_peer_id;

  if p_event_type = 'presence' then
    return jsonb_build_object('ok', true, 'sequence', v_room.sequence);
  end if;

  if p_event_type = 'leave' then
    delete from snapcap.snapcap_participants where room_id = p_room_id and peer_id = p_peer_id;
    select coalesce(jsonb_agg(jsonb_build_object('peer_id', peer_id, 'name', name) order by joined_at), '[]'::jsonb)
    into v_payload from snapcap.snapcap_participants where room_id = p_room_id;
    v_type := 'participants';
  elsif p_event_type not in ('signal', 'state', 'countdown', 'photo') then
    return jsonb_build_object('error', 'UNKNOWN_EVENT');
  end if;

  if p_event_type = 'photo' and length(coalesce(v_payload->>'image', '')) > 3800000 then
    return jsonb_build_object('error', 'PHOTO_TOO_LARGE');
  end if;

  if p_event_type = 'state' then
    update snapcap.snapcap_rooms set
      layout = case when v_payload->>'layout' in ('2x2', '2x4', '2x6') then v_payload->>'layout' else layout end,
      theme = case when v_payload->>'theme' in ('classic', 'christmas', 'valentine', 'halloween', 'retro') then v_payload->>'theme' else theme end,
      effect = case when v_payload->>'effect' in ('none', 'sparkles', 'hearts', 'snow', 'confetti') then v_payload->>'effect' else effect end,
      character = case when v_payload->>'character' in ('none', 'classic', 'christmas', 'valentine', 'halloween', 'retro') then v_payload->>'character' else character end,
      timer = case when v_payload->>'timer' in ('3', '5') then (v_payload->>'timer')::smallint else timer end
    where id = p_room_id;
  end if;

  if p_event_type = 'countdown' then
    v_start_at := floor(extract(epoch from clock_timestamp()) * 1000)::bigint
      + greatest(1000, least(7000, coalesce((v_payload->>'durationMs')::integer, 3000)));
    v_payload := jsonb_build_object('startAt', v_start_at);
  end if;

  update snapcap.snapcap_rooms set sequence = sequence + 1
  where id = p_room_id returning sequence into v_sequence;
  insert into snapcap.snapcap_events(room_id, seq, event_type, payload, sender_id, recipient_id)
  values (p_room_id, v_sequence, v_type, v_payload, p_peer_id, p_recipient_id);

  return jsonb_build_object('ok', true, 'sequence', v_sequence, 'startAt', v_start_at);
end;
$$;

create or replace function snapcap.snapcap_poll_events(p_room_id text, p_peer_id text, p_since bigint default 0)
returns jsonb
language plpgsql
set search_path = snapcap, pg_temp
as $$
declare
  v_room snapcap.snapcap_rooms%rowtype;
  v_events jsonb;
  v_participants jsonb;
begin
  select * into v_room from snapcap.snapcap_rooms where id = p_room_id;
  if not found or v_room.expires_at <= now() then
    return jsonb_build_object('error', 'ROOM_EXPIRED');
  end if;

  update snapcap.snapcap_participants set last_seen = now()
  where room_id = p_room_id and peer_id = p_peer_id;
  if not found then
    return jsonb_build_object('error', 'NOT_A_PARTICIPANT');
  end if;

  delete from snapcap.snapcap_participants
  where room_id = p_room_id and last_seen < now() - interval '15 seconds';

  select coalesce(jsonb_agg(jsonb_build_object(
    'seq', seq,
    'type', event_type,
    'data', payload,
    'from', sender_id,
    'at', floor(extract(epoch from created_at) * 1000)::bigint
  ) order by seq), '[]'::jsonb)
  into v_events
  from (
    select seq, event_type, payload, sender_id, created_at
    from snapcap.snapcap_events
    where room_id = p_room_id and seq > greatest(0, p_since)
      and (recipient_id is null or recipient_id = p_peer_id)
    order by seq asc
    limit 140
  ) recent_events;

  select coalesce(jsonb_agg(jsonb_build_object('id', peer_id, 'name', name) order by joined_at), '[]'::jsonb)
  into v_participants
  from snapcap.snapcap_participants where room_id = p_room_id;

  return jsonb_build_object('events', v_events, 'participants', v_participants);
end;
$$;

revoke all on function snapcap.snapcap_join_room(text, text, text) from public, anon, authenticated;
revoke all on function snapcap.snapcap_append_event(text, text, text, jsonb, text) from public, anon, authenticated;
revoke all on function snapcap.snapcap_poll_events(text, text, bigint) from public, anon, authenticated;
grant execute on function snapcap.snapcap_join_room(text, text, text) to service_role;
grant execute on function snapcap.snapcap_append_event(text, text, text, jsonb, text) to service_role;
grant execute on function snapcap.snapcap_poll_events(text, text, bigint) to service_role;

select cron.schedule(
  'snapcap-expired-room-cleanup',
  '*/10 * * * * *',
  $$delete from snapcap.snapcap_rooms where expires_at <= now()$$
);

