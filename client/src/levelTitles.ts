import { Braces, Brain, Bug, Crown, Sprout } from "lucide-react";

export const levelTitles = [
  { id: "code-rookie", name: "Code Rookie", level: 1, icon: Sprout },
  { id: "bug-hunter", name: "Bug Hunter", level: 2, icon: Bug },
  { id: "code-builder", name: "Code Builder", level: 3, icon: Braces },
  { id: "code-strategist", name: "Code Strategist", level: 5, icon: Brain },
  { id: "code-master", name: "Code Master", level: 8, icon: Crown },
];

export type TitleState = {
  activeTitleId: string;
  earnedTitleIds: string[];
  automatic: boolean;
  highestEarnedLevel: number;
};

export function titleById(id: string) {
  return levelTitles.find(title => title.id === id) ?? levelTitles[0];
}

export function openTitleSelector() {
  window.dispatchEvent(new Event("codeit-open-titles"));
}

export type LevelSnapshot = { level: number; titles: TitleState };

export function levelUpReward(before: LevelSnapshot | null, after: LevelSnapshot | null) {
  if (!before || !after || after.level <= before.level) return {};
  const unlocked = levelTitles.filter(title => after.titles.earnedTitleIds.includes(title.id)
    && !before.titles.earnedTitleIds.includes(title.id));
  return { levelUp: after.level, unlockedTitle: unlocked.at(-1)?.name };
}
