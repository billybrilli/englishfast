import type { SupabaseClient } from "@supabase/supabase-js";
import { sha256Hex } from "@/lib/signing";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Device cookie format: "<deviceId>.<token>". The database keeps only sha256(token).
export async function isTrustedDevice(supabase: SupabaseClient, userId: string, cookie: string | undefined): Promise<boolean> {
  if (!cookie) return false;
  const i = cookie.indexOf(".");
  if (i < 1) return false;
  const id = cookie.slice(0, i);
  const token = cookie.slice(i + 1);
  if (!/^[0-9a-f-]{36}$/i.test(id) || token.length < 20) return false;

  const { data } = await supabase
    .from("trusted_devices")
    .select("id, token_hash, expires_at, revoked")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!data || data.revoked) return false;
  if (new Date(data.expires_at).getTime() <= Date.now()) return false;
  if (!safeEqual(data.token_hash, await sha256Hex(token))) return false;

  await supabase.from("trusted_devices").update({ last_used_at: new Date().toISOString() }).eq("id", id);
  return true;
}
