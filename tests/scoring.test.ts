import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scorePlacement, levelFromScore, cefrFromLevel, levelLabel } from "../src/lib/scoring.ts";

const set1 = JSON.parse(readFileSync(new URL("../placement/set-1.json", import.meta.url), "utf8"));
const questions = set1.questions;

test("level mapping boundaries", () => {
  assert.equal(levelFromScore(0), 1);
  assert.equal(levelFromScore(9.9), 1);
  assert.equal(levelFromScore(10), 2);
  assert.equal(levelFromScore(37), 5);
  assert.equal(levelFromScore(38), 6);
  assert.equal(levelFromScore(95), 15);
  assert.equal(levelFromScore(96), 16);
  assert.equal(levelFromScore(100), 16);
});

test("cefr from level and label", () => {
  assert.equal(cefrFromLevel(1), "A1");
  assert.equal(cefrFromLevel(4), "A2");
  assert.equal(cefrFromLevel(7), "B1");
  assert.equal(cefrFromLevel(10), "B2");
  assert.equal(cefrFromLevel(13), "C1");
  assert.equal(cefrFromLevel(16), "C2");
  assert.equal(levelLabel(6), "B1 Level 6");
});

function perfectAnswers() {
  const a: Record<string, number | string> = {};
  for (const q of questions) if (q.type === "mcq") a[q.id] = q.answer;
  return a;
}
function speakingAll(score: number) {
  const s: Record<string, number> = {};
  for (const q of questions) if (q.skill === "speaking") s[q.id] = score;
  return s;
}

test("perfect run reaches level 16", () => {
  const r = scorePlacement(questions, perfectAnswers(), speakingAll(100));
  assert.equal(r.overall, 100);
  assert.equal(r.level, 16);
  assert.equal(r.cefr, "C2");
  assert.equal(r.speakingAssessed, true);
  assert.equal(r.skillGapWarning, false);
});

test("empty run is level 1", () => {
  const r = scorePlacement(questions, {}, {});
  assert.equal(r.level, 1);
  assert.equal(r.skills.speaking.score, null);
  assert.equal(r.speakingAssessed, false);
});

test("answering only A1 and A2 correctly gives a low level", () => {
  const a: Record<string, number | string> = {};
  for (const q of questions) {
    if (q.type === "mcq" && (q.band === "A1" || q.band === "A2")) a[q.id] = q.answer;
  }
  const r = scorePlacement(questions, a, {});
  assert.ok(r.level >= 3 && r.level <= 8, `level was ${r.level}`);
  assert.ok(r.overall < 40);
});

test("random guessing cannot reach a high level", () => {
  // Always picking option 0 (about a quarter right) must not produce a high level.
  const a: Record<string, number> = {};
  for (const q of questions) if (q.type === "mcq") a[q.id] = 0;
  const r = scorePlacement(questions, a, {});
  assert.ok(r.level <= 5, `level was ${r.level}`);
});

test("answer positions are balanced in every set", () => {
  for (const n of [1, 2, 3]) {
    const d = JSON.parse(readFileSync(new URL(`../placement/set-${n}.json`, import.meta.url), "utf8"));
    const c = [0, 0, 0, 0];
    for (const q of d.questions) if (q.type === "mcq") c[q.answer]++;
    assert.ok(Math.max(...c) - Math.min(...c) <= 2, `set ${n}: ${c}`);
  }
});

test("a perfect A1 to B1 run is capped below C1 even if later answers are lucky guesses", () => {
  const a: Record<string, number> = {};
  for (const q of questions) {
    if (q.type !== "mcq") continue;
    a[q.id] = ["A1", "A2", "B1"].includes(q.band) ? q.answer : (q.answer + 1) % 4;
  }
  const r = scorePlacement(questions, a, {});
  assert.ok(r.level <= 7, `level was ${r.level}`);
});

test("wrong answers and dont know score zero", () => {
  const a: Record<string, number | null> = {};
  for (const q of questions) if (q.type === "mcq") a[q.id] = (q.answer + 1) % 4;
  const r = scorePlacement(questions, a, speakingAll(0));
  assert.equal(r.overall, 0);
  assert.equal(r.level, 1);
});

test("speaking missing rescales the other weights", () => {
  const r = scorePlacement(questions, perfectAnswers(), {});
  assert.equal(r.overall, 100);
  assert.equal(r.speakingAssessed, false);
});

test("large gap between skills raises a warning", () => {
  const a = perfectAnswers();
  for (const q of questions) if (q.skill === "listening") delete a[q.id];
  const r = scorePlacement(questions, a, speakingAll(100));
  assert.equal(r.weakestSkill, "listening");
  assert.equal(r.skillGapWarning, true);
});
