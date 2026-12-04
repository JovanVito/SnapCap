# SnapCap Virtual Photobooth

A collaborative photo booth built with browser APIs, WebRTC, Vercel Functions, and Firebase Cloud Firestore. The Vercel API uses a private Firebase service account; no admin credentials are sent to browsers.

## Run locally

Use Node.js 22 or newer:

```bash
npm install
npm start
```

Visit [http://localhost:4173](http://localhost:4173). Camera access works on localhost and HTTPS deployments. The local `server.js` uses in-memory room state; the Firebase backend is used by Vercel API functions.

## Firebase setup

1. Create a Firebase project and enable **Cloud Firestore** in Native mode.
2. In **Project settings → Service accounts**, generate a private key for a service account that can access Firestore. Keep the downloaded JSON private.
3. Install the Firebase CLI and sign in. Deploy the private rules, composite index, and TTL policies from this repo:

   ```bash
   firebase deploy --project YOUR_FIREBASE_PROJECT_ID --only firestore
   ```

4. The Firestore rules deny browser access. All room reads and writes go through the Vercel API using the server-side service account.

## Vercel setup

1. Set the Vercel project Root Directory to this repository root and Node.js runtime to **22.x**.
2. Add these Production environment variables:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete service-account JSON as one JSON value. Do not put it in browser variables or Git.
   - `CRON_SECRET`: a long random secret. Vercel uses it to authorize the expired-room cleanup endpoint.
3. Redeploy the latest commit. `/room/:roomId` invite links are handled by the included rewrite.

Room access ends exactly five minutes after creation. The API rejects expired links and purges expired room trees on access or room creation. The scheduled cleanup is daily so it works on Vercel Hobby; on plans that allow more frequent cron runs, change the schedule to `*/10 * * * *` for quicker cleanup. Firestore TTL is not enabled by default because Firebase requires billing for TTL deletes and processes them asynchronously.

## Features

- Five-minute rooms with synchronized expiry, WebRTC signaling, photos, and settings.
- Timed shared shutter with flash, mirrored local camera, and multi-friend preview.
- 2 × 2, 2 × 4, and 2 × 6 photo strips, five themes, optional character stickers, looping effects, PNG export, download, clipboard, and Web Share support.
- Invite link sharing and ephemeral participant presence.

WebRTC media streams travel peer-to-peer. Add a TURN service for networks that block direct peer connections.

