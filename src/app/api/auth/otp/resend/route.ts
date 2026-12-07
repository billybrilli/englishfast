import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { unsign } from "@/lib/signing";

export async function POST() {
  const store = await cookies();
  const pending = await unsign(store.get("ef_pending")?.value);
  if (!pending || Number(pending.split(":")[1]) < Date.now()) {
    return NextResponse.json({ error: "pending_expired" }, { status: 401 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email || user.id !== pending.split(":")[0]) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { error } = await supabase.auth.signInWithOtp({ email: user.email, options: { shouldCreateUser: false } });
  if (error) return NextResponse.json({ error: "otp_send_failed" }, { status: 429 });
  return NextResponse.json({ status: "sent" });
}
