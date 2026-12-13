const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { countdownStartAt } = require('./lib/countdown');
const { roomStylingPatch } = require('./lib/room-styling');

const PORT = Number(process.env.PORT || 4173);
const ROOM_TTL = 5 * 60 * 1000;
const MAX_BODY = 5 * 1024 * 1024;
const publicDir = path.join(__dirname, 'public');
const rooms = new Map();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
function deleteRoom(id) {
  const room = rooms.get(id);
  if (room?.expiryTimer) clearTimeout(room.expiryTimer);
  return rooms.delete(id);
}

function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(value));
}

function publicRoom(room) {
  return { id: room.id, createdAt: room.createdAt, expiresAt: room.expiresAt, layout: room.layout, theme: room.theme, frameColor: room.frameColor || 'theme', photoFilter: room.photoFilter || 'theme', ...roomStylingPatch(room), effect: room.effect, character: room.character, timer: room.timer, photos: room.photos.filter(Boolean), participants: participantList(room) };
}

function participantList(room) {
  return [...room.participants.values()].map(({ id, name, ready }) => ({ id, name, ready: ready === true }));
}

function announce(room, type, data, from = null, to = null) {
  room.events.push({ seq: ++room.sequence, type, data, from, to, at: Date.now() });
  if (room.events.length > 140) room.events.splice(0, room.events.length - 140);
}

function roomFrom(req, res, id) {
  const room = rooms.get(id);
  if (!room || Date.now() >= room.expiresAt) {
    if (room) deleteRoom(id);
    send(res, 410, { error: 'expired' });
    return null;
  }
  return room;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > MAX_BODY) { reject(new Error('Request too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const route = url.pathname.match(/^\/api\/rooms\/([\w-]+)(?:\/(join|events|state))?$/);
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' }); return res.end(); }

  if (req.method === 'POST' && url.pathname === '/api/rooms') {
    const id = randomUUID().replaceAll('-', '').slice(0, 9);
    const now = Date.now();
    const room = { id, createdAt: now, expiresAt: now + ROOM_TTL, layout: '2x4', theme: 'classic', effect: 'none', character: 'none', timer: 3, photos: [], events: [], sequence: 0, participants: new Map() };
    rooms.set(id, room);
    room.expiryTimer = setTimeout(() => deleteRoom(id), ROOM_TTL);
    room.expiryTimer.unref();
    return send(res, 201, publicRoom(room));
  }

  if (route) {
    const room = roomFrom(req, res, route[1]); if (!room) return;
    const action = route[2];
    if (action === 'join' && req.method === 'POST') {
      try {
        const data = await readBody(req);
        const peerId = String(data.peerId || '').slice(0, 64);
        if (!peerId) return send(res, 400, { error: 'peerId required' });
        if (!room.participants.has(peerId) && room.participants.size >= 6) return send(res, 409, { error: 'This booth is full. Each room can hold six friends.' });
        room.participants.set(peerId, { id: peerId, name: String(data.name || 'Guest').slice(0, 24), joinedAt: Date.now(), lastSeen: Date.now() });
        announce(room, 'participants', participantList(room), peerId);
        return send(res, 200, { ...publicRoom(room), peerId, sequence: room.sequence, serverNow: Date.now() });
      } catch { return send(res, 400, { error: 'Invalid request' }); }
    }
    if (action === 'events' && req.method === 'GET') {
      const peerId = url.searchParams.get('peerId') || '';
      const since = Number(url.searchParams.get('since') || 0);
      const member = room.participants.get(peerId);
      if (member) member.lastSeen = Date.now();
      const stale = [...room.participants.values()].filter(member => member.id !== peerId && Date.now() - member.lastSeen > 15_000);
      if (stale.length) {
        stale.forEach(member => room.participants.delete(member.id));
        announce(room, 'participants', participantList(room));
      }
      return send(res, 200, { events: room.events.filter(event => event.seq > since && (!event.to || event.to === peerId)).map(({ seq, type, data, from, at }) => ({ seq, type, data, from, at })), participants: participantList(room), serverNow: Date.now() });
    }
    if (action === 'events' && req.method === 'POST') {
      try {
        const data = await readBody(req);
        const from = String(data.peerId || '');
        if (!room.participants.has(from)) return send(res, 403, { error: 'Join this room before sending events' });
        if (!['signal', 'state', 'countdown', 'photo', 'expired', 'presence', 'leave'].includes(data.type)) return send(res, 400, { error: 'Unknown event type' });
        if (data.type === 'presence') {
          const member = room.participants.get(from);
          member.lastSeen = Date.now();
          if (typeof data.data?.ready === 'boolean') member.ready = data.data.ready;
          return send(res, 200, { ok: true });
        }
        if (data.type === 'leave') { room.participants.delete(from); announce(room, 'participants', participantList(room), from); return send(res, 200, { ok: true }); }
        if (data.type === 'photo') {
          const input = data.data;
          if (typeof input?.image !== 'string' || input.image.length > 850_000) return send(res, 413, { error: 'Photo is missing or too large' });
          const slot = input.slot ?? room.photos.length;
          if (!Number.isInteger(slot) || slot < 0 || slot >= 12) return send(res, 400, { error: 'Invalid photo slot' });
          const photo = { id: String(input.id || randomUUID()).slice(0, 64), image: input.image, slot, at: Date.now(), revision: room.sequence + 1 };
          room.photos[slot] = photo;
          announce(room, 'photo', photo, from);
          return send(res, 200, { ok: true, serverNow: Date.now() });
        }
        if (data.type === 'signal' && data.to) announce(room, data.type, data.data, from, String(data.to));
        else {
          let payload = data.data;
          if (data.type === 'countdown') {
            payload = { startAt: countdownStartAt(data.data, Date.now()) };
            const slot = data.data?.slot;
            if (Number.isInteger(slot) && slot >= 0 && slot < 12) payload.slot = slot;
          }
          if (data.type === 'state') {
            const { layout, effect, character, timer } = data.data || {};
            payload = { layout, effect, character, timer, ...roomStylingPatch(data.data) };
          }
          announce(room, data.type, payload, from);
        }
        if (data.type === 'state') {
          Object.assign(room, roomStylingPatch(data.data));
          if (['2x2', '2x4', '2x6'].includes(data.data?.layout)) room.layout = data.data.layout;
          if (['none', 'sparkles', 'hearts', 'snow', 'confetti'].includes(data.data?.effect)) room.effect = data.data.effect;
          if (['none', 'classic', 'christmas', 'valentine', 'halloween', 'retro'].includes(data.data?.character)) room.character = data.data.character;
          if ([3, 5].includes(data.data?.timer)) room.timer = data.data.timer;
        }
        if (data.type === 'expired') { deleteRoom(room.id); return send(res, 200, { ok: true }); }
        return send(res, 200, { ok: true, serverNow: Date.now(), startAt: data.type === 'countdown' ? room.events.at(-1)?.data?.startAt : undefined });
      } catch { return send(res, 400, { error: 'Invalid event' }); }
    }
    if ((!action || action === 'state') && req.method === 'GET') return send(res, 200, publicRoom(room));
    return send(res, 405, { error: 'Method not allowed' });
  }

  const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const staticRequested = /^\/room\/[\w-]+$/.test(requested) ? '/index.html' : requested;
  const file = path.resolve(publicDir, `.${staticRequested}`);
  if (!file.startsWith(`${publicDir}${path.sep}`) && file !== path.join(publicDir, 'index.html')) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (err, content) => {
    if (err) return send(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(content);
  });
});

setInterval(() => {
  for (const [id, room] of rooms) if (Date.now() >= room.expiresAt) deleteRoom(id);
}, 15_000).unref();

server.listen(PORT, () => console.log(`Snap4Cuts is ready at http://localhost:${PORT}`));

