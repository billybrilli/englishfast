import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSet } from "@/lib/placement-data";
import { assessPronunciation } from "@/lib/azure-speech";

const MAX_BYTES = 6 * 1024 * 1024; // about 3 minutes of 16 kHz mono PCM

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const attemptId = String(form?.get("attemptId") ?? "");
  const questionId = String(form?.get("questionId") ?? "");
  const audio = form?.get("audio");
  if (!attemptId || !questionId || !(audio instanceof Blob)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (audio.size < 2000 || audio.size > MAX_BYTES) return NextResponse.json({ error: "bad_audio" }, { status: 400 });

  const admin = createAdminClient();
  const { data: attempt } = await admin
    .from("placement_attempts")
    .select("id, set_no, status")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt || attempt.status !== "in_progress") return NextResponse.json({ error: "attempt_invalid" }, { status: 404 });

  const question = getSet(attempt.set_no)?.find((q) => q.id === questionId && q.skill === "speaking");
  if (!question) return NextResponse.json({ error: "question_invalid" }, { status: 404 });

  const result = await assessPronunciation(await audio.arrayBuffer());
  await admin.from("placement_answers").upsert(
    {
      attempt_id: attemptId,
      question_id: questionId,
      answer: { recorded: true, bytes: audio.size },
      pronunciation: result,
    },
    { onConflict: "attempt_id,question_id" },
  );

  // The score is stored on the server and shown only in the final result.
  return NextResponse.json({ assessed: result !== null });
}
