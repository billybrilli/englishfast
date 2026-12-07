import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  DEVICE_COOKIE,
  DEVICE_MAX_AGE,
  MFA_COOKIE,
  MFA_MAX_AGE,
  makeMfaCookie,
  randomToken,
  sha256Hex,
  unsign,
} from "@/lib/signing";

const PENDING_COOKIE = "ef_pending";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const token = String(body?.token ?? "").replace(/\s+/g, "");
  const trust = Boolean(body?.trust);
  if (!email || !/^\d{6,8}$/.test(token)) return NextResponse.json({ error: "otp_invalid" }, { status: 400 });

  const store = await cookies();

  // The password step must have passed first; the pending cookie proves it.
  const pending = await unsign(store.get(PENDING_COOKIE)?.value);
  if (!pending) return NextResponse.json({ error: "pending_missing" }, { status: 401 });
  const [pendingUserId, pendingExp] = pending.split(":");
  if (Number(pendingExp) < Date.now()) return NextResponse.json({ error: "pending_expired" }, { status: 401 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) return NextResponse.json({ error: "otp_invalid" }, { status: 401 });
  if (data.user.id !== pendingUserId) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: "mismatch" }, { status: 401 });
  }

  const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
  store.set(MFA_COOKIE, await makeMfaCookie(data.user.id), { ...cookieOpts, maxAge: MFA_MAX_AGE });
  store.delete(PENDING_COOKIE);

  if (trust) {
    const id = crypto.randomUUID();
    const raw = randomToken();
    const ua = (req.headers.get("user-agent") ?? "").slice(0, 200);
    const { error: insertError } = await supabase.from("trusted_devices").insert({
      id,
      user_id: data.user.id,
      token_hash: await sha256Hex(raw),
      label: ua,
      expires_at: new Date(Date.now() + DEVICE_MAX_AGE * 1000).toISOString(),
    });
    if (!insertError) store.set(DEVICE_COOKIE, `${id}.${raw}`, { ...cookieOpts, maxAge: DEVICE_MAX_AGE });
  }

  return NextResponse.json({ status: "ok" });
}
