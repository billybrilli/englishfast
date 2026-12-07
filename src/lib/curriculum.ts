// Auto-generated imports of curriculum JSON (see curriculum/).
import l1 from "../../curriculum/level-01.json";
import l2 from "../../curriculum/level-02.json";
import l3 from "../../curriculum/level-03.json";
import l4 from "../../curriculum/level-04.json";
import l5 from "../../curriculum/level-05.json";
import l6 from "../../curriculum/level-06.json";
import l7 from "../../curriculum/level-07.json";
import l8 from "../../curriculum/level-08.json";
import l9 from "../../curriculum/level-09.json";
import l10 from "../../curriculum/level-10.json";
import l11 from "../../curriculum/level-11.json";
import l12 from "../../curriculum/level-12.json";
import l13 from "../../curriculum/level-13.json";
import l14 from "../../curriculum/level-14.json";
import l15 from "../../curriculum/level-15.json";
import l16 from "../../curriculum/level-16.json";

export interface Lesson { n: number; title: string; goal: string }
export interface Unit { unit: number; theme: string; lessons: Lesson[] }
export interface LevelData { level: number; cefr: string; units: Unit[] }

const ALL = [l1, l2, l3, l4, l5, l6, l7, l8, l9, l10, l11, l12, l13, l14, l15, l16] as unknown as LevelData[];

export function getLevel(level: number): LevelData | null {
  return ALL.find((l) => l.level === level) ?? null;
}
