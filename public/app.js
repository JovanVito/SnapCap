(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const byId = (id) => document.getElementById(id);
  const designs = {
    classic: { background: '#fffaf2', ink: '#33332d', accent: '#db8895', name: 'classic', title: 'JUST US THINGS', decoration: '✿' },
    christmas: { background: '#b93f48', ink: '#fff8e8', accent: '#47714e', name: 'christmas', title: 'MERRY LITTLE MOMENTS', decoration: '❄  ✦  ❄' },
    valentine: { background: '#f4bfd0', ink: '#762f4d', accent: '#bf3f69', name: 'valentine', title: 'MADE WITH A LITTLE LOVE', decoration: '♡   ♥   ♡' },
    halloween: { background: '#383044', ink: '#ffe0a3', accent: '#e28943', name: 'halloween', title: 'SPOOKY LITTLE MOMENTS', decoration: '☾  ✦  ☽' },
    retro: { background: '#282a25', ink: '#efe1ae', accent: '#c86e51', name: 'retro film', title: 'A ROLL TO REMEMBER', decoration: '35 MM  ·  ✳  ·  400 ISO' },
    'pink-dots': { background: '#efc7d3', ink: '#593747', accent: '#ac647f', name: 'pink dots', title: 'LITTLE THINGS WE KEPT', decoration: '✦  ♡  ✦', paper: 'dots', photoFilter: 'mono' },
    'paper-notes': { background: '#f6f0e4', ink: '#444036', accent: '#69765c', name: 'paper notes', title: 'A PAGE FROM TODAY', decoration: '✎  ✳  ♡', paper: 'grid', photoFilter: 'warm' },
    'midnight-lace': { background: '#272841', ink: '#fff3dc', accent: '#e7bd73', name: 'midnight lace', title: 'AFTER THE STARS CAME OUT', decoration: '✦  ☾  ✦', motif: 'lace', photoFilter: 'mono' },
    'pocket-arcade': { background: '#304840', ink: '#f9efcd', accent: '#bde58a', name: 'pocket arcade', title: 'MEMORY SAVED', decoration: '▣  PRESS PLAY  ▣', motif: 'pixels', photoFilter: 'warm' },
    'cartoon-club': { background: '#e4d8ff', ink: '#452945', accent: '#ce5475', name: 'cartoon club', title: 'THE GIGGLE ISSUE', decoration: '✷  SNAP!  ✷', motif: 'comics' },
    'berry-picnic': { background: '#fff1d8', ink: '#572b38', accent: '#be4564', name: 'berry picnic', title: 'A SWEET LITTLE DAY', decoration: '✿  ♡  ✿', motif: 'berries' },
  };
  const framePalettes = {
    cream: { background: '#f6efdf', ink: '#42372c', accent: '#866b53', label: '#fff9ee' },
    blush: { background: '#f3c4d1', ink: '#593747', accent: '#ab607b', label: '#ffe7ef' },
    cherry: { background: '#a9324b', ink: '#fff0ec', accent: '#f6a8b5', label: '#812438' },
    sage: { background: '#cad7b8', ink: '#344732', accent: '#657e54', label: '#edf3e2' },
    lilac: { background: '#ded2ee', ink: '#47345c', accent: '#80659b', label: '#f4ebff' },
    ink: { background: '#29282f', ink: '#f9f1e8', accent: '#ceaf88', label: '#3a3541' },
  };
  const photoFilters = {
    mono: { css: 'grayscale(1) sepia(.16) contrast(1.08)', saturation: 0, sepia: 0, contrast: 1.08, gains: [1.06, 1.02, .96] },
    warm: { css: 'sepia(.22) saturate(.72)', saturation: .72, sepia: .22, contrast: 1, gains: [1, 1, 1] },
    cool: { css: 'sepia(.16) hue-rotate(155deg) saturate(.8) contrast(1.05)', saturation: .8, sepia: 0, contrast: 1.05, gains: [.92, 1, 1.1] },
    faded: { css: 'saturate(.75) contrast(.82) brightness(1.08)', saturation: .75, sepia: 0, contrast: .82, gains: [1.08, 1.08, 1.08] },
  };
  function activePhotoFilter() {
    const name = state.photoFilter === 'theme' ? designs[state.theme].photoFilter : state.photoFilter;
    return Object.hasOwn(photoFilters, name) ? photoFilters[name] : null;
  }
  const roomIdFromPath = location.pathname.match(/^\/room\/([\w-]+)\/?$/)?.[1];
  const params = new URLSearchParams(location.search);
  const hasRoom = !!roomIdFromPath || params.has('room');
  const preferredRoomId = roomIdFromPath || params.get('room');
  const state = { roomId: null, peerId: crypto.randomUUID(), name: `Friend ${Math.floor(Math.random() * 80 + 20)}`, expiresAt: 0, serverOffset: 0, layout: '2x4', theme: 'classic', effect: 'none', character: 'none', timer: 3, photos: [], participants: [], previewPhotoId: null, sequence: 0, localStream: null, connections: new Map(), remoteStreams: new Map(), pendingCandidates: new Map(), poller: null, ticker: null, heartbeat: null, cameraPending: false, capturePending: false, expired: false, toastTimer: null, activeCaptureTimeout: null, renderVersion: 0, renderTask: Promise.resolve() };
  const localVideo = byId('local-video'), remoteVideo = byId('remote-video'), compositor = byId('compositor'), ctx = compositor.getContext('2d'), preview = byId('strip-preview');
  const previewCtx = preview.getContext('2d');
  const characters = Object.fromEntries(['classic', 'christmas', 'valentine', 'halloween', 'retro'].map((name) => { const image = new Image(); image.src = `/assets/characters/${name}.svg`; return [name, image]; }));

  async function api(path, options = {}) {
    const sentAt = Date.now();
    const response = await fetch(path, { cache: 'no-store', ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...options.headers } });
    const receivedAt = Date.now();
    if (response.status === 410) throw new Error('expired');
    if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.error || `Request failed (${response.status})`); }
    const result = await response.json();
    if (result.serverNow) result.clockOffset = result.serverNow - (sentAt + (receivedAt - sentAt) / 2);
    return result;
  }
  const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
  const roomPath = () => `/api/rooms/${encodeURIComponent(state.roomId)}`;

  function toast(message) {
    const el = byId('toast'); el.textContent = message; el.classList.add('is-visible');
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2700);
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }

  async function createRoom() {
    const button = byId('create-room'); button.disabled = true; button.innerHTML = '<span>Setting up your booth…</span> <span>✳</span>';
    try {
      const room = await post('/api/rooms', {});
      history.pushState({}, '', `/room/${room.id}`);
      await enterRoom(room.id, room);
    } catch (error) { toast(`Couldn't create a room: ${error.message}`); button.disabled = false; button.innerHTML = '<span>Create a room</span><span class="button-arrow">↗</span>'; }
  }

  async function enterRoom(id, initialRoom = null) {
    state.roomId = id;
    byId('landing').classList.add('hidden'); byId('expired').classList.add('hidden'); byId('studio').classList.remove('hidden');
    byId('room-id').textContent = id.slice(0, 6).toUpperCase();
    try {
      const result = await post(`${roomPath()}/join`, { peerId: state.peerId, name: state.name });
      hydrateRoom({ ...initialRoom, ...result });
      startRoomLoops(); startCamera(); updateRoomUrl();
      for (const person of state.participants) if (person.id !== state.peerId) connectToPerson(person.id);
    } catch (error) {
      if (error.message === 'expired') showExpired();
      else { byId('landing').classList.remove('hidden'); byId('studio').classList.add('hidden'); toast(`Couldn't join this room: ${error.message}`); }
    }
  }

  function hydrateRoom(room) {
    if (room.clockOffset !== undefined) state.serverOffset = room.clockOffset;
    state.expiresAt = room.expiresAt; state.layout = room.layout || state.layout; state.theme = room.theme || state.theme; state.effect = room.effect || 'none'; state.character = room.character || 'none'; state.timer = room.timer || state.timer; state.photos = room.photos || []; state.participants = room.participants || []; state.sequence = room.sequence || 0;
    state.frameColor = Object.hasOwn(framePalettes, room.frameColor) ? room.frameColor : 'theme';
    state.photoFilter = validPhotoFilter(room.photoFilter) ? room.photoFilter : 'theme';
    renderPhotos(); renderParticipants(); tickTimer();
  }
  function updateRoomUrl() { if (!state.roomId) return; document.title = `Snap4Cuts · Room ${state.roomId}`; }
  function startRoomLoops() {
    clearInterval(state.poller); clearInterval(state.ticker); clearInterval(state.heartbeat);
    state.poller = setInterval(pollEvents, 700); state.heartbeat = setInterval(() => sendEvent('presence', {}), 4500); state.ticker = setInterval(tickTimer, 250);
    pollEvents();
  }

  async function pollEvents() {
    if (!state.roomId || state.expired) return;
    try {
      const result = await api(`${roomPath()}/events?peerId=${encodeURIComponent(state.peerId)}&since=${state.sequence}`);
      if (result.clockOffset !== undefined) state.serverOffset = result.clockOffset;
      if (Array.isArray(result.participants)) syncParticipants(result.participants);
      for (const event of result.events) {
        if (event.seq <= state.sequence) continue;
        state.sequence = event.seq;
        if (event.from === state.peerId && !['participants', 'state'].includes(event.type)) continue;
        await handleEvent(event);
      }
    } catch (error) { if (error.message === 'expired') showExpired(); else setConnectionError(); }
  }
  async function handleEvent(event) {
    const { type, data, from } = event;
    if (type === 'participants') {
      syncParticipants(data || []);
    } else if (type === 'signal') await receiveSignal(from, data);
    else if (type === 'state') {
      const previous = [state.layout, state.theme, state.effect, state.character, state.timer, state.frameColor, state.photoFilter];
      for (const key of ['layout', 'effect', 'character', 'timer']) {
        if (data[key] !== undefined) state[key] = data[key];
      }
      if (Object.hasOwn(designs, data.theme)) state.theme = data.theme;
      if (data.frameColor === 'theme' || Object.hasOwn(framePalettes, data.frameColor)) state.frameColor = data.frameColor;
      if (validPhotoFilter(data.photoFilter)) state.photoFilter = data.photoFilter;
      if (data.effect !== undefined) renderEffect();
      const current = [state.layout, state.theme, state.effect, state.character, state.timer, state.frameColor, state.photoFilter];
      if (current.some((value, index) => value !== previous[index])) renderPhotos();
    } else if (type === 'countdown' && !state.capturePending) {
      const remaining = data.startAt - Date.now() - state.serverOffset;
      if (remaining > 0) startCountdown(remaining);
    }
    else if (type === 'photo' && data.image && !state.photos.some((photo) => photo.id === data.id)) { state.photos.push(data); state.previewPhotoId = data.id; if (state.photos.length > 12) state.photos.shift(); renderPhotos(); }
  }
  async function sendEvent(type, data = {}, to = null) {
    if (!state.roomId || state.expired) return;
    try { return await post(`${roomPath()}/events`, { peerId: state.peerId, type, data, to }); }
    catch (error) { if (error.message === 'expired') showExpired(); throw error; }
  }

  async function startCamera() {
    if (state.cameraPending || state.localStream || !state.roomId || state.expired) return;
    state.cameraPending = true;
    if (!navigator.mediaDevices?.getUserMedia) { showCameraError('Camera access requires a secure connection. Use localhost or open this site over HTTPS.'); state.cameraPending = false; return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      if (state.expired) { stream.getTracks().forEach((track) => track.stop()); return; }
      state.localStream = stream; localVideo.srcObject = stream; byId('camera-error').classList.add('hidden'); byId('camera-note').innerHTML = '<span>✿</span><span>Your camera stays right here on your device.</span>';
      for (const connection of state.connections.values()) for (const track of stream.getTracks()) connection.pc.addTrack(track, stream);
    } catch (error) {
      const denied = error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError';
      showCameraError(denied ? 'Camera permission was denied. Allow camera access in your browser settings, then try again.' : 'We couldn’t find a camera. Connect or enable a camera, then give it another try.');
    } finally { state.cameraPending = false; }
  }
  function showCameraError(message) { byId('camera-error-message').textContent = message; byId('camera-error').classList.remove('hidden'); }
  function setConnectionError() { byId('connection-status').innerHTML = '<i style="background:#da8585"></i> RECONNECTING TO THE BOOTH'; }

  function connectToPerson(remoteId) {
    if (!remoteId || remoteId === state.peerId || state.connections.has(remoteId) || !state.roomId || state.expired) return;
    if (state.connections.size >= 5) { toast('This booth has room for up to six friends.'); return; }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] });
    const connection = { pc, remoteId, offered: false }; state.connections.set(remoteId, connection);
    if (state.localStream) state.localStream.getTracks().forEach((track) => pc.addTrack(track, state.localStream));
    pc.ontrack = (event) => { state.remoteStreams.set(remoteId, event.streams[0]); renderRemoteFeeds(); };
    pc.onicecandidate = ({ candidate }) => { if (candidate) sendEvent('signal', { candidate }, remoteId); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') { setConnectionError(); pc.restartIce(); }
      if (pc.connectionState === 'disconnected') setConnectionError();
      if (pc.connectionState === 'connected') renderParticipants();
      if (pc.connectionState === 'closed') { state.remoteStreams.delete(remoteId); renderRemoteFeeds(); }
    };
    // Exactly one side originates an offer, avoiding simultaneous-offer collisions.
    if (state.peerId.localeCompare(remoteId) < 0) makeOffer(connection);
  }
  async function makeOffer(connection) {
    if (connection.offered || connection.pc.signalingState !== 'stable') return;
    connection.offered = true;
    try { const offer = await connection.pc.createOffer(); await connection.pc.setLocalDescription(offer); await sendEvent('signal', { description: connection.pc.localDescription }, connection.remoteId); }
    catch (error) { connection.offered = false; console.warn('Unable to create the room connection', error); }
  }
  async function receiveSignal(from, data) {
    connectToPerson(from); const connection = state.connections.get(from); if (!connection || !data) return;
    const { pc } = connection;
    try {
      if (data.description) {
        if (data.description.type === 'offer' && pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' });
        await pc.setRemoteDescription(data.description);
        for (const candidate of state.pendingCandidates.get(from) || []) await pc.addIceCandidate(candidate);
        state.pendingCandidates.delete(from);
        if (data.description.type === 'offer') { const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); await sendEvent('signal', { description: pc.localDescription }, from); }
      } else if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
        else { const queued = state.pendingCandidates.get(from) || []; queued.push(data.candidate); state.pendingCandidates.set(from, queued); }
      }
    } catch (error) { console.warn('Unable to apply a peer signal', error); }
  }
  function renderParticipants() {
    const count = state.participants.length || 1;
    const phrase = count === 1 ? 'Just you, for now' : `${count} friends in the booth`;
    byId('header-participants').textContent = phrase;
    byId('connection-status').innerHTML = `<i></i> ${escapeHtml(phrase.toUpperCase())}`;
    byId('guest-name').textContent = count > 1 ? escapeHtml(state.participants.find((p) => p.id !== state.peerId)?.name.toUpperCase() || 'YOUR FRIEND') : 'WAITING FOR FRIEND';
    if (count > 1) byId('guest-placeholder').innerHTML = `<span class="guest-avatar">✳</span><span>WAITING FOR<br>CAMERA CONNECTION</span>`;
    renderRemoteFeeds();
  }
  function syncParticipants(people) {
    const next = people.map(({ id, name }) => ({ id, name }));
    if (JSON.stringify(next) === JSON.stringify(state.participants)) return;
    state.participants = next; renderParticipants();
    for (const person of next) if (person.id !== state.peerId) connectToPerson(person.id);
    for (const [id, connection] of state.connections) if (!next.some((person) => person.id === id)) { connection.close(); state.connections.delete(id); }
  }
  function renderRemoteFeeds() {
    const grid = byId('remote-grid'), peers = [...state.remoteStreams.entries()];
    grid.replaceChildren();
    if (!peers.length) { byId('guest-placeholder').classList.remove('hidden'); byId('guest-name').textContent = state.participants.length > 1 ? 'CONNECTING…' : 'WAITING FOR FRIEND'; remoteVideo.srcObject = null; return; }
    byId('guest-placeholder').classList.add('hidden'); remoteVideo.srcObject = peers[0][1];
    grid.style.gridTemplateColumns = `repeat(${Math.ceil(Math.sqrt(peers.length))},1fr)`;
    grid.style.gridTemplateRows = `repeat(${Math.ceil(peers.length / Math.ceil(Math.sqrt(peers.length)))},1fr)`;
    peers.forEach(([id, stream]) => {
      const person = state.participants.find((candidate) => candidate.id === id), wrapper = document.createElement('div'), video = document.createElement('video'), label = document.createElement('span');
      wrapper.className = 'remote-tile'; video.autoplay = true; video.playsInline = true; video.srcObject = stream; label.textContent = person?.name || 'FRIEND'; wrapper.append(video, label); grid.append(wrapper);
    });
    byId('guest-name').textContent = peers.length > 1 ? `${peers.length} FRIENDS ON CAMERA` : (state.participants.find((person) => person.id === peers[0][0])?.name || 'YOUR FRIEND').toUpperCase();
  }

  function tickTimer() {
    if (!state.expiresAt || state.expired) return;
    const seconds = Math.max(0, Math.ceil((state.expiresAt - (Date.now() + state.serverOffset)) / 1000));
    const formatted = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    byId('timer-value').textContent = formatted; byId('footer-timer').textContent = formatted;
    if (seconds === 0) showExpired();
  }

  function validPhotoFilter(value) {
    return value === 'theme' || value === 'original' || Object.hasOwn(photoFilters, value);
  }

  let settingsUpload = Promise.resolve();
  function changeSetting(key, value) {
    const roomId = state.roomId;
    if (!roomId || state.expired) return;
    const nextValue = key === 'timer' ? Number(value) : value;
    state[key] = nextValue;
    if (key === 'effect') renderEffect();
    renderPhotos();
    settingsUpload = settingsUpload.then(() => {
      if (state.roomId === roomId && !state.expired) return sendEvent('state', { [key]: nextValue });
    }).catch((error) => {
      if (state.roomId === roomId && !state.expired) toast(`Couldn't sync this setting: ${error.message}`);
    });
  }
  function renderSettings() {
    document.querySelectorAll('.layout-option').forEach((button) => button.classList.toggle('is-active', button.dataset.layout === state.layout));
    document.querySelectorAll('.theme-option').forEach((button) => {
      const active = button.dataset.theme === state.theme;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const colorSelect = byId('frame-color');
    colorSelect.value = state.frameColor || 'theme';
    colorSelect.style.setProperty('--current-frame-color', framePalettes[state.frameColor]?.background || designs[state.theme].background);
    byId('photo-filter').value = state.photoFilter || 'theme';
    document.querySelectorAll('.effect-option').forEach((button) => { const active = button.dataset.effect === state.effect; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    document.querySelectorAll('.character-option').forEach((button) => { const active = button.dataset.character === state.character; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    document.querySelectorAll('.timer-option').forEach((button) => button.classList.toggle('is-active', Number(button.dataset.timer) === state.timer));
    const total = Number(state.layout.split('x')[0]) * Number(state.layout.split('x')[1]);
    byId('photo-total').textContent = ` / ${total} SNAPS`;
    byId('photo-count').textContent = `${Math.min(state.photos.length, total)}`;
    byId('strip-preview-count').textContent = `${Math.min(state.photos.length, total)} / ${total} snaps`;
    byId('strip-preview-hint').textContent = state.photos.length ? 'Looking cute already.' : 'Your little moments will show up here.';
    byId('next-preview').textContent = designs[state.theme].decoration.slice(0, 1);
    renderShotRail(); renderCharacterPreview();
  }
  function renderCharacterPreview() {
    const sticker = byId('latest-mascot'), source = characters[state.character];
    if (state.character === 'none' || !source) { sticker.classList.add('hidden'); return; }
    sticker.src = source.src; sticker.classList.remove('hidden');
  }
  function renderShotRail() {
    const rail = byId('shot-thumbnails'), latest = byId('latest-snapshot'), total = Number(state.layout.split('x')[0]) * Number(state.layout.split('x')[1]);
    if (!state.photos.length) {
      latest.classList.add('hidden'); rail.replaceChildren();
      const empty = document.createElement('span'); empty.className = 'shot-empty'; empty.textContent = 'Your first snap will pop up here ✳'; rail.append(empty); return;
    }
    const selected = state.photos.find((photo) => photo.id === state.previewPhotoId) || state.photos.at(-1);
    state.previewPhotoId = selected.id;
    const filter = activePhotoFilter();
    latest.classList.remove('hidden');
    byId('latest-photo').src = selected.image;
    byId('latest-photo').style.filter = filter?.css || 'none';
    const position = state.photos.findIndex((photo) => photo.id === selected.id) + 1;
    byId('latest-count').textContent = `${String(position).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    renderCharacterPreview(); rail.replaceChildren();
    state.photos.slice(-12).forEach((photo, index) => {
      const button = document.createElement('button'), image = document.createElement('img'), label = document.createElement('span');
      button.type = 'button'; button.className = `shot-thumb${photo.id === selected.id ? ' is-active' : ''}`; button.setAttribute('aria-label', `Preview photo ${index + 1}`); button.setAttribute('aria-pressed', String(photo.id === selected.id));
      image.src = photo.image; image.alt = ''; image.style.filter = filter?.css || 'none';
      label.textContent = String(index + 1).padStart(2, '0'); button.append(image, label);
      button.addEventListener('click', () => { state.previewPhotoId = photo.id; renderShotRail(); }); rail.append(button);
    });
  }
  function renderEffect() {
    const layer = byId('live-effects'); layer.dataset.effect = state.effect; layer.replaceChildren();
    if (state.effect === 'none') return;
    const glyphs = { sparkles: ['✦', '✧', '✳', '⋆'], hearts: ['♡', '♥', 'ღ'], snow: ['❄', '✼', '❅'], confetti: ['✦', '●', '■', '◆'] }[state.effect] || [];
    for (let i = 0; i < 13; i++) {
      const particle = document.createElement('span'), left = 5 + Math.random() * 90;
      particle.className = 'effect-particle'; particle.textContent = glyphs[i % glyphs.length];
      particle.style.setProperty('--x', `${left}%`); particle.style.setProperty('--y', `${48 + Math.random() * 58}%`);
      particle.style.setProperty('--size', `${12 + Math.random() * 18}px`); particle.style.setProperty('--delay', `${-Math.random() * 5}s`);
      particle.style.setProperty('--duration', `${3.5 + Math.random() * 3.5}s`); particle.style.setProperty('--drift', `${Math.round(Math.random() * 50 - 25)}px`);
      layer.append(particle);
    }
  }

  function beginCapture() {
    if (state.capturePending || state.expired) return;
    if (!state.localStream || !localVideo.videoWidth) { toast('Turn on your camera to take your first snap.'); byId('camera-error').classList.remove('hidden'); return; }
    const total = Number(state.layout.split('x')[0]) * Number(state.layout.split('x')[1]);
    if (state.photos.length >= total) { openShareModal(); return; }
    const durationMs = state.timer * 1000;
    const startAt = Date.now() + state.serverOffset + durationMs;
    const roomId = state.roomId;
    const countdownSync = sendEvent('countdown', { durationMs, startAt }).catch((error) => {
      if (state.roomId === roomId && !state.expired) toast(`The countdown couldn't sync: ${error.message}`);
    });
    startCountdown(durationMs, () => captureAndShare(roomId, countdownSync));
  }
  function startCountdown(durationMs, onCapture) {
    if (state.expired) return;
    const deadline = performance.now() + durationMs;
    state.capturePending = true; byId('shutter').disabled = true;
    const overlay = byId('countdown-overlay'), number = byId('countdown-number'); overlay.classList.remove('hidden');
    const countdown = () => {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        overlay.classList.add('hidden');
        const flash = byId('flash'); flash.classList.remove('pop'); void flash.offsetWidth; flash.classList.add('pop');
        state.capturePending = false; byId('shutter').disabled = false;
        onCapture?.();
        return;
      }
      number.textContent = Math.max(1, Math.ceil(remaining / 1000));
      state.activeCaptureTimeout = setTimeout(countdown, Math.min(100, remaining));
    };
    countdown();
  }
  function drawCover(context, source, x, y, width, height, mirror = false) {
    if (!source || !source.videoWidth && !source.naturalWidth) { context.fillStyle = '#a8b1a0'; context.fillRect(x, y, width, height); context.fillStyle = '#485346'; context.font = '500 23px "DM Sans", sans-serif'; context.textAlign = 'center'; context.fillText('Camera ready soon', x + width / 2, y + height / 2); return; }
    const sw = source.videoWidth || source.naturalWidth, sh = source.videoHeight || source.naturalHeight;
    const scale = Math.max(width / sw, height / sh), cropW = width / scale, cropH = height / scale, sx = (sw - cropW) / 2, sy = (sh - cropH) / 2;
    context.save(); if (mirror) { context.translate(x + width, y); context.scale(-1, 1); context.drawImage(source, sx, sy, cropW, cropH, 0, 0, width, height); } else context.drawImage(source, sx, sy, cropW, cropH, x, y, width, height); context.restore();
  }
  function captureScene() {
    compositor.width = 900; compositor.height = 540;
    ctx.fillStyle = '#f7f2e9'; ctx.fillRect(0, 0, compositor.width, compositor.height);
    const gap = 20, pad = 24, width = (compositor.width - pad * 2 - gap) / 2, height = compositor.height - pad * 2;
    const feeds = [localVideo, ...[...state.remoteStreams.values()].filter((video) => video.readyState >= 2 && video.videoWidth > 0)];
    const columns = Math.ceil(Math.sqrt(feeds.length)), rows = Math.ceil(feeds.length / columns), tileW = (compositor.width - pad * 2 - (columns - 1) * gap) / columns, tileH = (compositor.height - pad * 2 - (rows - 1) * gap) / rows;
    feeds.forEach((feed, index) => {
      const x = pad + (index % columns) * (tileW + gap), y = pad + Math.floor(index / columns) * (tileH + gap);
      drawCover(ctx, feed, x, y, tileW, tileH, index === 0 && byId('mirror-toggle').getAttribute('aria-pressed') === 'true');
      drawEffect(ctx, x, y, tileW, tileH, state.effect, index);
    });
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(pad, compositor.height - 64, compositor.width - pad * 2, 36);
    ctx.fillStyle = '#717168'; ctx.font = '500 15px "DM Mono", monospace'; ctx.textAlign = 'center';
    const names = state.participants.map((person) => person.name.toUpperCase()).join('   ✳   ');
    ctx.fillText(names || 'A LITTLE PHOTOBOOTH MOMENT', compositor.width / 2, compositor.height - 41);
    return compositor.toDataURL('image/jpeg', .72);
  }
  function drawEffect(context, x, y, width, height, effect, seed = 0) {
    const glyphs = { sparkles: ['✦', '✧', '✳', '⋆'], hearts: ['♡', '♥', 'ღ'], snow: ['❄', '✼', '❅'] };
    const colors = { sparkles: '#fff0a8', hearts: '#ff86a5', snow: '#effaff' };
    if (effect === 'none') return;
    context.save(); context.textAlign = 'center'; context.textBaseline = 'middle'; context.globalAlpha = .85;
    if (effect === 'confetti') {
      const palette = ['#ffcb70', '#fa7e9c', '#8ce0cc', '#fff4d3', '#a9a1eb'];
      for (let i = 0; i < 15; i++) {
        const px = x + ((i * 37 + seed * 19 + 11) % 89 + 5) / 100 * width, py = y + ((i * 53 + seed * 13 + 9) % 75 + 5) / 100 * height;
        context.save(); context.translate(px, py); context.rotate((i * 29 + seed * 17) * Math.PI / 180); context.fillStyle = palette[(i + seed) % palette.length]; context.fillRect(-4, -9, 8, 18); context.restore();
      }
    } else {
      const symbols = glyphs[effect] || [];
      const positions = [[.12,.2],[.81,.17],[.88,.4],[.14,.58],[.77,.68],[.23,.85],[.53,.12],[.9,.82],[.43,.76]];
      context.fillStyle = colors[effect] || '#fff0a8';
      positions.forEach(([px, py], index) => { context.globalAlpha = .58 + (index % 3) * .12; context.font = `${20 + (index % 3) * 7}px Georgia`; context.fillText(symbols[(index + seed) % symbols.length], x + px * width, y + py * height); });
    }
    context.restore();
  }
  function drawCharacter(context, image, x, y, size) {
    if (!image?.naturalWidth) return;
    context.save(); context.shadowColor = '#19161355'; context.shadowBlur = size * .12; context.shadowOffsetY = size * .045;
    context.drawImage(image, x, y, size, size); context.restore();
  }
  let photoUpload = Promise.resolve();
  function captureAndShare(roomId, countdownSync) {
    try {
      const total = Number(state.layout.split('x')[0]) * Number(state.layout.split('x')[1]);
      if (state.photos.length >= total) return;
      const image = captureScene(), photo = { id: crypto.randomUUID(), image, at: Date.now() };
      state.photos.push(photo); state.previewPhotoId = photo.id; if (state.photos.length > 12) state.photos.shift();
      renderPhotos();
      photoUpload = photoUpload.then(async () => {
        await countdownSync;
        if (state.roomId === roomId && !state.expired) await sendEvent('photo', photo);
      }).catch((error) => {
        if (state.roomId === roomId && !state.expired) toast(`This photo couldn't sync: ${error.message}`);
      });
      if (state.photos.length >= total) setTimeout(openShareModal, 650);
    } catch (error) { toast(`This photo didn’t quite come through: ${error.message}`); }
  }

  function renderPhotos() {
    renderSettings();
    const version = ++state.renderVersion, theme = state.theme, layout = state.layout, character = state.character;
    const rows = Number(layout.split('x')[1]), width = 1000, gap = 20;
    const pad = theme === 'retro' || designs[theme].motif ? 64 : 44;
    const slotH = Math.round((width - pad * 2 - gap) / 2), footer = 115, height = pad * 2 + rows * slotH + (rows - 1) * gap + footer + 18;
    const temporary = document.createElement('canvas'); temporary.width = width; temporary.height = height;
    const filter = activePhotoFilter(), palette = framePalettes[state.frameColor];
    const out = temporary.getContext('2d', { willReadFrequently: Boolean(filter) });
    const design = { ...designs[theme], ...palette };
    const photos = state.photos.slice(0, rows * 2);
    out.fillStyle = design.background; out.fillRect(0, 0, width, height);
    if (design.paper) drawPaperPattern(out, width, height, design);
    if (theme === 'retro') {
      out.fillStyle = design.accent;
      for (let y = 33; y < height - 30; y += 38) { out.fillRect(16, y, 23, 23); out.fillRect(width - 39, y, 23, 23); }
      out.fillStyle = palette?.label || '#e6d9a8'; for (let y = 37; y < height - 30; y += 38) { out.fillRect(20, y + 4, 15, 15); out.fillRect(width - 35, y + 4, 15, 15); }
    }
    for (let i = 0; i < rows * 2; i++) {
      const x = pad + (i % 2) * (slotH + gap), y = pad + Math.floor(i / 2) * (slotH + gap);
      out.fillStyle = '#211f1c19'; out.fillRect(x - 3, y + 3, slotH, slotH);
      if (!photos[i]) {
        out.fillStyle = theme === 'classic' && !palette ? '#eee8dd' : `${design.ink}16`; out.fillRect(x, y, slotH, slotH);
        out.strokeStyle = theme === 'classic' && !palette ? '#ddd3c5' : `${design.ink}38`; out.setLineDash([9, 8]); out.lineWidth = 2; out.strokeRect(x + 8, y + 8, slotH - 16, slotH - 16); out.setLineDash([]);
        out.fillStyle = design.accent; out.font = '34px Georgia'; out.textAlign = 'center'; out.textBaseline = 'middle'; out.fillText(['✳', '✿', '♡', '✦', '☼', '✺'][i % 6], x + slotH / 2, y + slotH / 2);
        out.fillStyle = design.ink; out.globalAlpha = .65; out.font = '500 13px "DM Mono", monospace'; out.fillText(`SNAP ${String(i + 1).padStart(2, '0')}`, x + slotH / 2, y + slotH / 2 + 39); out.globalAlpha = 1;
      }
    }
    state.renderTask = (async () => {
      for (let i = 0; i < photos.length; i++) {
        const image = new Image(); await new Promise((resolve) => { image.onload = resolve; image.onerror = resolve; image.src = photos[i].image; });
        if (version !== state.renderVersion) return;
        if (!image.naturalWidth) continue;
        const x = pad + (i % 2) * (slotH + gap);
        const y = pad + Math.floor(i / 2) * (slotH + gap);
        drawCover(out, image, x, y, slotH, slotH);
        if (filter) applyPhotoFilter(out, x, y, slotH, filter);
      }
      const mascot = characters[character];
      if (mascot) {
        if (!mascot.complete) await new Promise((resolve) => { mascot.addEventListener('load', resolve, { once: true }); mascot.addEventListener('error', resolve, { once: true }); });
        if (mascot.naturalWidth) for (let i = 0; i < rows * 2; i++) {
          const cellX = pad + (i % 2) * (slotH + gap), cellY = pad + Math.floor(i / 2) * (slotH + gap), stickerSize = Math.round(slotH * .22);
          drawCharacter(out, mascot, cellX + slotH - stickerSize - 9, cellY + slotH - stickerSize - 9, stickerSize);
        }
      }
      if (version !== state.renderVersion) return;
      drawFrame(temporary, design, footer, pad);
      compositor.width = temporary.width; compositor.height = temporary.height; ctx.drawImage(temporary, 0, 0); refreshPreview();
    })();
    return state.renderTask;
  }
  function applyPhotoFilter(context, x, y, size, filter) {
    const image = context.getImageData(x, y, size, size);
    const pixels = image.data;
    const { saturation, sepia, contrast, gains } = filter;
    const shift = 128 * (1 - contrast);
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const tone = r * .213 + g * .715 + b * .072;
      const red = r + (.393 * r + .769 * g + .189 * b - r) * sepia;
      const green = g + (.349 * r + .686 * g + .168 * b - g) * sepia;
      const blue = b + (.272 * r + .534 * g + .131 * b - b) * sepia;
      const warmTone = sepia ? red * .213 + green * .715 + blue * .072 : tone;
      pixels[i] = ((warmTone + (red - warmTone) * saturation) * contrast + shift) * gains[0];
      pixels[i + 1] = ((warmTone + (green - warmTone) * saturation) * contrast + shift) * gains[1];
      pixels[i + 2] = ((warmTone + (blue - warmTone) * saturation) * contrast + shift) * gains[2];
    }
    context.putImageData(image, x, y);
  }

  function drawPaperPattern(context, width, height, design) {
    const spacing = design.paper === 'dots' ? 38 : 24;
    context.save();
    context.beginPath();
    if (design.paper === 'dots') {
      context.fillStyle = design.accent;
      context.globalAlpha = .24;
      for (let y = 12; y < height; y += spacing) {
        const offset = Math.floor(y / spacing) % 2 ? spacing / 2 : 0;
        for (let x = 12 + offset; x < width; x += spacing) {
          context.moveTo(x + 4, y);
          context.arc(x, y, 4, 0, Math.PI * 2);
        }
      }
      context.fill();
    } else {
      context.strokeStyle = design.accent;
      context.globalAlpha = .18;
      for (let x = 12; x < width; x += spacing) { context.moveTo(x, 0); context.lineTo(x, height); }
      for (let y = 12; y < height; y += spacing) { context.moveTo(0, y); context.lineTo(width, y); }
      context.stroke();
    }
    context.restore();
  }
  function drawFrameMotif(context, width, height, pad, design) {
    context.save();
    context.strokeStyle = design.accent;
    context.fillStyle = design.accent;
    context.lineWidth = 2;
    context.strokeRect(9, 9, width - 18, height - 18);
    if (design.motif === 'lace') context.strokeRect(15, 15, width - 30, height - 30);

    const motifs = {
      lace(x, y) {
        context.beginPath();
        context.moveTo(x, y - 11); context.lineTo(x + 3, y - 3);
        context.lineTo(x + 11, y); context.lineTo(x + 3, y + 3);
        context.lineTo(x, y + 11); context.lineTo(x - 3, y + 3);
        context.lineTo(x - 11, y); context.lineTo(x - 3, y - 3);
        context.closePath(); context.fill();
        context.beginPath(); context.arc(x, y, 15, 0, Math.PI * 2); context.stroke();
      },
      pixels(x, y) {
        context.strokeRect(x - 12, y - 9, 24, 18);
        context.fillRect(x - 7, y - 4, 14, 8);
        context.fillRect(x - 6, y + 11, 12, 3);
      },
      comics(x, y) {
        context.beginPath(); context.ellipse(x, y, 16, 11, 0, 0, Math.PI * 2); context.stroke();
        context.beginPath();
        context.moveTo(x - 4, y + 10); context.lineTo(x - 9, y + 16); context.lineTo(x + 4, y + 10);
        context.stroke();
        for (let i = -1; i <= 1; i++) context.fillRect(x + i * 6 - 1, y - 1, 3, 3);
      },
      berries(x, y) {
        context.beginPath();
        context.moveTo(x, y - 6);
        context.bezierCurveTo(x - 22, y - 18, x - 16, y + 8, x, y + 15);
        context.bezierCurveTo(x + 16, y + 8, x + 22, y - 18, x, y - 6);
        context.fill();
        context.beginPath();
        context.moveTo(x - 8, y - 13); context.lineTo(x, y - 8); context.lineTo(x + 7, y - 15);
        context.stroke();
        context.save();
        context.fillStyle = design.background;
        for (const [dx, dy] of [[-5, 1], [5, 1], [0, 6]]) context.fillRect(x + dx - 1, y + dy, 2, 3);
        context.restore();
      },
    };

    for (let y = 75; y < height - 55; y += 94) {
      motifs[design.motif](pad / 2 + 3, y);
      motifs[design.motif](width - pad / 2 - 3, y);
    }
    context.restore();
  }

  function drawFrame(canvas, design, footer, pad) {
    const context = canvas.getContext('2d'), width = canvas.width, height = canvas.height;
    if (design.motif) drawFrameMotif(context, width, height, pad, design);
    if (design.paper) {
      context.fillStyle = design.label || (design.paper === 'dots' ? '#ffe5ed' : '#fffaf1');
      context.fillRect(width / 2 - 213, height - 107, 426, 100);
      context.strokeStyle = design.accent;
      context.lineWidth = 1.5;
      context.strokeRect(width / 2 - 213, height - 107, 426, 100);
    }
    context.textAlign = 'center'; context.textBaseline = 'alphabetic'; context.fillStyle = design.ink; context.globalAlpha = .83;
    context.font = '500 15px "DM Mono", monospace'; context.fillText(design.decoration, width / 2, height - 77);
    context.globalAlpha = 1;
    if (design.motif === 'pixels') context.font = '600 22px "DM Mono", monospace';
    else if (design.paper || design.motif === 'lace') context.font = 'italic 25px Georgia, serif';
    else context.font = '600 19px "DM Sans", sans-serif';
    context.fillText(design.title, width / 2, height - 43);
    context.font = '12px "DM Mono", monospace'; context.globalAlpha = .66;
    const stamp = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase(); context.fillText(state.theme === 'retro' ? `KODAK 400 · ${stamp}` : stamp, width / 2, height - 19); context.globalAlpha = 1;
    context.fillStyle = design.accent;
    if (state.theme === 'christmas') { context.font = '31px Georgia'; context.textAlign = 'left'; context.fillText('❄', 11, 31); context.textAlign = 'right'; context.fillText('✿', width - 10, 31); }
    if (state.theme === 'valentine') { context.font = '25px Georgia'; context.textAlign = 'left'; context.fillText('♥', 10, 30); context.textAlign = 'right'; context.fillText('♥', width - 10, 30); }
    if (state.theme === 'halloween') { context.font = '28px Georgia'; context.textAlign = 'left'; context.fillText('☾', 10, 31); context.textAlign = 'right'; context.fillText('✦', width - 10, 31); }
    if (state.theme === 'classic') { context.strokeStyle = '#ffffffb3'; context.lineWidth = 4; context.strokeRect(8, 8, width - 16, height - 16); }
  }
  function refreshPreview() {
    if (!compositor.width || !compositor.height) return;
    previewCtx.clearRect(0, 0, preview.width, preview.height);
    const scale = Math.min(preview.width / compositor.width, preview.height / compositor.height);
    const width = compositor.width * scale, height = compositor.height * scale;
    previewCtx.fillStyle = '#fff'; previewCtx.fillRect(0, 0, preview.width, preview.height);
    previewCtx.drawImage(compositor, (preview.width - width) / 2, (preview.height - height) / 2, width, height);
  }
  async function renderStripBlob() {
    let version;
    do { await renderPhotos(); version = state.renderVersion; await state.renderTask; } while (version !== state.renderVersion);
    return new Promise((resolve, reject) => compositor.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not render the photo strip')), 'image/png'));
  }
  function downloadBlob(blob) {
    const link = document.createElement('a'), url = URL.createObjectURL(blob);
    link.href = url; link.download = `photobooth-${designs[state.theme].name.replaceAll(' ', '-')}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function downloadStrip() { try { const blob = await renderStripBlob(); downloadBlob(blob); toast('Your keepsake is on its way!'); } catch (error) { toast(error.message); } }
  function openShareModal() { byId('share-modal').classList.remove('hidden'); renderPhotos(); }
  async function shareStrip() {
    try {
      const blob = await renderStripBlob(), file = new File([blob], `photobooth-${state.theme}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: 'Our Snap4Cuts photo strip', text: 'A little photo booth moment ✳' });
      else { downloadBlob(blob); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch {} toast('Downloaded and copied! Move this PNG to your phone, then add it to a new Instagram Story.'); }
    } catch (error) { if (error.name !== 'AbortError') { await downloadStrip(); toast('Saved! You can add your strip from your camera roll to Instagram Stories.'); } }
  }
  async function copyStrip() {
    try { const blob = await renderStripBlob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Photo strip copied to your clipboard.'); }
    catch { toast('Clipboard image copy needs a secure connection. Try downloading your strip instead.'); }
  }

  async function copyInvite() {
    const link = `${location.origin}/room/${state.roomId}`;
    try { await navigator.clipboard.writeText(link); toast('Invite link copied. Send it to your favorite people!'); }
    catch { const area = document.createElement('textarea'); area.value = link; document.body.append(area); area.select(); document.execCommand('copy'); area.remove(); toast('Invite link copied.'); }
  }
  function showExpired() {
    if (state.expired) return; state.expired = true;
    clearInterval(state.poller); clearInterval(state.ticker); clearInterval(state.heartbeat); clearTimeout(state.activeCaptureTimeout);
    state.capturePending = false;
    byId('shutter').disabled = false;
    byId('countdown-overlay').classList.add('hidden');
    photoUpload = Promise.resolve();
    settingsUpload = Promise.resolve();
    state.localStream?.getTracks().forEach((track) => track.stop()); state.localStream = null;
    for (const connection of state.connections.values()) connection.pc.close(); state.connections.clear();
    remoteVideo.srcObject = null; localVideo.srcObject = null; state.photos = [];
    if (state.roomId) sendEvent('expired', {});
    state.expiresAt = 0; history.replaceState({}, '', '/'); document.title = 'Snap4Cuts · Session expired';
    byId('landing').classList.add('hidden'); byId('studio').classList.add('hidden'); byId('share-modal').classList.add('hidden'); byId('expired').classList.remove('hidden');
    compositor.width = 1; compositor.height = 1; previewCtx.clearRect(0, 0, preview.width, preview.height);
  }

  byId('create-room').addEventListener('click', createRoom);
  byId('new-room').addEventListener('click', () => { history.replaceState({}, '', '/'); state.expired = false; state.roomId = null; byId('expired').classList.add('hidden'); byId('landing').classList.remove('hidden'); });
  byId('copy-invite').addEventListener('click', copyInvite);
  byId('mirror-toggle').addEventListener('click', (event) => { const button = event.currentTarget, active = button.getAttribute('aria-pressed') === 'true'; button.setAttribute('aria-pressed', String(!active)); button.innerHTML = `↔ <span>Mirror</span> <b>${active ? 'OFF' : 'ON'}</b>`; byId('viewfinder').classList.toggle('mirror', !active); });
  byId('retry-camera').addEventListener('click', startCamera);
  byId('shutter').addEventListener('click', beginCapture);
  document.querySelectorAll('.layout-option').forEach((button) => button.addEventListener('click', () => changeSetting('layout', button.dataset.layout)));
  document.querySelectorAll('.theme-option').forEach((button) => button.addEventListener('click', () => changeSetting('theme', button.dataset.theme)));
  byId('frame-color').addEventListener('change', (event) => changeSetting('frameColor', event.currentTarget.value));
  byId('photo-filter').addEventListener('change', (event) => changeSetting('photoFilter', event.currentTarget.value));
  document.querySelectorAll('.effect-option').forEach((button) => button.addEventListener('click', () => changeSetting('effect', button.dataset.effect)));
  document.querySelectorAll('.character-option').forEach((button) => button.addEventListener('click', () => changeSetting('character', button.dataset.character)));
  document.querySelectorAll('.timer-option').forEach((button) => button.addEventListener('click', () => changeSetting('timer', button.dataset.timer)));
  byId('preview-download').addEventListener('click', downloadStrip); byId('download-strip').addEventListener('click', downloadStrip); byId('share-strip').addEventListener('click', shareStrip); byId('copy-image').addEventListener('click', copyStrip);
  byId('close-modal').addEventListener('click', () => byId('share-modal').classList.add('hidden'));
  byId('share-modal').querySelector('.modal-backdrop').addEventListener('click', () => byId('share-modal').classList.add('hidden'));
  window.addEventListener('pagehide', () => { if (state.roomId && !state.expired) fetch(`${roomPath()}/events`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ peerId: state.peerId, type: 'leave', data: {} }) }); });
  window.addEventListener('popstate', () => { if (!location.pathname.startsWith('/room/')) showExpired(); });

  renderPhotos(); renderSettings(); renderEffect();
  if (hasRoom) enterRoom(preferredRoomId).catch(() => showExpired());
})();

