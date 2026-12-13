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
    'scrapbook-party': { background: '#f4e0ce', ink: '#55362e', accent: '#ba414f', label: '#fff4dc', name: 'scrapbook party', title: 'BITS AND PIECES OF US', decoration: '✦  ✂  ♡', paper: 'gingham', trim: 'tape', arrangement: 'collage' },
    'ribbon-diary': { background: '#f6dce7', ink: '#59384b', accent: '#a85276', label: '#fff0f5', name: 'ribbon diary', title: 'TIED TOGETHER', decoration: '♡  ✧  ♡', paper: 'stripes', trim: 'stitch' },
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
  const frameOptions = {
    framePattern: ['theme', 'plain', 'dots', 'grid', 'gingham', 'stripes'],
    frameTrim: ['theme', 'plain', 'mat', 'tape', 'stitch'],
    frameArrangement: ['theme', 'grid', 'collage'],
  };
  const styleFields = [...Object.keys(frameOptions), 'customFrameColor', 'frameCaption'];
  function readFrameOption(key, value) {
    if (key === 'customFrameColor') return /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#eab1bd';
    if (key === 'frameCaption') return typeof value === 'string' ? value.trim().slice(0, 42) : '';
    return frameOptions[key].includes(value) ? value : 'theme';
  }
  function currentPalette() {
    if (state.frameColor !== 'custom') return framePalettes[state.frameColor];
    const background = readFrameOption('customFrameColor', state.customFrameColor);
    const channels = background.slice(1).match(/../g).map((hex) => {
      const value = parseInt(hex, 16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    const dark = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722 < .179;
    return { background, ink: dark ? '#fffaf4' : '#27202b', accent: dark ? '#ffc4d8' : '#7f375a', label: background };
  }
  function activePhotoFilter() {
    const name = state.photoFilter === 'theme' ? designs[state.theme].photoFilter : state.photoFilter;
    return Object.hasOwn(photoFilters, name) ? photoFilters[name] : null;
  }
  const roomIdFromPath = location.pathname.match(/^\/room\/([\w-]+)\/?$/)?.[1];
  const params = new URLSearchParams(location.search);
  const hasRoom = !!roomIdFromPath || params.has('room');
  const preferredRoomId = roomIdFromPath || params.get('room');
  const state = { roomId: null, peerId: crypto.randomUUID(), name: `Friend ${Math.floor(Math.random() * 80 + 20)}`, expiresAt: 0, serverOffset: 0, layout: '2x4', theme: 'classic', effect: 'none', character: 'none', timer: 3, photos: [], participants: [], previewPhotoId: null, sequence: 0, localStream: null, connections: new Map(), remoteStreams: new Map(), pendingCandidates: new Map(), poller: null, ticker: null, heartbeat: null, cameraPending: false, capturePending: false, expired: false, toastTimer: null, activeCaptureTimeout: null, renderVersion: 0, renderTask: Promise.resolve() };
  const localVideo = byId('local-video'), compositor = byId('compositor'), ctx = compositor.getContext('2d');
  const captureCanvas = document.createElement('canvas');
  const captureContext = captureCanvas.getContext('2d');
  const flash = byId('flash');
  byId('strip-stage').append(flash);
  let stripGeometry, retakeSlot, captureSlot;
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
    state.expiresAt = room.expiresAt; state.layout = room.layout || state.layout; state.theme = room.theme || state.theme; state.effect = room.effect || 'none'; state.character = room.character || 'none'; state.timer = room.timer || state.timer; state.participants = room.participants || []; state.sequence = room.sequence || 0;
    state.photos = [];
    (room.photos || []).forEach((photo, index) => { state.photos[photo.slot ?? index] = photo; });
    state.frameColor = room.frameColor === 'custom' || Object.hasOwn(framePalettes, room.frameColor) ? room.frameColor : 'theme';
    state.photoFilter = validPhotoFilter(room.photoFilter) ? room.photoFilter : 'theme';
    for (const key of styleFields) state[key] = readFrameOption(key, room[key]);
    renderPhotos(); renderParticipants(); tickTimer();
  }
  function updateRoomUrl() { if (!state.roomId) return; document.title = `Snap4Cuts · Room ${state.roomId}`; }
  function startRoomLoops() {
    clearInterval(state.poller); clearInterval(state.ticker); clearInterval(state.heartbeat);
    state.poller = setInterval(pollEvents, 700); state.heartbeat = setInterval(publishReadiness, 4500); state.ticker = setInterval(tickTimer, 250);
    pollEvents();
  }

  let pollingRoom;
  async function pollEvents() {
    const roomId = state.roomId;
    if (!roomId || state.expired || pollingRoom === roomId) return;
    pollingRoom = roomId;
    try {
      const result = await api(`${roomPath()}/events?peerId=${encodeURIComponent(state.peerId)}&since=${state.sequence}`);
      if (state.roomId !== roomId || state.expired) return;
      if (result.clockOffset !== undefined) state.serverOffset = result.clockOffset;
      if (Array.isArray(result.participants)) syncParticipants(result.participants);
      for (const event of result.events) {
        if (state.roomId !== roomId || state.expired) break;
        if (event.seq <= state.sequence) continue;
        state.sequence = event.seq;
        if (event.type === 'participants' && Array.isArray(result.participants)) continue;
        if (event.from === state.peerId && !['participants', 'state', 'photo'].includes(event.type)) continue;
        await handleEvent(event);
      }
    } catch (error) {
      if (state.roomId !== roomId || state.expired) return;
      if (error.message === 'expired') showExpired(); else setConnectionError();
    } finally {
      if (pollingRoom === roomId) pollingRoom = undefined;
    }
  }
  async function handleEvent(event) {
    const { type, data, from } = event;
    if (type === 'participants') {
      syncParticipants(data || []);
    } else if (type === 'signal') await receiveSignal(from, data);
    else if (type === 'state') {
      const settingKeys = ['layout', 'theme', 'effect', 'character', 'timer', 'frameColor', 'photoFilter', ...styleFields];
      const previous = settingKeys.map((key) => state[key]);
      for (const key of ['layout', 'effect', 'character', 'timer']) {
        if (data[key] !== undefined) state[key] = data[key];
      }
      if (Object.hasOwn(designs, data.theme)) state.theme = data.theme;
      if (['theme', 'custom'].includes(data.frameColor) || Object.hasOwn(framePalettes, data.frameColor)) state.frameColor = data.frameColor;
      if (validPhotoFilter(data.photoFilter)) state.photoFilter = data.photoFilter;
      for (const key of styleFields) if (data[key] !== undefined) state[key] = readFrameOption(key, data[key]);
      if (data.effect !== undefined) renderEffect();
      if (settingKeys.some((key, index) => state[key] !== previous[index])) renderPhotos();
    } else if (type === 'countdown' && !state.capturePending) {
      const remaining = data.startAt - Date.now() - state.serverOffset;
      const slot = Number.isInteger(data.slot) ? data.slot : activeSlot();
      if (remaining > 0 && slot >= 0 && slot < slotCount()) startCountdown(remaining, slot);
    }
    else if (type === 'photo' && data.image) {
      const slot = Number.isInteger(data.slot) ? data.slot : state.photos.length;
      if (slot < 0 || slot >= 12) return;
      const previous = state.photos[slot];
      if (previous?.revision > (data.revision || event.seq)) return;
      state.photos[slot] = { ...data, revision: data.revision || event.seq };
      if (previous?.id !== data.id) renderPhotos();
    }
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
      state.localStream = stream; localVideo.srcObject = stream; byId('camera-error').classList.add('hidden');
      const [track] = stream.getVideoTracks();
      track.addEventListener('ended', () => {
        if (state.localStream !== stream) return;
        state.localStream = null;
        localVideo.srcObject = null;
        showCameraError('Camera stopped. Reconnect it and try again.');
        publishReadiness();
      });
      for (const connection of state.connections.values()) {
        connection.sender?.replaceTrack(track).catch(setConnectionError);
      }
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
    const offerer = state.peerId.localeCompare(remoteId) < 0;
    const track = state.localStream?.getVideoTracks()[0];
    const sender = offerer ? pc.addTransceiver(track || 'video', { direction: 'sendrecv' }).sender : null;
    const connection = { pc, sender, remoteId, offered: false }; state.connections.set(remoteId, connection);
    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      state.remoteStreams.set(remoteId, stream);
      renderRemoteFeeds();
    };
    pc.onicecandidate = ({ candidate }) => { if (candidate) sendEvent('signal', { candidate }, remoteId); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') { setConnectionError(); pc.restartIce(); }
      if (pc.connectionState === 'disconnected') setConnectionError();
      if (pc.connectionState === 'connected') renderParticipants();
      if (pc.connectionState === 'closed') { state.remoteStreams.delete(remoteId); renderRemoteFeeds(); }
    };
    // Exactly one side originates an offer, avoiding simultaneous-offer collisions.
    if (offerer) makeOffer(connection);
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
        if (data.description.type === 'offer') {
          const video = pc.getTransceivers().find((entry) => entry.receiver.track.kind === 'video');
          if (video) {
            video.direction = 'sendrecv';
            connection.sender = video.sender;
            await connection.sender.replaceTrack(state.localStream?.getVideoTracks()[0] || null);
          }
          const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
          await sendEvent('signal', { description: pc.localDescription }, from);
        }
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
    renderReadiness();
  }
  function localCameraReady() {
    return Boolean(state.localStream?.getVideoTracks().some((track) => track.readyState === 'live') && localVideo.readyState >= 2 && localVideo.videoWidth);
  }
  function renderReadiness() {
    const list = byId('camera-readiness');
    const people = [{ id: state.peerId, name: 'You', ready: localCameraReady() }, ...state.participants.filter((person) => person.id !== state.peerId)];
    list.replaceChildren(...people.map((person) => {
      const item = document.createElement('li');
      item.classList.toggle('ready', person.ready);
      item.textContent = `${person.name}: ${person.ready ? 'Camera ready' : 'Camera off'}`;
      return item;
    }));
  }
  function publishReadiness() {
    renderReadiness();
    sendEvent('presence', { ready: localCameraReady() }).catch(() => {});
  }
  function syncParticipants(people) {
    const next = people.map(({ id, name, ready }) => ({ id, name, ready: ready === true }));
    if (JSON.stringify(next) === JSON.stringify(state.participants)) return;
    state.participants = next; renderParticipants();
    for (const person of next) if (person.id !== state.peerId) connectToPerson(person.id);
    for (const [id, connection] of state.connections) if (!next.some((person) => person.id === id)) {
      state.connections.delete(id);
      state.remoteStreams.delete(id);
      connection.pc.close();
      renderRemoteFeeds();
    }
  }
  function renderRemoteFeeds() {
    const grid = byId('remote-grid'), peers = [...state.remoteStreams.entries()];
    grid.replaceChildren();
    if (!peers.length) { updateRemoteCamera(); return; }
    peers.forEach(([id, stream]) => {
      const person = state.participants.find((candidate) => candidate.id === id), wrapper = document.createElement('div'), video = document.createElement('video'), label = document.createElement('span');
      wrapper.className = 'remote-tile hidden';
      video.autoplay = true; video.playsInline = true; video.muted = true;
      const [track] = stream.getVideoTracks();
      video.addEventListener('playing', updateRemoteCamera);
      track?.addEventListener('mute', updateRemoteCamera);
      track?.addEventListener('ended', updateRemoteCamera);
      track?.addEventListener('unmute', updateRemoteCamera);
      video.srcObject = stream;
      label.textContent = person?.name || 'FRIEND'; wrapper.append(video, label); grid.append(wrapper);
    });
    byId('guest-name').textContent = peers.length > 1 ? `${peers.length} FRIENDS ON CAMERA` : (state.participants.find((person) => person.id === peers[0][0])?.name || 'YOUR FRIEND').toUpperCase();
    updateRemoteCamera();
  }
  function visibleRemoteVideos() {
    return [...document.querySelectorAll('#remote-grid video')].filter((video) =>
      video.readyState >= 2 && video.videoWidth > 0 && video.srcObject?.getVideoTracks().some((track) => !track.muted && track.readyState === 'live'));
  }
  function updateRemoteCamera() {
    const ready = new Set(visibleRemoteVideos());
    const grid = byId('remote-grid'), columns = Math.ceil(Math.sqrt(ready.size)) || 1;
    grid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = `repeat(${Math.ceil(ready.size / columns) || 1}, minmax(0, 1fr))`;
    for (const tile of grid.children) tile.classList.toggle('hidden', !ready.has(tile.querySelector('video')));
    byId('guest-cam').classList.toggle('has-camera', ready.size > 0);
    byId('viewfinder').classList.toggle('has-peers', ready.size > 0);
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
    changeSettings({ [key]: key === 'timer' ? Number(value) : value });
  }
  function changeSettings(patch) {
    const roomId = state.roomId;
    if (!roomId || state.expired) return;
    Object.assign(state, patch);
    if (patch.effect !== undefined) renderEffect();
    renderPhotos();
    settingsUpload = settingsUpload.then(() => {
      if (state.roomId === roomId && !state.expired) return sendEvent('state', patch);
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
    colorSelect.style.setProperty('--current-frame-color', currentPalette()?.background || designs[state.theme].background);
    byId('photo-filter').value = state.photoFilter || 'theme';
    byId('custom-frame-color').value = readFrameOption('customFrameColor', state.customFrameColor);
    byId('frame-pattern').value = state.framePattern || 'theme';
    byId('frame-trim').value = state.frameTrim || 'theme';
    byId('frame-arrangement').value = state.frameArrangement || 'theme';
    const caption = byId('frame-caption');
    if (document.activeElement !== caption) caption.value = state.frameCaption || '';
    document.querySelectorAll('.effect-option').forEach((button) => { const active = button.dataset.effect === state.effect; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    document.querySelectorAll('.character-option').forEach((button) => { const active = button.dataset.character === state.character; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    document.querySelectorAll('.timer-option').forEach((button) => button.classList.toggle('is-active', Number(button.dataset.timer) === state.timer));
    const total = slotCount();
    byId('photo-total').textContent = ` / ${total} SNAPS`;
    byId('photo-count').textContent = state.photos.slice(0, total).filter(Boolean).length;
    byId('preview-download').disabled = !state.photos.slice(0, total).some(Boolean);
    byId('next-preview').textContent = designs[state.theme].decoration.slice(0, 1);
  }
  function slotCount() { return Number(state.layout.split('x')[1]) * 2; }
  function activeSlot() {
    if (captureSlot !== undefined) return captureSlot;
    if (retakeSlot < slotCount() && state.photos[retakeSlot]) return retakeSlot;
    for (let slot = 0; slot < slotCount(); slot++) if (!state.photos[slot]) return slot;
    return -1;
  }
  function positionInStrip(element, slot) {
    const { width, height } = stripGeometry;
    const { x, y, size } = slotBox(stripGeometry, slot);
    element.style.left = `${100 * x / width}%`;
    element.style.top = `${100 * y / height}%`;
    element.style.width = `${100 * size / width}%`;
    element.style.height = `${100 * size / height}%`;
  }
  function updateStripControls() {
    if (!stripGeometry || state.expired) return;
    const slot = activeSlot(), viewfinder = byId('viewfinder');
    const visible = slot >= 0 && slot < stripGeometry.rows * 2;
    byId('next-preview').previousElementSibling.textContent = visible ? 'NEXT UP' : 'STRIP READY';
    viewfinder.classList.toggle('hidden', !visible);
    byId('strip-capture').classList.toggle('hidden', !visible);
    byId('cancel-retake').classList.toggle('hidden', retakeSlot === undefined || !visible);
    byId('cancel-retake').disabled = state.capturePending;
    if (visible) {
      positionInStrip(viewfinder, slot);
      viewfinder.style.setProperty('--live-photo-filter', activePhotoFilter()?.css || 'none');
      viewfinder.querySelector('.viewfinder-tag').textContent = `${state.photos[slot] ? 'RETAKE' : 'LIVE'} · ${slot + 1}`;
    }
    const controls = byId('strip-slots');
    const focusedSlot = controls.contains(document.activeElement) ? document.activeElement.dataset.slot : undefined;
    controls.replaceChildren();
    for (let index = 0; index < stripGeometry.rows * 2; index++) {
      if (!state.photos[index] || index === slot) continue;
      const cell = document.createElement('div'), button = document.createElement('button');
      cell.className = 'strip-slot'; positionInStrip(cell, index);
      button.className = 'retake-slot'; button.type = 'button'; button.textContent = 'Retake';
      button.dataset.slot = index; button.setAttribute('aria-label', `Retake photo ${index + 1}`);
      button.disabled = state.capturePending;
      button.addEventListener('click', () => {
        retakeSlot = index;
        updateStripControls();
        byId('shutter').focus({ preventScroll: true });
      });
      cell.append(button); controls.append(cell);
      if (focusedSlot === String(index) && !button.disabled) button.focus({ preventScroll: true });
    }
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
    if (!localCameraReady()) { toast('Turn on your camera to take a photo.'); return; }
    const slot = activeSlot();
    if (slot < 0) return;
    const durationMs = state.timer * 1000;
    const startAt = Date.now() + state.serverOffset + durationMs;
    const roomId = state.roomId;
    const countdownSync = sendEvent('countdown', { durationMs, startAt, slot }).catch((error) => {
      if (state.roomId === roomId && !state.expired) toast(`The countdown couldn't sync: ${error.message}`);
    });
    startCountdown(durationMs, slot, () => captureAndShare(roomId, slot, countdownSync));
  }
  function startCountdown(durationMs, slot, onCapture) {
    if (state.expired) return;
    const deadline = performance.now() + durationMs;
    state.capturePending = true; byId('shutter').disabled = true;
    captureSlot = slot;
    updateStripControls();
    const overlay = byId('countdown-overlay'), number = byId('countdown-number'); overlay.classList.remove('hidden');
    const countdown = () => {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        overlay.classList.add('hidden');
        positionInStrip(flash, slot);
        flash.classList.remove('pop'); void flash.offsetWidth; flash.classList.add('pop');
        state.capturePending = false; byId('shutter').disabled = false;
        captureSlot = undefined;
        onCapture?.();
        if (!onCapture) updateStripControls();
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
    const size = 720, peers = visibleRemoteVideos();
    captureCanvas.width = captureCanvas.height = size;
    const localWidth = peers.length ? size / 2 : size;
    drawCover(captureContext, localVideo, 0, 0, localWidth, size, byId('mirror-toggle').getAttribute('aria-pressed') === 'true');
    if (peers.length) {
      const columns = Math.ceil(Math.sqrt(peers.length)), rows = Math.ceil(peers.length / columns);
      const tileW = (size - localWidth) / columns, tileH = size / rows;
      captureContext.fillStyle = '#30302d';
      captureContext.fillRect(localWidth, 0, size - localWidth, size);
      peers.forEach((video, index) => {
        const x = localWidth + index % columns * tileW, y = Math.floor(index / columns) * tileH;
        drawCover(captureContext, video, x, y, tileW, tileH);
      });
    }
    drawEffect(captureContext, 0, 0, size, size, state.effect);
    return captureCanvas.toDataURL('image/jpeg', .72);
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
  function captureAndShare(roomId, slot, countdownSync) {
    try {
      if (!localCameraReady()) throw new Error('Camera stopped during the countdown.');
      const photo = { id: crypto.randomUUID(), image: captureScene(), at: Date.now(), slot };
      state.photos[slot] = photo;
      retakeSlot = undefined;
      renderPhotos();
      photoUpload = photoUpload.then(async () => {
        await countdownSync;
        if (state.roomId === roomId && !state.expired) await sendEvent('photo', photo);
      }).catch((error) => {
        if (state.roomId === roomId && !state.expired) toast(`This photo couldn't sync: ${error.message}`);
      });
    } catch (error) {
      updateStripControls();
      toast(`This photo didn’t quite come through: ${error.message}`);
    }
  }

  const photoImages = new WeakMap();
  function loadPhotoImage(photo) {
    if (!photoImages.has(photo)) {
      photoImages.set(photo, new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = photo.image;
      }));
    }
    return photoImages.get(photo);
  }

  function slotBox({ pad, gap, slotH, offset }, index) {
    const column = index % 2;
    return {
      x: pad + column * (slotH + gap),
      y: pad + Math.floor(index / 2) * (slotH + gap) + column * offset,
      size: slotH,
    };
  }

  function fitLiveStrip() {
    if (!stripGeometry) return;
    const stage = byId('strip-stage');
    const mount = stage.parentElement;
    if (!mount.getClientRects().length) return;
    const top = mount.getBoundingClientRect().top + window.scrollY;
    const viewport = window.visualViewport?.height || window.innerHeight;
    const controls = byId('strip-capture').closest('.strip-actions');
    const remainingHeight = viewport - top - controls.offsetHeight - 10;
    const height = Math.max(140, Math.min(760, remainingHeight));
    const ratio = stripGeometry.width / stripGeometry.height;
    stage.style.setProperty('--strip-cap', `${height * ratio}px`);
  }

  function renderPhotos() {
    renderSettings();
    const version = ++state.renderVersion, theme = state.theme, layout = state.layout, character = state.character;
    const rows = Number(layout.split('x')[1]), width = 1000, gap = 20;
    const pad = theme === 'retro' || designs[theme].motif ? 64 : 44;
    const base = designs[theme], palette = currentPalette();
    const design = { ...base, ...palette };
    if (state.framePattern && state.framePattern !== 'theme') design.paper = state.framePattern === 'plain' ? undefined : state.framePattern;
    if (state.frameTrim && state.frameTrim !== 'theme') design.trim = state.frameTrim;
    const arrangement = state.frameArrangement && state.frameArrangement !== 'theme' ? state.frameArrangement : base.arrangement;
    const offset = arrangement === 'collage' ? 62 : 0;
    const slotH = Math.round((width - pad * 2 - gap) / 2), footer = 115;
    const height = pad * 2 + rows * slotH + (rows - 1) * gap + footer + 18 + offset;
    const geometry = { width, height, slotH, gap, pad, rows, offset };
    const temporary = document.createElement('canvas'); temporary.width = width; temporary.height = height;
    const filter = activePhotoFilter();
    const out = temporary.getContext('2d', { willReadFrequently: Boolean(filter) });
    const photos = state.photos.slice(0, rows * 2);
    out.fillStyle = design.background; out.fillRect(0, 0, width, height);
    if (design.paper) drawPaperPattern(out, width, height, design);
    if (theme === 'retro') {
      out.fillStyle = design.accent;
      for (let y = 33; y < height - 30; y += 38) { out.fillRect(16, y, 23, 23); out.fillRect(width - 39, y, 23, 23); }
      out.fillStyle = palette?.label || '#e6d9a8'; for (let y = 37; y < height - 30; y += 38) { out.fillRect(20, y + 4, 15, 15); out.fillRect(width - 35, y + 4, 15, 15); }
    }
    for (let i = 0; i < rows * 2; i++) {
      const { x, y } = slotBox(geometry, i);
      out.fillStyle = '#211f1c19'; out.fillRect(x - 3, y + 3, slotH, slotH);
      if (design.trim && design.trim !== 'plain') {
        out.fillStyle = design.label || '#fff9ec';
        out.fillRect(x - 7, y - 7, slotH + 14, slotH + 14);
      }
      if (!photos[i]) {
        out.fillStyle = theme === 'classic' && !palette ? '#eee8dd' : `${design.ink}16`; out.fillRect(x, y, slotH, slotH);
        out.strokeStyle = theme === 'classic' && !palette ? '#ddd3c5' : `${design.ink}38`; out.setLineDash([9, 8]); out.lineWidth = 2; out.strokeRect(x + 8, y + 8, slotH - 16, slotH - 16); out.setLineDash([]);
        out.fillStyle = design.accent; out.font = '34px Georgia'; out.textAlign = 'center'; out.textBaseline = 'middle'; out.fillText(['✳', '✿', '♡', '✦', '☼', '✺'][i % 6], x + slotH / 2, y + slotH / 2);
        out.fillStyle = design.ink; out.globalAlpha = .65; out.font = '500 13px "DM Mono", monospace'; out.fillText(`SNAP ${String(i + 1).padStart(2, '0')}`, x + slotH / 2, y + slotH / 2 + 39); out.globalAlpha = 1;
      }
    }
    state.renderTask = (async () => {
      const images = await Promise.all(photos.map((photo) => photo && loadPhotoImage(photo)));
      if (version !== state.renderVersion) return;
      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        if (!image?.naturalWidth) continue;
        const { x, y } = slotBox(geometry, i);
        drawCover(out, image, x, y, slotH, slotH);
        if (filter) applyPhotoFilter(out, x, y, slotH, filter);
      }
      const mascot = characters[character];
      if (mascot) {
        if (!mascot.complete) await new Promise((resolve) => { mascot.addEventListener('load', resolve, { once: true }); mascot.addEventListener('error', resolve, { once: true }); });
        if (mascot.naturalWidth) for (let i = 0; i < photos.length; i++) {
          if (!photos[i]) continue;
          const { x, y } = slotBox(geometry, i), stickerSize = Math.round(slotH * .22);
          drawCharacter(out, mascot, x + slotH - stickerSize - 9, y + slotH - stickerSize - 9, stickerSize);
        }
      }
      if (version !== state.renderVersion) return;
      for (let index = 0; index < rows * 2; index++) {
        drawPhotoTrim(out, slotBox(geometry, index), design, index);
      }
      drawFrame(temporary, design, pad, state.frameCaption);
      stripGeometry = geometry;
      const stage = byId('strip-stage'), ratio = width / height;
      stage.style.setProperty('--strip-fallback', `${62 * ratio}vh`);
      stage.style.setProperty('--strip-fit', `${62 * ratio}dvh`);
      stage.style.setProperty('--strip-cap', `${760 * ratio}px`);
      compositor.width = width; compositor.height = height; ctx.drawImage(temporary, 0, 0);
      updateStripControls();
      fitLiveStrip();
    })();
    return state.renderTask;
  }

  function drawPhotoTrim(context, { x, y, size }, design, index) {
    if (design.trim !== 'stitch' && design.trim !== 'tape') return;
    context.save();
    if (design.trim === 'stitch') {
      context.strokeStyle = design.accent;
      context.lineWidth = 3;
      context.setLineDash([7, 5]);
      context.strokeRect(x - 5, y - 5, size + 10, size + 10);
    } else {
      context.translate(x + size * (index % 2 ? .75 : .25), y - 1);
      context.rotate(index % 2 ? Math.PI / 18 : -Math.PI / 18);
      context.globalAlpha = .88;
      context.fillStyle = design.accent;
      context.fillRect(-42, -11, 84, 22);
      context.globalAlpha = .55;
      context.fillStyle = design.label || '#fff1d8';
      for (let left = -38; left < 42; left += 13) context.fillRect(left, -10, 3, 20);
    }
    context.restore();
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
    if (design.paper === 'stripes' || design.paper === 'gingham') {
      const band = design.paper === 'gingham' ? 26 : 32;
      context.globalAlpha = .19;
      context.fillStyle = design.accent;
      for (let x = 0; x < width; x += band * 2) context.fillRect(x, 0, band, height);
      if (design.paper === 'gingham') for (let y = 0; y < height; y += band * 2) context.fillRect(0, y, width, band);
    } else if (design.paper === 'dots') {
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

  function drawFrame(canvas, design, pad, caption = '') {
    const context = canvas.getContext('2d'), width = canvas.width, height = canvas.height;
    if (design.motif) drawFrameMotif(context, width, height, pad, design);
    if (design.paper) {
      context.fillStyle = design.label || (design.paper === 'dots' ? '#ffe5ed' : '#fffaf1');
      context.fillRect(width / 2 - 265, height - 107, 530, 100);
      context.strokeStyle = design.accent;
      context.lineWidth = 1.5;
      context.strokeRect(width / 2 - 265, height - 107, 530, 100);
    }
    context.textAlign = 'center'; context.textBaseline = 'alphabetic'; context.fillStyle = design.ink; context.globalAlpha = .83;
    context.font = '500 15px "DM Mono", monospace'; context.fillText(design.decoration, width / 2, height - 77);
    context.globalAlpha = 1;
    if (design.motif === 'pixels') context.font = '600 22px "DM Mono", monospace';
    else if (design.paper || design.motif === 'lace') context.font = 'italic 25px Georgia, serif';
    else context.font = '600 19px "DM Sans", sans-serif';
    context.fillText(caption || design.title, width / 2, height - 43, 485);
    context.font = '12px "DM Mono", monospace'; context.globalAlpha = .66;
    const stamp = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase(); context.fillText(state.theme === 'retro' ? `KODAK 400 · ${stamp}` : stamp, width / 2, height - 19); context.globalAlpha = 1;
    context.fillStyle = design.accent;
    if (state.theme === 'christmas') { context.font = '31px Georgia'; context.textAlign = 'left'; context.fillText('❄', 11, 31); context.textAlign = 'right'; context.fillText('✿', width - 10, 31); }
    if (state.theme === 'valentine') { context.font = '25px Georgia'; context.textAlign = 'left'; context.fillText('♥', 10, 30); context.textAlign = 'right'; context.fillText('♥', width - 10, 30); }
    if (state.theme === 'halloween') { context.font = '28px Georgia'; context.textAlign = 'left'; context.fillText('☾', 10, 31); context.textAlign = 'right'; context.fillText('✦', width - 10, 31); }
    if (state.theme === 'classic') { context.strokeStyle = '#ffffffb3'; context.lineWidth = 4; context.strokeRect(8, 8, width - 16, height - 16); }
  }
  function renderThemeThumbnails() {
    for (const button of document.querySelectorAll('.theme-option')) {
      const design = designs[button.dataset.theme];
      const sample = document.createElement('canvas');
      sample.className = 'mini-strip'; sample.width = 96; sample.height = 144;
      sample.setAttribute('aria-hidden', 'true');
      const pen = sample.getContext('2d');
      pen.scale(.1, .1);
      pen.fillStyle = design.background;
      pen.fillRect(0, 0, 960, 1440);
      if (design.paper) drawPaperPattern(pen, 960, 1440, design);
      if (design.motif) drawFrameMotif(pen, 960, 1440, 110, design);
      for (let index = 0; index < 6; index++) {
        const x = 115 + index % 2 * 380, y = 80 + Math.floor(index / 2) * 390 + (design.arrangement === 'collage' ? index % 2 * 62 : 0);
        pen.fillStyle = index % 2 ? '#c7ab9c' : '#c4c5a9';
        pen.fillRect(x, y, 350, 350);
        pen.fillStyle = '#fff5e1';
        pen.beginPath(); pen.arc(x + 175, y + 125, 56, 0, Math.PI * 2); pen.fill();
        pen.beginPath(); pen.ellipse(x + 175, y + 270, 105, 76, 0, 0, Math.PI * 2); pen.fill();
        drawPhotoTrim(pen, { x, y, size: 350 }, design, index);
      }
      pen.fillStyle = design.accent;
      pen.fillRect(290, 1270, 380, 22);
      button.querySelector('.theme-swatch').replaceWith(sample);
    }
  }
  async function renderStripBlob(story = false) {
    let version;
    do { await renderPhotos(); version = state.renderVersion; await state.renderTask; } while (version !== state.renderVersion);
    if (state.expired) throw new Error('This session has expired.');
    const canvas = story ? composeStory() : compositor;
    return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not render the photo strip')), 'image/png'));
  }
  function composeStory() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1920;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#eee8df';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(936 / compositor.width, 1490 / compositor.height);
    const width = compositor.width * scale, height = compositor.height * scale;
    const left = (canvas.width - width) / 2, top = (canvas.height - height) / 2;
    pen.shadowColor = '#40342b38'; pen.shadowBlur = 34; pen.shadowOffsetY = 14;
    pen.drawImage(compositor, left, top, width, height);
    return canvas;
  }
  function downloadBlob(blob, story = false) {
    const link = document.createElement('a'), url = URL.createObjectURL(blob);
    link.href = url; link.download = `photobooth-${designs[state.theme].name.replaceAll(' ', '-')}${story ? '-story' : ''}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function downloadStrip(story = false) { try { const blob = await renderStripBlob(story); downloadBlob(blob, story); toast('Your keepsake is on its way!'); } catch (error) { toast(error.message); } }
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
    state.remoteStreams.clear(); renderRemoteFeeds(); localVideo.srcObject = null; state.photos = [];
    retakeSlot = captureSlot = undefined;
    state.renderVersion++;
    if (state.roomId) sendEvent('expired', {});
    state.expiresAt = 0; history.replaceState({}, '', '/'); document.title = 'Snap4Cuts · Session expired';
    byId('landing').classList.add('hidden'); byId('studio').classList.add('hidden'); byId('share-modal').classList.add('hidden'); byId('expired').classList.remove('hidden');
    compositor.width = 1; compositor.height = 1;
    byId('viewfinder').classList.add('hidden');
    byId('strip-slots').replaceChildren();
  }

  byId('create-room').addEventListener('click', createRoom);
  byId('new-room').addEventListener('click', () => { history.replaceState({}, '', '/'); state.expired = false; state.roomId = null; byId('expired').classList.add('hidden'); byId('landing').classList.remove('hidden'); });
  byId('copy-invite').addEventListener('click', copyInvite);
  byId('mirror-toggle').addEventListener('click', (event) => { const button = event.currentTarget, active = button.getAttribute('aria-pressed') === 'true'; button.setAttribute('aria-pressed', String(!active)); button.innerHTML = `↔ <span>Mirror</span> <b>${active ? 'OFF' : 'ON'}</b>`; byId('viewfinder').classList.toggle('mirror', !active); });
  byId('retry-camera').addEventListener('click', startCamera);
  localVideo.addEventListener('playing', publishReadiness);
  byId('cancel-retake').addEventListener('click', () => { retakeSlot = undefined; updateStripControls(); });
  byId('shutter').addEventListener('click', beginCapture);
  document.querySelectorAll('.layout-option').forEach((button) => button.addEventListener('click', () => changeSetting('layout', button.dataset.layout)));
  document.querySelectorAll('.theme-option').forEach((button) => button.addEventListener('click', () => changeSetting('theme', button.dataset.theme)));
  byId('frame-color').addEventListener('change', (event) => changeSetting('frameColor', event.currentTarget.value));
  byId('photo-filter').addEventListener('change', (event) => changeSetting('photoFilter', event.currentTarget.value));
  byId('custom-frame-color').addEventListener('change', (event) => {
    changeSettings({ frameColor: 'custom', customFrameColor: readFrameOption('customFrameColor', event.currentTarget.value) });
  });
  for (const [id, key] of Object.entries({ 'frame-pattern': 'framePattern', 'frame-trim': 'frameTrim', 'frame-arrangement': 'frameArrangement' })) {
    byId(id).addEventListener('change', (event) => changeSetting(key, event.currentTarget.value));
  }
  byId('frame-caption-form').addEventListener('submit', (event) => {
    event.preventDefault();
    changeSetting('frameCaption', readFrameOption('frameCaption', byId('frame-caption').value));
  });
  document.querySelectorAll('.effect-option').forEach((button) => button.addEventListener('click', () => changeSetting('effect', button.dataset.effect)));
  document.querySelectorAll('.character-option').forEach((button) => button.addEventListener('click', () => changeSetting('character', button.dataset.character)));
  document.querySelectorAll('.timer-option').forEach((button) => button.addEventListener('click', () => changeSetting('timer', button.dataset.timer)));
  byId('preview-download').addEventListener('click', openShareModal);
  byId('download-strip').addEventListener('click', () => downloadStrip());
  byId('download-story').addEventListener('click', () => downloadStrip(true));
  byId('share-strip').addEventListener('click', shareStrip); byId('copy-image').addEventListener('click', copyStrip);
  byId('close-modal').addEventListener('click', () => byId('share-modal').classList.add('hidden'));
  byId('share-modal').querySelector('.modal-backdrop').addEventListener('click', () => byId('share-modal').classList.add('hidden'));
  window.addEventListener('pagehide', () => { if (state.roomId && !state.expired) fetch(`${roomPath()}/events`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ peerId: state.peerId, type: 'leave', data: {} }) }); });
  window.addEventListener('popstate', () => { if (!location.pathname.startsWith('/room/')) showExpired(); });

  const stripFitObserver = new ResizeObserver(fitLiveStrip);
  for (const element of document.querySelectorAll('.topbar, .studio-heading, .booth-topline, .strip-actions, #camera-readiness')) {
    stripFitObserver.observe(element);
  }
  window.addEventListener('resize', fitLiveStrip);
  window.visualViewport?.addEventListener('resize', fitLiveStrip);
  renderThemeThumbnails(); renderPhotos(); renderEffect();
  if (hasRoom) enterRoom(preferredRoomId).catch(() => showExpired());
})();

