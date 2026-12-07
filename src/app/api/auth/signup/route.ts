import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 80);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "short_password" }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
  if (error) return NextResponse.json({ error: "signup_failed", message: error.message }, { status: 400 });

  // Never keep a session from sign-up: the first sign-in on this device goes through the email code step.
  await supabase.auth.signOut();
  return NextResponse.json({ status: "created" });
}
