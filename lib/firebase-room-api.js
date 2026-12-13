const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { countdownStartAt } = require('./countdown');
const { roomStylingPatch } = require('./room-styling');
const { randomBytes } = require('node:crypto');

const ROOM_TTL_MS = 5 * 60 * 1000;
const MAX_PHOTO_CHARS = 850_000;
const SETTINGS = ['layout', 'theme', 'effect', 'character', 'timer'];
let firestore;

class ApiError extends Error {
  constructor(status, message, publicMessage = message) {
    super(message);
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

function db() {
  if (firestore) return firestore;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new ApiError(503, 'Missing FIREBASE_SERVICE_ACCOUNT_JSON', 'Room storage is not configured yet. Add the Firebase service account to this Vercel project.');
  let account;
  try { account = JSON.parse(raw); }
  catch { throw new ApiError(503, 'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON', 'Firebase server credentials are invalid. Check the Vercel environment variable.'); }
  if (!account.project_id || !account.client_email || !account.private_key) {
    throw new ApiError(503, 'Firebase service account is missing required fields', 'Firebase server credentials are incomplete. Check the Vercel environment variable.');
  }
  let app = getApps().find((item) => item.name === 'snapcap');
  if (!app) app = initializeApp({ credential: cert(account), projectId: account.project_id }, 'snapcap');
  firestore = getFirestore(app);
  return firestore;
}

function roomRef(id) { return db().collection('snapcapRooms').doc(id); }
function eventRef(id) { return roomRef(id).collection('events'); }
function participantRef(id) { return roomRef(id).collection('participants'); }
function photoRef(id) { return roomRef(id).collection('photos'); }

function publicParticipant({ peerId, name, ready }) {
  return { id: peerId, name, ready: ready === true };
}

function timestampMillis(value) {
  if (value?.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return Number(value) || 0;
}

function publicRoom(room, participants = [], photos = []) {
  return {
    id: room.id,
    createdAt: timestampMillis(room.createdAt),
    expiresAt: timestampMillis(room.expiresAt),
    layout: room.layout || '2x4',
    theme: room.theme || 'classic',
    frameColor: room.frameColor || 'theme',
    photoFilter: room.photoFilter || 'theme',
    ...roomStylingPatch(room),
    effect: room.effect || 'none',
    character: room.character || 'none',
    timer: room.timer || 3,
    photos,
    participants: participants.map(publicParticipant),
    serverNow: Date.now(),
  };
}

function validateRoomId(id) {
  if (!/^[a-f0-9]{24}$/i.test(id || '')) throw new ApiError(404, 'Room not found.');
}

async function readRoom(id) {
  const snapshot = await roomRef(id).get();
  if (!snapshot.exists) throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
  const room = snapshot.data();
  if (timestampMillis(room.expiresAt) <= Date.now()) {
    await deleteRoom(id);
    throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
  }
  return room;
}

async function deleteRoom(id) {
  const reference = roomRef(id);
  const snapshot = await reference.get();
  if (snapshot.exists) await db().recursiveDelete(reference);
}

async function cleanupExpiredRooms(limit = 40) {
  const expired = await db().collection('snapcapRooms')
    .where('expiresAt', '<=', Timestamp.now())
    .orderBy('expiresAt', 'asc')
    .limit(limit)
    .get();
  await Promise.all(expired.docs.map((room) => db().recursiveDelete(room.ref)));
  return { deleted: expired.size };
}

async function latestParticipants(id) {
  const snapshot = await participantRef(id).orderBy('joinedAt', 'asc').limit(6).get();
  return snapshot.docs.map((doc) => doc.data());
}

async function latestPhotos(id, room) {
  const slots = await photoRef(id).get();
  const photos = new Map();
  if (!room.slottedPhotos) {
    const legacy = await eventRef(id).where('type', '==', 'photo').orderBy('seq', 'desc').limit(12).get();
    legacy.docs.map((doc) => doc.data().data).reverse().filter((photo) => photo.slot === undefined)
      .forEach((photo, slot) => photos.set(slot, { ...photo, slot }));
  }
  for (const doc of slots.docs) {
    const photo = doc.data();
    photos.set(photo.slot, photo);
  }
  return [...photos.values()].sort((a, b) => a.slot - b.slot);
}

async function createRoom() {
  await cleanupExpiredRooms(20);
  const id = randomBytes(12).toString('hex');
  const now = Date.now();
  const room = {
    id,
    createdAt: Timestamp.fromMillis(now),
    expiresAt: Timestamp.fromMillis(now + ROOM_TTL_MS),
    layout: '2x4', theme: 'classic', effect: 'none', character: 'none', timer: 3,
    sequence: 0,
    slottedPhotos: true,
    nextPhotoSlot: 0,
  };
  await roomRef(id).create(room);
  return publicRoom(room);
}

async function joinRoom(id, body) {
  const peerId = String(body?.peerId || '').slice(0, 64);
  if (!/^[\w-]{1,64}$/.test(peerId)) throw new ApiError(400, 'peerId required');
  const reference = roomRef(id);
  const participant = participantRef(id).doc(peerId);
  let result;
  try {
    result = await db().runTransaction(async (transaction) => {
      const roomSnapshot = await transaction.get(reference);
      if (!roomSnapshot.exists) throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
      const room = roomSnapshot.data();
      if (timestampMillis(room.expiresAt) <= Date.now()) throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
      const peopleSnapshot = await transaction.get(participantRef(id));
      const now = Date.now();
      const fresh = peopleSnapshot.docs.filter((doc) => doc.id === peerId || now - (doc.data().lastSeen || 0) <= 15_000);
      if (!fresh.some((doc) => doc.id === peerId) && fresh.length >= 6) throw new ApiError(409, 'ROOM_FULL', 'This booth is full. Each room can hold six friends.');
      for (const old of peopleSnapshot.docs) if (!fresh.includes(old)) transaction.delete(old.ref);
      const person = { peerId, name: String(body?.name || 'Guest').slice(0, 24), ready: false, joinedAt: now, lastSeen: now, expiresAt: room.expiresAt };
      transaction.set(participant, person);
      const sequence = (room.sequence || 0) + 1;
      transaction.update(reference, { sequence });
      transaction.create(eventRef(id).doc(String(sequence)), {
        seq: sequence, type: 'participants', data: [...fresh.filter((doc) => doc.id !== peerId).map((doc) => publicParticipant(doc.data())), publicParticipant(person)],
        from: peerId, at: now, expiresAt: room.expiresAt,
      });
      return { room, sequence };
    });
  } catch (error) { throw error; }
  const people = await latestParticipants(id);
  const photos = await latestPhotos(id, result.room);
  return { ...publicRoom(result.room, people, photos), peerId, sequence: result.sequence };
}

async function getEvents(id, query) {
  const peerId = String(query.peerId || '').slice(0, 64);
  if (!/^[\w-]{1,64}$/.test(peerId)) throw new ApiError(400, 'peerId required');
  const since = Math.max(0, Number.parseInt(query.since || '0', 10) || 0);
  const reference = roomRef(id);
  const participant = participantRef(id).doc(peerId);
  let participants;
  try {
    participants = await db().runTransaction(async (transaction) => {
      const [roomSnapshot, memberSnapshot, peopleSnapshot] = await Promise.all([
        transaction.get(reference), transaction.get(participant), transaction.get(participantRef(id)),
      ]);
      if (!roomSnapshot.exists || timestampMillis(roomSnapshot.data().expiresAt) <= Date.now()) throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
      if (!memberSnapshot.exists) throw new ApiError(403, 'NOT_A_PARTICIPANT', 'Join this room before polling it.');
      const now = Date.now();
      transaction.update(participant, { lastSeen: now });
      const fresh = peopleSnapshot.docs.filter((doc) => doc.id === peerId || now - (doc.data().lastSeen || 0) <= 15_000);
      for (const old of peopleSnapshot.docs) if (!fresh.includes(old)) transaction.delete(old.ref);
      return fresh.map((doc) => publicParticipant(doc.data()));
    });
  } catch (error) { throw error; }
  const snapshot = await eventRef(id).orderBy('seq', 'asc').startAfter(since).limit(140).get();
  const events = snapshot.docs.map((doc) => doc.data())
    .filter((event) => !event.to || event.to === peerId)
    .map(({ seq, type, data, from, at }) => ({ seq, type, data, from, at }));
  return { events, participants, serverNow: Date.now() };
}

async function appendEvent(id, body) {
  const peerId = String(body?.peerId || '').slice(0, 64);
  const type = String(body?.type || '');
  const data = body?.data && typeof body.data === 'object' ? body.data : {};
  if (!/^[\w-]{1,64}$/.test(peerId)) throw new ApiError(400, 'peerId required');
  if (!['signal', 'state', 'countdown', 'photo', 'presence', 'leave', 'expired'].includes(type)) throw new ApiError(400, 'Unknown event type');
  if (type === 'photo' && (typeof data.image !== 'string' || data.image.length > MAX_PHOTO_CHARS)) throw new ApiError(413, 'Photo is missing or too large', 'This photo is too large to share.');
  if (type === 'photo' && data.slot !== undefined && (!Number.isInteger(data.slot) || data.slot < 0 || data.slot >= 12)) throw new ApiError(400, 'Invalid photo slot');
  const patch = type === 'state' ? roomStylingPatch(data) : {};
  if (type === 'state') {
    if (['2x2', '2x4', '2x6'].includes(data.layout)) patch.layout = data.layout;
    if (['none', 'sparkles', 'hearts', 'snow', 'confetti'].includes(data.effect)) patch.effect = data.effect;
    if (['none', 'classic', 'christmas', 'valentine', 'halloween', 'retro'].includes(data.character)) patch.character = data.character;
    if ([3, 5].includes(Number(data.timer))) patch.timer = Number(data.timer);
  }
  const reference = roomRef(id);
  const participant = participantRef(id).doc(peerId);
  const result = await db().runTransaction(async (transaction) => {
    const [roomSnapshot, memberSnapshot] = await Promise.all([transaction.get(reference), transaction.get(participant)]);
    if (!roomSnapshot.exists || timestampMillis(roomSnapshot.data().expiresAt) <= Date.now()) throw new ApiError(410, 'ROOM_EXPIRED', 'This room has expired. Create a new room.');
    if (!memberSnapshot.exists) throw new ApiError(403, 'NOT_A_PARTICIPANT', 'Join this room before sending updates.');
    const room = roomSnapshot.data();
    const now = Date.now();
    if (type === 'expired') return { expired: true };
    if (type === 'presence') {
      const presence = { lastSeen: now };
      if (typeof data.ready === 'boolean') presence.ready = data.ready;
      transaction.update(participant, presence);
      return { ok: true, serverNow: now };
    }
    let remainingPeople = [];
    if (type === 'leave') {
      const people = await transaction.get(participantRef(id));
      remainingPeople = people.docs.filter((doc) => doc.id !== peerId && now - (doc.data().lastSeen || 0) <= 15_000).map((doc) => publicParticipant(doc.data()));
    }
    if (type === 'leave') transaction.delete(participant);
    else transaction.update(participant, { lastSeen: now });
    const sequence = (room.sequence || 0) + 1;
    const update = { ...patch, sequence };
    let eventData = type === 'state' ? patch : data;
    let eventType = type;
    if (type === 'countdown') {
      eventData = { startAt: countdownStartAt(data, now) };
      if (Number.isInteger(data.slot) && data.slot >= 0 && data.slot < 12) eventData.slot = data.slot;
    }
    if (type === 'photo') {
      const slot = data.slot ?? room.nextPhotoSlot ?? 0;
      if (slot >= 12) throw new ApiError(409, 'Photo strip is full', 'Retake an existing photo to replace it.');
      eventData = { id: String(data.id || sequence).slice(0, 64), image: data.image, slot, at: now, revision: sequence };
      update.nextPhotoSlot = Math.max(room.nextPhotoSlot || 0, slot + 1);
      transaction.set(photoRef(id).doc(String(slot)), eventData);
    }
    if (type === 'leave') {
      eventType = 'participants';
      eventData = remainingPeople;
    }
    transaction.update(reference, update);
    transaction.create(eventRef(id).doc(String(sequence)), {
      seq: sequence, type: eventType, data: eventData, from: peerId,
      to: body?.to ? String(body.to).slice(0, 64) : null,
      at: now, expiresAt: room.expiresAt,
    });
    const oldEvent = sequence - 140;
    if (oldEvent > 0) transaction.delete(eventRef(id).doc(String(oldEvent)));
    return { ok: true, serverNow: now, startAt: eventData?.startAt };
  });
  if (result.expired) { await deleteRoom(id); return { ok: true, serverNow: Date.now() }; }
  return result;
}

async function handleRoomRoute(req, segments) {
  const [id, action] = segments;
  validateRoomId(id);
  try {
    if (!action && req.method === 'GET') {
      const room = await readRoom(id);
      const [participants, photos] = await Promise.all([latestParticipants(id), latestPhotos(id, room)]);
      return { status: 200, body: publicRoom(room, participants, photos) };
    }
    if (action === 'join' && req.method === 'POST') return { status: 200, body: await joinRoom(id, req.body || {}) };
    if (action === 'events' && req.method === 'GET') return { status: 200, body: await getEvents(id, req.query || {}) };
    if (action === 'events' && req.method === 'POST') return { status: 200, body: await appendEvent(id, req.body || {}) };
    return { status: 405, body: { error: 'Method not allowed' } };
  } catch (error) {
    if (error instanceof ApiError && error.message === 'ROOM_EXPIRED') {
      await deleteRoom(id).catch((cleanupError) => console.warn('Unable to purge an expired SnapCap room:', cleanupError.message));
    }
    if (error instanceof ApiError) throw error;
    console.error('Firebase room operation failed:', error);
    throw new ApiError(502, error.message, 'Firebase could not complete the room request. Check the Firebase project and Vercel service account.');
  }
}

module.exports = { createRoom, handleRoomRoute, cleanupExpiredRooms, ApiError };

