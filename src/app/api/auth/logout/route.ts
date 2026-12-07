import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { MFA_COOKIE } from "@/lib/signing";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const store = await cookies();
  store.delete(MFA_COOKIE);
  store.delete("ef_pending");
  // The trusted-device cookie stays, so this device skips the code next time.
  return NextResponse.json({ status: "ok" });
}
