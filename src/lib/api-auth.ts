import "server-only";
import { createClient } from "@/lib/supabase/server";

// The middleware already blocks unauthenticated calls; this returns the user id for the route.
export async function requireUser(): Promise<{ id: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id } : null;
}
