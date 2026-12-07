// Placement scoring. Rules are described in docs/04-scoring-and-levels.md.
// Pure functions only (no imports) so they can be unit tested without a build.

export type Band = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type Skill = "grammar" | "vocabulary" | "reading" | "listening" | "speaking";
export type ScoredSkill = "grammar" | "vocab_reading" | "listening" | "speaking";

export const BAND_WEIGHT: Record<Band, number> = {
  A1: 1,
  A2: 1.5,
  B1: 2,
  B2: 2.5,
  C1: 3,
  C2: 3.5,
};

export const BANDS: Band[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const BAND_TOP_LEVEL: Record<Band, number> = { A1: 2, A2: 4, B1: 7, B2: 10, C1: 13, C2: 16 };

export const SKILL_WEIGHT: Record<ScoredSkill, number> = {
  grammar: 0.3,
  vocab_reading: 0.25,
  listening: 0.25,
  speaking: 0.2,
};

// Overall score range -> numeric level (1 to 16). Provisional; calibrate with real test takers.
const LEVEL_STARTS: { level: number; min: number }[] = [
  { level: 1, min: 0 },
  { level: 2, min: 10 },
  { level: 3, min: 17 },
  { level: 4, min: 24 },
  { level: 5, min: 31 },
  { level: 6, min: 38 },
  { level: 7, min: 44 },
  { level: 8, min: 50 },
  { level: 9, min: 56 },
  { level: 10, min: 62 },
  { level: 11, min: 68 },
  { level: 12, min: 74 },
  { level: 13, min: 80 },
  { level: 14, min: 86 },
  { level: 15, min: 91 },
  { level: 16, min: 96 },
];

export function levelFromScore(score: number): number {
  const s = Math.max(0, Math.min(100, Math.floor(score)));
  let level = 1;
  for (const row of LEVEL_STARTS) {
    if (s >= row.min) level = row.level;
  }
  return level;
}

export function cefrFromLevel(level: number): Band {
  if (level <= 2) return "A1";
  if (level <= 4) return "A2";
  if (level <= 7) return "B1";
  if (level <= 10) return "B2";
  if (level <= 13) return "C1";
  return "C2";
}

export function levelLabel(level: number): string {
  return `${cefrFromLevel(level)} Level ${level}`;
}

export function scoredSkill(skill: Skill): ScoredSkill {
  if (skill === "vocabulary" || skill === "reading") return "vocab_reading";
  return skill;
}

export interface ScorableQuestion {
  id: string;
  band: Band;
  skill: Skill;
  type: "mcq" | "typein" | "open";
  answer?: number | string;
}

export type AnswerValue = number | string | null | undefined;

// Speaking scores come from pronunciation assessment, 0 to 100, keyed by question id.
export type SpeakingScores = Record<string, number | null | undefined>;

function isCorrect(q: ScorableQuestion, given: AnswerValue): boolean {
  if (given === null || given === undefined || given === "") return false;
  if (q.type === "mcq") return typeof given === "number" && given === q.answer;
  if (q.type === "typein") {
    return String(given).trim().toLowerCase() === String(q.answer ?? "").trim().toLowerCase();
  }
  return false;
}

export interface SkillResult {
  score: number | null; // 0 to 100, null when not assessed
  level: number | null;
  correct?: number;
  total: number;
}

export interface PlacementResult {
  skills: Record<ScoredSkill, SkillResult>;
  overall: number;
  level: number;
  cefr: Band;
  label: string;
  speakingAssessed: boolean;
  weakestSkill: ScoredSkill | null;
  skillGapWarning: boolean;
}

export function scorePlacement(
  questions: ScorableQuestion[],
  answers: Record<string, AnswerValue>,
  speaking: SpeakingScores,
): PlacementResult {
  const points: Record<ScoredSkill, { got: number; max: number; correct: number; total: number }> = {
    grammar: { got: 0, max: 0, correct: 0, total: 0 },
    vocab_reading: { got: 0, max: 0, correct: 0, total: 0 },
    listening: { got: 0, max: 0, correct: 0, total: 0 },
    speaking: { got: 0, max: 0, correct: 0, total: 0 },
  };
  let speakingAnswered = 0;
  const bandStats = {} as Record<Band, { correct: number; total: number }>;
  for (const b of BANDS) bandStats[b] = { correct: 0, total: 0 };

  for (const q of questions) {
    const s = scoredSkill(q.skill);
    const w = BAND_WEIGHT[q.band];
    points[s].max += w;
    points[s].total += 1;
    if (s === "speaking") {
      const v = speaking[q.id];
      if (typeof v === "number" && !Number.isNaN(v)) {
        speakingAnswered += 1;
        points[s].got += w * (Math.max(0, Math.min(100, v)) / 100);
      }
    } else {
      const given = answers[q.id];
      const answered = given !== null && given !== undefined && given !== "";
      if (isCorrect(q, given)) {
        points[s].got += w;
        points[s].correct += 1;
        bandStats[q.band].correct += 1;
      } else if (answered && q.type === "mcq") {
        // Guess correction for 4 options: a wrong answer costs a third of the band weight.
        // "I don't know" costs nothing, so honest answers are never worse than guessing.
        points[s].got -= w / 3;
      }
      bandStats[q.band].total += 1;
    }
  }

  const speakingAssessed = speakingAnswered > 0;
  const skills = {} as Record<ScoredSkill, SkillResult>;
  (Object.keys(points) as ScoredSkill[]).forEach((k) => {
    const p = points[k];
    const assessed = k !== "speaking" || speakingAssessed;
    const score = assessed && p.max > 0 ? round1(Math.max(0, (p.got / p.max) * 100)) : null;
    skills[k] = {
      score,
      level: score === null ? null : levelFromScore(score),
      correct: k === "speaking" ? undefined : p.correct,
      total: p.total,
    };
  });

  let weightSum = 0;
  let weighted = 0;
  (Object.keys(SKILL_WEIGHT) as ScoredSkill[]).forEach((k) => {
    const sc = skills[k].score;
    if (sc === null) return;
    weightSum += SKILL_WEIGHT[k];
    weighted += SKILL_WEIGHT[k] * sc;
  });
  const overall = weightSum > 0 ? round1(weighted / weightSum) : 0;
  // Evidence cap: a band only counts as reached when at least 60% of its listening/grammar/
  // vocabulary/reading questions are right. The level can never be above the top of the highest band reached.
  let reached: Band | null = null;
  for (const b of BANDS) {
    const st = bandStats[b];
    if (st.total > 0 && st.correct / st.total >= 0.6) reached = b;
  }
  const cap = reached ? BAND_TOP_LEVEL[reached] : 1;
  const level = Math.min(levelFromScore(overall), cap);

  let weakest: ScoredSkill | null = null;
  (Object.keys(skills) as ScoredSkill[]).forEach((k) => {
    const sc = skills[k].score;
    if (sc === null) return;
    if (weakest === null || sc < (skills[weakest].score as number)) weakest = k;
  });
  const weakestLevel = weakest ? skills[weakest].level : null;
  const skillGapWarning = weakestLevel !== null && level - weakestLevel > 3;

  return {
    skills,
    overall,
    level,
    cefr: cefrFromLevel(level),
    label: levelLabel(level),
    speakingAssessed,
    weakestSkill: weakest,
    skillGapWarning,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
