# Pulsework Chat

Real-time team chat platform built with Next.js, Tailwind CSS, Socket.IO, MongoDB, and Clerk.
It supports workspaces, channels, threads, reactions, presence, and file uploads with a
production-ready Docker setup.

## What This Project Does
1. Authenticates users with Clerk (or guest fallback in dev).
2. Creates a workspace and a default `#general` channel on first run.
3. Enables real-time messaging via Socket.IO.
4. Stores messages, threads, reactions, and notifications in MongoDB.
5. Supports file uploads and message search.

## Features
1. Workspaces + channels
2. Threaded replies
3. Emoji reactions
4. Typing indicators
5. Message search
6. Infinite scroll
7. Notifications
8. File uploads
9. Message editing + deletion
10. User presence

## Tech Stack
1. Next.js (App Router)
2. Tailwind CSS
3. Socket.IO
4. MongoDB + Mongoose
5. Clerk Auth
6. Docker

## Project Structure
```
.
├─ Dockerfile
├─ docker-compose.yml
├─ .env.local
├─ server.js
├─ src
│  ├─ app
│  │  ├─ api
│  │  │  ├─ bootstrap
│  │  │  ├─ health
│  │  │  ├─ messages
│  │  │  ├─ notifications
│  │  │  ├─ search
│  │  │  ├─ socket-token
│  │  │  ├─ threads
│  │  │  ├─ uploads
│  │  │  └─ workspaces
│  │  ├─ sign-in
│  │  ├─ sign-up
│  │  ├─ layout.tsx
│  │  └─ page.tsx
│  ├─ components
│  │  └─ Dashboard.tsx
│  ├─ lib
│  │  ├─ api.ts
│  │  ├─ auth.ts
│  │  ├─ db.ts
│  │  ├─ socketAuth.ts
│  │  ├─ socketClient.ts
│  │  └─ utils.ts
│  ├─ models
│  │  ├─ Channel.ts
│  │  ├─ Membership.ts
│  │  ├─ Message.ts
│  │  ├─ Notification.ts
│  │  ├─ Thread.ts
│  │  └─ Workspace.ts
│  └─ proxy.ts
└─ public
   └─ uploads
```

## Local Development
1. Ensure MongoDB is running locally on `mongodb://localhost:27017/pulsework`.
2. Add Clerk keys to `.env.local`.
3. Run:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Docker (Recommended)
Run the full stack (MongoDB + Next.js):
```bash
docker compose up --build
```
Open `http://localhost:3000`.

## Environment Variables
```
NEXT_PUBLIC_APP_ORIGIN=http://localhost:3000
MONGODB_URI=mongodb://localhost:27017/pulsework
SOCKET_SECRET=dev_secret_change_me

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

## Scripts
1. `npm run dev` - Start dev server (custom Socket.IO server).
2. `npm run build` - Production build.
3. `npm run start` - Run production server.
4. `npm run lint` - Lint codebase.

## Notes
1. Socket auth uses short-lived HMAC tokens from `/api/socket-token`.
2. Files are stored in `public/uploads` for now; swap to S3 for production.
3. In dev, a guest fallback can be used if Clerk auth is unavailable.

## Troubleshooting
1. **Endless sign-in loop**:
   - Always open `http://localhost:3000` (not `0.0.0.0`).
   - Verify Clerk keys in `.env.local`.
2. **MongoDB connection error**:
   - Ensure MongoDB is running or use Docker.
3. **Real-time not updating**:
   - Refresh page or check Socket.IO connection.

## Roadmap
1. Workspace invites
2. Channel management UI
3. Production file storage (S3)
4. Admin moderation tools
