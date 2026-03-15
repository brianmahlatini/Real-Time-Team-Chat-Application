import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export async function getSocket() {
  if (socket && socket.connected) return socket;
  const res = await fetch("/api/socket-token");
  const data = (await res.json()) as { token: string };
  socket = io({
    auth: { token: data.token },
  });
  return socket;
}
