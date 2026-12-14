import { CodeXml, Compass, Crown, GraduationCap, Package, Puzzle, Sprout } from "lucide-react";
import { apiFetch } from "../api";
import { levelUpReward } from "../levelTitles";
import type { Milestones, Progress } from "../learningPath";

export type CompletionCelebration = {
  activity: "lesson" | "challenge"; title: string; points: number;
  levelUp?: number; unlockedTitle?: string; badges?: string[]; project?: boolean;
};

export function badges({ lessonCount, challengeCount, project }: Milestones) {
  return [
    { name: "First Steps", icon: Sprout, earned: lessonCount >= 1, goal: "Complete your first lesson" },
    { name: "First Solution", icon: CodeXml, earned: challengeCount >= 1, goal: "Solve your first challenge" },
    { name: "Knowledge Explorer", icon: Compass, earned: lessonCount >= 5, goal: "Complete 5 lessons" },
    { name: "Problem Solver", icon: Puzzle, earned: challengeCount >= 5, goal: "Solve 5 challenges" },
    { name: "Fundamentals Scholar", icon: GraduationCap, earned: lessonCount >= 10, goal: "Complete all 10 lessons" },
    { name: "Project Builder", icon: Package, earned: project, goal: "Complete the inventory project" },
    { name: "Language Champion", icon: Crown, earned: lessonCount >= 10 && challengeCount >= 15, goal: "Complete 10 lessons and 15 challenges" },
  ];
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
