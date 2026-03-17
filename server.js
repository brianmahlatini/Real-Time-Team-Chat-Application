/* eslint-disable @typescript-eslint/no-require-imports */
require("dotenv").config({ path: ".env.local" });
const http = require("http");
const next = require("next");
const { Server } = require("socket.io");
const crypto = require("crypto");

process.chdir(__dirname);

const dev = process.env.NODE_ENV !== "production";
const hostname =
  process.env.HOSTNAME || (dev ? "localhost" : "0.0.0.0");
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port, dir: __dirname });
const handle = app.getRequestHandler();

const workspacePresence = new Map();

function addPresence(workspaceId, userId) {
  if (!workspaceId || !userId) return;
  const set = workspacePresence.get(workspaceId) || new Set();
  set.add(userId);
  workspacePresence.set(workspaceId, set);
}

function removePresence(workspaceId, userId) {
  if (!workspaceId || !userId) return;
  const set = workspacePresence.get(workspaceId);
  if (!set) return;
  set.delete(userId);
  if (set.size === 0) workspacePresence.delete(workspaceId);
}

function listPresence(workspaceId) {
  const set = workspacePresence.get(workspaceId);
  return set ? Array.from(set) : [];
}

function verifySocketToken(token) {
  if (!token) throw new Error("Missing token");
  const secret = process.env.SOCKET_SECRET;
  if (!secret) throw new Error("Missing SOCKET_SECRET");
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) throw new Error("Invalid token");
  const expected = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error("Invalid signature");
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  if (payload.exp < Date.now()) throw new Error("Token expired");
  return payload;
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => handle(req, res));
  const io = new Server(server, {
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_ORIGIN || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use((socket, nextMiddleware) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = verifySocketToken(token);
      socket.data.userId = payload.userId;
      nextMiddleware();
    } catch {
      nextMiddleware(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("room:join", ({ workspaceId, channelId }) => {
      if (workspaceId) socket.join(`workspace:${workspaceId}`);
      if (channelId) socket.join(`channel:${channelId}`);
      addPresence(workspaceId, socket.data.userId);
      if (workspaceId) {
        io.to(`workspace:${workspaceId}`).emit("presence:update", {
          workspaceId,
          users: listPresence(workspaceId),
        });
      }
    });

    socket.on("room:leave", ({ workspaceId, channelId }) => {
      if (workspaceId) socket.leave(`workspace:${workspaceId}`);
      if (channelId) socket.leave(`channel:${channelId}`);
    });

    socket.on("typing:start", ({ channelId }) => {
      if (!channelId) return;
      socket.to(`channel:${channelId}`).emit("typing:update", {
        channelId,
        userId: socket.data.userId,
        typing: true,
      });
    });

    socket.on("typing:stop", ({ channelId }) => {
      if (!channelId) return;
      socket.to(`channel:${channelId}`).emit("typing:update", {
        channelId,
        userId: socket.data.userId,
        typing: false,
      });
    });

    socket.on("message:broadcast", ({ channelId, message }) => {
      if (!channelId || !message) return;
      io.to(`channel:${channelId}`).emit("message:new", message);
    });

    socket.on("message:update", ({ channelId, message }) => {
      if (!channelId || !message) return;
      io.to(`channel:${channelId}`).emit("message:updated", message);
    });

    socket.on("message:delete", ({ channelId, messageId }) => {
      if (!channelId || !messageId) return;
      io.to(`channel:${channelId}`).emit("message:deleted", { messageId });
    });

    socket.on("reaction:update", ({ channelId, messageId, reactions }) => {
      if (!channelId || !messageId) return;
      io.to(`channel:${channelId}`).emit("reaction:updated", {
        messageId,
        reactions,
      });
    });

    socket.on("disconnecting", () => {
      for (const room of socket.rooms) {
        if (room.startsWith("workspace:")) {
          const workspaceId = room.replace("workspace:", "");
          removePresence(workspaceId, socket.data.userId);
          io.to(room).emit("presence:update", {
            workspaceId,
            users: listPresence(workspaceId),
          });
        }
      }
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});
