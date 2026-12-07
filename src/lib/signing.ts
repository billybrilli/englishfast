// HMAC signing with Web Crypto, so it works in the middleware (edge) and in route handlers (node).

const enc = new TextEncoder();

function secret(): string {
  const s = process.env.AUTH_COOKIE_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_COOKIE_SECRET is missing or too short (use at least 16 characters).");
  return s;
}

function b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(value)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sign(value: string): Promise<string> {
  return `${value}.${await hmac(value)}`;
}

export async function unsign(signed: string | undefined | null): Promise<string | null> {
  if (!signed) return null;
  const i = signed.lastIndexOf(".");
  if (i < 0) return null;
  const value = signed.slice(0, i);
  const sig = signed.slice(i + 1);
  return safeEqual(sig, await hmac(value)) ? value : null;
}

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 32): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return b64url(a.buffer);
}

// Signed-in cookie: set after a successful email + password sign-in; the middleware requires it with the Supabase session.
export const MFA_COOKIE = "ef_mfa";
export const DEVICE_COOKIE = "ef_device";
export const MFA_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
export const DEVICE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

export async function makeMfaCookie(userId: string): Promise<string> {
  const exp = Date.now() + MFA_MAX_AGE * 1000;
  return sign(`${userId}:${exp}`);
}

export async function mfaCookieValidFor(cookie: string | undefined, userId: string): Promise<boolean> {
  const v = await unsign(cookie);
  if (!v) return false;
  const [uid, exp] = v.split(":");
  return uid === userId && Number(exp) > Date.now();
}
