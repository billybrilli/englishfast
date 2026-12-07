import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { SET_COUNT, getSet, toPublic } from "@/lib/placement-data";

export async function POST() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();

  // Resume an unfinished attempt if there is one.
  const { data: open } = await admin
    .from("placement_attempts")
    .select("id, set_no")
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (open) {
    const questions = getSet(open.set_no);
    if (questions) return NextResponse.json({ attemptId: open.id, setNo: open.set_no, resumed: true, questions: toPublic(questions) });
  }

  // Otherwise start the next question set so retakes see different questions.
  const { data: last } = await admin
    .from("placement_attempts")
    .select("set_no")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const setNo = last ? (last.set_no % SET_COUNT) + 1 : 1;
  const questions = getSet(setNo)!;

  const { data: created, error } = await admin
    .from("placement_attempts")
    .insert({ user_id: user.id, set_no: setNo })
    .select("id")
    .single();
  if (error || !created) return NextResponse.json({ error: "create_failed" }, { status: 500 });

  return NextResponse.json({ attemptId: created.id, setNo, resumed: false, questions: toPublic(questions) });
}
