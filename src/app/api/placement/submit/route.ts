import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSet } from "@/lib/placement-data";
import { scorePlacement, type AnswerValue, type SpeakingScores } from "@/lib/scoring";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const attemptId = String(body?.attemptId ?? "");
  const rawAnswers = (body?.answers ?? {}) as Record<string, unknown>;
  if (!attemptId) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const admin = createAdminClient();
  const { data: attempt } = await admin
    .from("placement_attempts")
    .select("id, set_no, status")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt) return NextResponse.json({ error: "attempt_invalid" }, { status: 404 });
  if (attempt.status === "finished") return NextResponse.json({ error: "already_finished" }, { status: 409 });

  const questions = getSet(attempt.set_no);
  if (!questions) return NextResponse.json({ error: "set_invalid" }, { status: 500 });

  // Keep only answers for real questions, with safe value types.
  const answers: Record<string, AnswerValue> = {};
  for (const q of questions) {
    if (q.skill === "speaking") continue;
    const v = rawAnswers[q.id];
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3) answers[q.id] = v;
    else if (typeof v === "string") answers[q.id] = v.slice(0, 200);
    else answers[q.id] = null;
  }

  const { data: spoken } = await admin
    .from("placement_answers")
    .select("question_id, pronunciation")
    .eq("attempt_id", attemptId);
  const speaking: SpeakingScores = {};
  for (const row of spoken ?? []) {
    const score = (row.pronunciation as { score?: number } | null)?.score;
    speaking[row.question_id] = typeof score === "number" ? score : null;
  }

  const result = scorePlacement(questions, answers, speaking);

  const rows = questions
    .filter((q) => q.skill !== "speaking")
    .map((q) => ({
      attempt_id: attemptId,
      question_id: q.id,
      answer: answers[q.id] ?? null,
      correct: q.type === "mcq" ? answers[q.id] === q.answer : null,
    }));
  await admin.from("placement_answers").upsert(rows, { onConflict: "attempt_id,question_id" });

  await admin
    .from("placement_attempts")
    .update({
      status: "finished",
      finished_at: new Date().toISOString(),
      grammar_score: result.skills.grammar.score,
      vocab_reading_score: result.skills.vocab_reading.score,
      listening_score: result.skills.listening.score,
      speaking_score: result.skills.speaking.score,
      overall: result.overall,
      level: result.level,
      speaking_assessed: result.speakingAssessed,
    })
    .eq("id", attemptId);

  // A retake never lowers the learner's current level.
  const { data: profile } = await admin.from("profiles").select("current_level").eq("id", user.id).maybeSingle();
  const current = profile?.current_level ?? 0;
  await admin
    .from("profiles")
    .update({ placement_level: result.level, current_level: Math.max(current, result.level) })
    .eq("id", user.id);

  return NextResponse.json({ result });
}
