export function titleForLevel(level: number): string {
  if (level >= 8) return "Code Master";
  if (level >= 5) return "Code Strategist";
  if (level >= 3) return "Code Builder";
  if (level >= 2) return "Bug Hunter";
  return "Code Rookie";
}

export function levelUpReward(before: number | null, after: number | null) {
  if (before === null || after === null || after <= before) return {};
  const title = titleForLevel(after);
  return { levelUp: after, unlockedTitle: title !== titleForLevel(before) ? title : undefined };
}
