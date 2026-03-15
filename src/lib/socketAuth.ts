import crypto from "crypto";

const DEFAULT_TTL_MS = 1000 * 60 * 5;

type Payload = {
  userId: string;
  sessionId: string;
  exp: number;
};

function getSecret() {
  const secret = process.env.SOCKET_SECRET;
  if (!secret) {
    throw new Error("Missing SOCKET_SECRET");
  }
  return secret;
}

export function signSocketToken(userId: string, sessionId: string, ttlMs = DEFAULT_TTL_MS) {
  const exp = Date.now() + ttlMs;
  const payload: Payload = { userId, sessionId, exp };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySocketToken(token?: string) {
  if (!token) throw new Error("Missing token");
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) throw new Error("Invalid token");
  const expected = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error("Invalid signature");
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Payload;
  if (payload.exp < Date.now()) throw new Error("Token expired");
  return payload;
}
