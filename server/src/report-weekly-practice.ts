import dataSource from './data-source';
import { practiceWeek, weeklyPracticeTotals } from './gamification/weekly-practice';

function completedWeek(date: string | undefined) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const start = new Date(`${date}T00:00:00+08:00`);
  if (!Number.isFinite(start.getTime())) return;
  const week = practiceWeek(start);
  if (week.startsOn === date && week.endSeconds * 1000 <= Date.now()) return week;
}

async function main() {
  const baseline = completedWeek(process.argv[2]);
  const followUp = completedWeek(process.argv[3]);
  if (!baseline || !followUp || baseline.startSeconds >= followUp.startSeconds) {
    throw new Error('Provide two Monday dates (YYYY-MM-DD) for completed Manila weeks, baseline first.');
  }
  await dataSource.initialize();
  try {
    const reports = await Promise.all([baseline, followUp].map(week => weeklyPracticeTotals(dataSource, week)));
    console.table(reports);
    if (reports[0].returnRate !== null && reports[1].returnRate !== null) {
      const change = reports[1].returnRate - reports[0].returnRate;
      console.log(`Change in return rate: ${change > 0 ? '+' : ''}${change.toFixed(1)} percentage points.`);
    }
  } finally {
    await dataSource.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Could not report weekly practice.');
  process.exitCode = 1;
});
