import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "admin_session";
const TTL_MS = 1000 * 60 * 60 * 8; // 8 saat

function sign(payload: string) {
  if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET tanımlı olmalı");
  return crypto
    .createHmac("sha256", process.env.AUTH_SECRET)
    .update(payload)
    .digest("hex");
}

export function createSessionToken() {
  const payload = `admin.${Date.now() + TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

function isValidToken(token: string) {
  const i = token.lastIndexOf(".");
  if (i < 0) return false;

  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = sign(payload);

  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;

  return Date.now() < Number(payload.split(".")[1]);
}

export async function isAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return !!token && isValidToken(token);
}
