import { CodeXml, Compass, Crown, GraduationCap, Package, Puzzle, Sprout } from "lucide-react";
import { apiFetch } from "../api";
import { levelUpReward } from "../levelTitles";
import type { Milestones, Progress } from "../learningPath";

export type CompletionCelebration = {
  activity: "lesson" | "challenge"; title: string; points: number;
  levelUp?: number; unlockedTitle?: string; badges?: string[]; project?: boolean;
};

export const badgeCatalog = [
  { key: "first-steps", name: "First Steps", icon: Sprout, goal: "Complete your first lesson", achievement: "First lesson completed" },
  { key: "first-solution", name: "First Solution", icon: CodeXml, goal: "Solve your first challenge", achievement: "First challenge solved" },
  { key: "knowledge-explorer", name: "Knowledge Explorer", icon: Compass, goal: "Complete 5 lessons", achievement: "5 lessons completed" },
  { key: "problem-solver", name: "Problem Solver", icon: Puzzle, goal: "Solve 5 challenges", achievement: "5 challenges solved" },
  { key: "fundamentals-scholar", name: "Fundamentals Scholar", icon: GraduationCap, goal: "Complete 10 foundation lessons", achievement: "10 foundation lessons completed" },
  { key: "project-builder", name: "Project Builder", icon: Package, goal: "Complete the inventory project", achievement: "Inventory project completed" },
  { key: "language-champion", name: "Language Champion", icon: Crown, goal: "Complete the 10 foundation lessons and first 15 challenges", achievement: "10 lessons and 15 challenges completed" },
];

export function badges({ earnedBadgeKeys = [] }: Milestones) {
  return badgeCatalog.map(badge => ({ ...badge, earned: earnedBadgeKeys.includes(badge.key) }));
}

export async function progressSnapshot(): Promise<Progress | null> {
  try {
    const response = await apiFetch("/me/progress");
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

export function progressReward(before: Progress | null, after: Progress | null, language?: string) {
  const past = language && before?.milestones?.[language];
  const now = language && after?.milestones?.[language];
  const prior = past ? badges(past) : [];
  return {
    ...levelUpReward(before, after),
    badges: now && past ? badges(now).filter((badge, i) => badge.earned && !prior[i].earned).map(item => item.name) : [],
    project: Boolean(now && past && now.project && !past.project),
  };
}

export function stageLabel(sequence: number) {
  return sequence <= 6 ? "Getting started" : sequence <= 12 ? "Building skills" : "Putting it together";
}
