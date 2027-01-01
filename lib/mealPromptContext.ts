import { DIFFICULTY_OPTIONS, findObjective } from '@/constants/difficulty';
import { type UserGoal } from '@/hooks/useUserGoals';

const DAY_MS = 1000 * 60 * 60 * 24;

function daysSince(isoTimestamp: string): number {
  return Math.max(0, (Date.now() - new Date(isoTimestamp).getTime()) / DAY_MS);
}

function formatDuration(days: number): string {
  const weeks = Math.floor(days / 7);
  const remainderDays = Math.floor(days % 7);
  if (weeks === 0) return remainderDays === 1 ? '1 day' : `${remainderDays} days`;
  if (remainderDays === 0) return weeks === 1 ? '1 week' : `${weeks} weeks`;
  const weekPart = weeks === 1 ? '1 week' : `${weeks} weeks`;
  const dayPart = remainderDays === 1 ? '1 day' : `${remainderDays} days`;
  return `${weekPart} and ${dayPart}`;
}

export interface MealPromptGoalContext {
  goalName: string;
  objectiveText: string | undefined;
  difficultyLabel: string | undefined;
  foodExamples: string[];
  medicalDisclaimer: string | undefined;
  goalDurationDays: number;
  difficultyDurationDays: number;
}

export function buildMealPromptContext(goals: UserGoal[]): MealPromptGoalContext[] {
  return goals.map(goal => {
    const objective = findObjective(goal, goal.difficulty);
    const difficultyOption = DIFFICULTY_OPTIONS.find(d => d.id === goal.difficulty);

    return {
      goalName: goal.name,
      objectiveText: objective?.text,
      difficultyLabel: difficultyOption?.trackName,
      foodExamples: objective?.foodExamples ?? [],
      medicalDisclaimer: objective?.medicalDisclaimer,
      goalDurationDays: daysSince(goal.selectedAt),
      difficultyDurationDays: daysSince(goal.difficultyStartedAt),
    };
  });
}

export function formatMealPromptContext(contexts: MealPromptGoalContext[]): string {
  if (contexts.length === 0) {
    return "The user hasn't selected any goals yet.";
  }

  return contexts
    .map(ctx => {
      const goalDuration = formatDuration(ctx.goalDurationDays);
      const tierDuration = formatDuration(ctx.difficultyDurationDays);
      const label = ctx.difficultyLabel ? ` (${ctx.difficultyLabel})` : '';
      const objective = ctx.objectiveText
        ? ` "${ctx.objectiveText}"`
        : ' No objective set yet for their current difficulty.';
      const lines = [
        `- ${ctx.goalName}${label}:${objective} Working on this goal for ${goalDuration}; at this difficulty for ${tierDuration}.`,
      ];
      if (ctx.foodExamples.length > 0) {
        lines.push(`  Example foods for this objective: ${ctx.foodExamples.join(', ')}.`);
      }
      if (ctx.medicalDisclaimer) {
        lines.push(`  Medical disclaimer: ${ctx.medicalDisclaimer}`);
      }
      return lines.join('\n');
    })
    .join('\n');
}
