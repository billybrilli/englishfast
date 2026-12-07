import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { MFA_COOKIE, MFA_MAX_AGE, makeMfaCookie } from "@/lib/signing";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 80);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "short_password" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
  if (error) console.error("[signup]", error.status, error.code, error.message);
  if (error) return NextResponse.json({ error: "signup_failed", message: error.message }, { status: 400 });
  if (!error && (!data.user || !data.session)) console.error("[signup] no session returned: is Confirm email still on?");
  if (!data.user || !data.session) return NextResponse.json({ error: "no_session" }, { status: 400 });

  // "Confirm email" is off in Supabase, so sign-up already returns a session: sign the user straight in.
  const store = await cookies();
  store.set(MFA_COOKIE, await makeMfaCookie(data.user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MFA_MAX_AGE,
  });
  return NextResponse.json({ status: "signed_in" });
}
