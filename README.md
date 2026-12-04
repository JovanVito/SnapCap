# Snap4Cuts Virtual Photobooth

A small collaborative photo booth built with browser APIs, Vercel Functions, and Supabase. The local development server has no npm dependencies.

## Run locally

Use Node.js 18 or newer:

```bash
npm start
```

Visit [http://localhost:4173](http://localhost:4173), create a room, and share its `/room/:id` URL. Camera access works on localhost and on HTTPS deployments. Ordinary HTTP hostnames do not receive webcam permissions from browsers.

The local `server.js` keeps short-lived room state in memory. Vercel uses the API routes under `api/` and Supabase for shared room state; it does not run `server.js` as a persistent process.

## Deploy to Vercel

1. Set the Vercel Root Directory to the repository root so Vercel can find both `public/` and `api/`.
2. In Supabase, open **Project Settings → API → Exposed schemas** and add `snapcap`. Then apply [`supabase/schema.sql`](supabase/schema.sql) once. It creates a separate `snapcap` schema, server-only RPC functions, and a cleanup job that purges expired rooms every 10 seconds.
3. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the Vercel project's Production environment variables. For this setup use `https://vvmbjtbvbxauuvgxffyo.supabase.co` as the URL and the server-side service-role key from the `decentradonate-staging` Supabase project. Keep the service-role key out of browser code and Git.
4. Redeploy the Vercel project. The included rewrite sends `/room/:id` invite links back to the booth page.

If room creation reports that storage is not configured, check both Vercel variables and confirm the SQL schema was applied to the same Supabase project.

## Features

- Five-minute rooms with synchronized expiry and database cleanup.
- WebRTC offer, answer, and ICE signaling through short-lived room events.
- Mirrored local preview, multi-friend camera view, synchronized three- or five-second shutter, flash, and shared captures.
- 2 × 2, 2 × 4, and 2 × 6 strip layouts; five themed frames; crop-to-cover image rendering; date stamp; PNG export; clipboard; and Web Share API support.
- Five original transparent SVG sidekicks with an optional no-character choice. Character stickers sync to the room and appear on every photo cell in the exported strip.
- Looping sparkles, hearts, snow, and confetti effects, plus an instant latest-shot preview and clickable recent-shot rail inside the booth.

WebRTC media travels peer-to-peer; add a TURN service for networks that block direct peer connections.

