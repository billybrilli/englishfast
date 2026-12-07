import "server-only";
import set1 from "../../placement/set-1.json";
import set2 from "../../placement/set-2.json";
import set3 from "../../placement/set-3.json";
import type { Band, ScorableQuestion, Skill } from "@/lib/scoring";

export interface BankQuestion extends ScorableQuestion {
  id: string;
  band: Band;
  skill: Skill;
  type: "mcq" | "typein" | "open";
  q?: string;
  prompt?: string;
  passage?: string;
  script?: string;
  dialogue?: { s: string; t: string }[];
  audio?: string;
  options?: string[];
  answer?: number | string;
  plays?: number;
  min_seconds?: number;
}

const SETS: Record<number, BankQuestion[]> = {
  1: set1.questions as unknown as BankQuestion[],
  2: set2.questions as unknown as BankQuestion[],
  3: set3.questions as unknown as BankQuestion[],
};

export const SET_COUNT = 3;

export function getSet(setNo: number): BankQuestion[] | null {
  return SETS[setNo] ?? null;
}

// What the browser receives: everything except the correct answer.
export type PublicQuestion = Omit<BankQuestion, "answer">;

export function toPublic(questions: BankQuestion[]): PublicQuestion[] {
  return questions.map((q) => {
    const { answer: _answer, ...rest } = q;
    void _answer;
    return rest;
  });
}
