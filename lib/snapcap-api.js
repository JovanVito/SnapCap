const { randomBytes } = require('node:crypto');

const ROOM_TTL_MS = 5 * 60 * 1000;
const MAX_PHOTO_CHARS = 3_800_000;
const SETTINGS = ['layout', 'theme', 'effect', 'character', 'timer'];

class ApiError extends Error {
  constructor(status, message, publicMessage = message) {
    super(message);
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ApiError(503, 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY', 'Room storage is not configured yet. Add the Supabase server keys to this Vercel project.');
  return { url, key };
}

async function supabase(path, { method = 'GET', body, prefer } = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
      'accept-profile': 'snapcap',
      'content-profile': 'snapcap',
      ...(prefer ? { prefer } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (!response.ok) {
    const message = data?.message || data?.hint || `Supabase returned ${response.status}`;
    if (/ROOM_EXPIRED/.test(message)) throw new ApiError(410, message, 'This room has expired. Create a new room.');
    if (/ROOM_FULL/.test(message)) throw new ApiError(409, message, 'This booth is full. Each room can hold six friends.');
    if (/NOT_A_PARTICIPANT/.test(message)) throw new ApiError(403, message, 'Join this room before sending updates.');
    throw new ApiError(502, message, 'Room storage could not complete the request. Check the Supabase setup and Vercel function logs.');
  }
  return data;
}

function queryString(values) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) search.set(key, value);
  return search.toString();
}

function roomUrl(id, columns = '*') {
  return `snapcap_rooms?${queryString({ select: columns, id: `eq.${id}`, limit: '1' })}`;
}

function publicRoom(room, participants = [], photos = []) {
  return {
    id: room.id,
    createdAt: new Date(room.created_at).getTime(),
    expiresAt: new Date(room.expires_at).getTime(),
    layout: room.layout,
    theme: room.theme,
    effect: room.effect,
    character: room.character,
    timer: room.timer,
    photos,
    participants: participants.map(({ peer_id, name }) => ({ id: peer_id, name })),
    serverNow: Date.now(),
  };
}

async function deleteRoom(id) {
  return supabase(`snapcap_rooms?${queryString({ id: `eq.${id}` })}`, { method: 'DELETE', prefer: 'return=minimal' });
}

async function loadRoom(id) {
  const rows = await supabase(roomUrl(id));
  const room = rows?.[0];
  if (!room || Date.now() >= new Date(room.expires_at).getTime()) {
    if (room) await deleteRoom(id);
    throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
  }
  return room;
}

async function loadSnapshot(room) {
  const participantQuery = `snapcap_participants?${queryString({ select: 'peer_id,name,joined_at,last_seen', room_id: `eq.${room.id}`, order: 'joined_at.asc' })}`;
  const photoQuery = `snapcap_events?${queryString({ select: 'payload,created_at', room_id: `eq.${room.id}`, event_type: 'eq.photo', order: 'seq.asc' })}`;
  const [participants, photoEvents] = await Promise.all([supabase(participantQuery), supabase(photoQuery)]);
  const photos = photoEvents.slice(-12).map(({ payload, created_at }) => ({ ...payload, at: new Date(created_at).getTime() }));
  return publicRoom(room, participants, photos);
}

async function createRoom() {
  const now = Date.now();
  // Opportunistically remove expired rows; the database cron below also purges them.
  await supabase(`snapcap_rooms?${queryString({ expires_at: `lt.${new Date(now).toISOString()}` })}`, { method: 'DELETE', prefer: 'return=minimal' });
  const id = randomBytes(12).toString('hex');
  const rows = await supabase('snapcap_rooms', {
    method: 'POST',
    prefer: 'return=representation',
    body: { id, expires_at: new Date(now + ROOM_TTL_MS).toISOString() },
  });
  return publicRoom(rows[0]);
}

async function joinRoom(id, body) {
  const peerId = String(body?.peerId || '').slice(0, 64);
  if (!peerId) throw new ApiError(400, 'peerId required');
  const result = await supabase('rpc/snapcap_join_room', {
    method: 'POST',
    body: { p_room_id: id, p_peer_id: peerId, p_name: String(body?.name || 'Guest').slice(0, 24) },
  });
  if (result?.error === 'ROOM_EXPIRED') throw new ApiError(410, result.error, 'This room has expired. Create a new room.');
  if (result?.error === 'ROOM_FULL') throw new ApiError(409, result.error, 'This booth is full. Each room can hold six friends.');
  return { ...publicRoom(result.room, result.participants), peerId, sequence: result.sequence };
}

async function getEvents(id, query) {
  const peerId = String(query.peerId || '').slice(0, 64);
  if (!peerId) throw new ApiError(400, 'peerId required');
  const since = Math.max(0, Number.parseInt(query.since || '0', 10) || 0);
  const result = await supabase('rpc/snapcap_poll_events', {
    method: 'POST', body: { p_room_id: id, p_peer_id: peerId, p_since: since },
  });
  if (result?.error === 'ROOM_EXPIRED') throw new ApiError(410, result.error, 'This room has expired. Create a new room.');
  if (result?.error === 'NOT_A_PARTICIPANT') throw new ApiError(403, result.error, 'Join this room before polling it.');
  return { ...result, serverNow: Date.now() };
}

async function appendEvent(id, body) {
  const peerId = String(body?.peerId || '').slice(0, 64);
  const type = String(body?.type || '');
  const data = body?.data && typeof body.data === 'object' ? body.data : {};
  if (!peerId) throw new ApiError(400, 'peerId required');
  if (!['signal', 'state', 'countdown', 'photo', 'presence', 'leave', 'expired'].includes(type)) throw new ApiError(400, 'Unknown event type');
  if (type === 'photo' && (typeof data.image !== 'string' || data.image.length > MAX_PHOTO_CHARS)) throw new ApiError(413, 'Photo is missing or too large', 'This photo is too large to share.');
  if (type === 'state') {
    if (data.layout && !['2x2', '2x4', '2x6'].includes(data.layout)) delete data.layout;
    if (data.theme && !['classic', 'christmas', 'valentine', 'halloween', 'retro'].includes(data.theme)) delete data.theme;
    if (data.effect && !['none', 'sparkles', 'hearts', 'snow', 'confetti'].includes(data.effect)) delete data.effect;
    if (data.character && !['none', 'classic', 'christmas', 'valentine', 'halloween', 'retro'].includes(data.character)) delete data.character;
    if (data.timer !== undefined && ![3, 5].includes(Number(data.timer))) delete data.timer;
  }
  if (type === 'expired') { await deleteRoom(id); return { ok: true, serverNow: Date.now() }; }
  const result = await supabase('rpc/snapcap_append_event', {
    method: 'POST',
    body: { p_room_id: id, p_peer_id: peerId, p_event_type: type, p_payload: data, p_recipient_id: body?.to ? String(body.to).slice(0, 64) : null },
  });
  if (result?.error === 'ROOM_EXPIRED') throw new ApiError(410, result.error, 'This room has expired. Create a new room.');
  if (result?.error === 'NOT_A_PARTICIPANT') throw new ApiError(403, result.error, 'Join this room before sending updates.');
  return { ok: true, serverNow: Date.now(), startAt: result?.startAt };
}

async function handleRoomRoute(req, segments) {
  const [id, action] = segments;
  if (!id || !/^[a-f0-9]{24}$/i.test(id)) return { status: 404, body: { error: 'Room not found.' } };
  if (!action && req.method === 'GET') return { status: 200, body: await loadSnapshot(await loadRoom(id)) };
  if (action === 'join' && req.method === 'POST') return { status: 200, body: await joinRoom(id, req.body || {}) };
  if (action === 'events' && req.method === 'GET') return { status: 200, body: await getEvents(id, req.query || {}) };
  if (action === 'events' && req.method === 'POST') return { status: 200, body: await appendEvent(id, req.body || {}) };
  return { status: 405, body: { error: 'Method not allowed' } };
}

module.exports = { createRoom, handleRoomRoute };

