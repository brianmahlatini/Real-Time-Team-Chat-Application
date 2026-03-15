# Pulsework Chat

Real-time team chat built with Next.js, Tailwind, Socket.IO, MongoDB, and Clerk.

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
10. Presence tracking

## Quick Start (Local)
1. Add Clerk keys to `.env.local` (already scaffolded in this repo).
2. Ensure MongoDB is running locally.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.

## Docker
1. `docker compose up --build`
2. Open `http://localhost:3000`

## Environment Variables
- `NEXT_PUBLIC_APP_ORIGIN`
- `MONGODB_URI`
- `SOCKET_SECRET`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

## Notes
- Socket authentication uses a short-lived HMAC token issued from `/api/socket-token`.
- Files are stored in `public/uploads` for the MVP. Swap with S3 for production.
