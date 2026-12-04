# Snap4Cuts Virtual Photobooth

A small collaborative photo booth built with browser APIs and Node's built-in HTTP server. It does not need a database or npm packages.

## Run it

Use Node.js 18 or newer:

```bash
npm start
```

Visit [http://localhost:4173](http://localhost:4173), create a room, and share its `/room/:id` URL. Camera access works on localhost and on HTTPS deployments. To share with another device on a network, serve the app through HTTPS; webcam permissions are blocked by browsers on ordinary HTTP hostnames.

## What is included

- Five-minute rooms with synchronized expiry display, server-side expiration, and in-memory room/photo cleanup.
- Polling based room state and WebRTC offer/answer/ICE signaling using public STUN servers.
- Mirrored local preview, a remote friend camera, three or five-second synchronized shutters, white flash, and shared captured frames.
- 2 × 2, 2 × 4, and 2 × 6 canvas strip layouts, five original canvas-rendered themes, cropped camera images, a date footer, PNG download, clipboard, and Web Share API support.
- Five original transparent SVG sidekick characters, with an optional no-character choice. Character stickers are room-synced and appear on every photo cell in the exported strip.
- Looping sparkles, hearts, snow, and confetti overlays, plus an instant latest-shot preview and clickable recent-photo rail inside the live booth.
- A native share-sheet path for mobile and an automatic download plus Instagram Story instructions on browsers without file sharing.

## Data and deployment

Room metadata, signaling messages, and captured frames stay in process memory. They disappear when the five-minute room TTL elapses or the server restarts. This starter is intended for short sessions on a small single-instance deployment. For larger production rooms, replace the in-memory event queue with Redis or a managed real-time backend, and relay WebRTC media through a TURN server for networks that block direct peer connections.

