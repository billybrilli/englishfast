import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { MFA_COOKIE, MFA_MAX_AGE, makeMfaCookie } from "@/lib/signing";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!email || !password) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return NextResponse.json({ error: "invalid" }, { status: 401 });

  // Email + password only. The signed cookie marks this browser as signed in for the middleware.
  const store = await cookies();
  store.set(MFA_COOKIE, await makeMfaCookie(data.user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MFA_MAX_AGE,
  });
  return NextResponse.json({ status: "ok" });
}
