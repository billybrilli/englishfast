import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isTrustedDevice } from "@/lib/device";
import { DEVICE_COOKIE, MFA_COOKIE, MFA_MAX_AGE, makeMfaCookie, sign } from "@/lib/signing";

const PENDING_COOKIE = "ef_pending";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!email || !password) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return NextResponse.json({ error: "invalid" }, { status: 401 });

  const store = await cookies();
  const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

  const trusted = await isTrustedDevice(supabase, data.user.id, store.get(DEVICE_COOKIE)?.value);
  if (trusted) {
    store.set(MFA_COOKIE, await makeMfaCookie(data.user.id), { ...cookieOpts, maxAge: MFA_MAX_AGE });
    store.delete(PENDING_COOKIE);
    return NextResponse.json({ status: "ok" });
  }

  // New device: the password step passed, now require an email code.
  store.delete(MFA_COOKIE);
  store.set(PENDING_COOKIE, await sign(`${data.user.id}:${Date.now() + 10 * 60 * 1000}`), { ...cookieOpts, maxAge: 600 });

  const { error: otpError } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (otpError) return NextResponse.json({ error: "otp_send_failed" }, { status: 500 });

  return NextResponse.json({ status: "otp_required", email });
}
