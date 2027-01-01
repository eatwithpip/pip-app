import { useMutation, useQueryClient } from '@tanstack/react-query';

import { DIFFICULTY_OPTIONS, type ExperienceLevel } from '@/constants/difficulty';
import { type Goal, type Objective } from '@/constants/goals';
import { useAuth } from '@/context/AuthContext';
import { type RollupWeek } from '@/hooks/useEscalationRollup';
import { type UserGoal } from '@/hooks/useUserGoals';
import { toDateString } from '@/hooks/useWeeklyGoalStats';
import { supabase } from '@/lib/supabase';

const TIER_ORDER: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];
const CHECKPOINTS: (4 | 8)[] = [4, 8];

function mondayOf(d: Date) {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + (date.getDay() === 0 ? -6 : 1 - date.getDay()));
  return date;
}

function addDays(d: Date, days: number) {
  const date = new Date(d);
  date.setDate(date.getDate() + days);
  return date;
}

// Objectives on the goal at every tier above `difficulty`, easiest first.
function nextTiersFor(goal: Goal, difficulty: ExperienceLevel | null): Objective[] {
  const currentIndex = difficulty ? TIER_ORDER.indexOf(difficulty) : -1;
  return TIER_ORDER.slice(currentIndex + 1)
    .map(level => {
      const option = DIFFICULTY_OPTIONS.find(d => d.id === level);
      return goal.objectives.find(o => o.difficultyLevel === option?.objectiveDifficulty);
    })
    .filter((o): o is Objective => !!o);
}

export interface PendingCheckpoint {
  checkpoint: 4 | 8;
  // Consecutive successful weeks starting from the checkpoint's qualifying
  // block, extended for as long as the user keeps ignoring the offer but
  // the data keeps showing consistent success — so the copy never goes
  // stale just because they haven't responded yet.
  consistentWeeks: number;
  nextTiers: Objective[];
}

// A single week counts as "successful" via either route: the objective's
// own weekly target, or a MYMOP average of 4+ (monthly-target objectives
// aren't evaluable from weekly buckets, so they only qualify via MYMOP).
function weekSucceeds(objective: Objective, week: RollupWeek | undefined): boolean {
  if (!week) return false;
  const objectiveRoute =
    objective.targetFrequency === 'daily'
      ? week.objectiveCompletedCount >= 1
      : objective.targetFrequency === 'weekly'
      ? week.objectiveCompletedCount >= objective.targetCount
      : false;
  const mymopRoute = week.mymopAvg != null && week.mymopAvg >= 4;
  return objectiveRoute || mymopRoute;
}

// Whether `goal` has an unresolved escalation checkpoint (week 4 or week
// 8) ready to show, based on the trailing 4-week block of weekly rollup
// data for whichever checkpoint comes next. Escalation only ever happens
// at a checkpoint, so each 4-week block is "pure" for a single objective
// tier — no need to reason about a tier change mid-block.
export function getPendingCheckpoint(
  goal: UserGoal,
  objective: Objective | undefined,
  weeks: RollupWeek[] | undefined
): PendingCheckpoint | undefined {
  if (!objective || goal.difficulty === 'advanced') return undefined;

  const checkpoint = CHECKPOINTS.find(c => c > goal.lastEscalationCheckpoint);
  if (!checkpoint) return undefined;

  const goalStart = mondayOf(new Date(goal.selectedAt));
  if (Date.now() < addDays(goalStart, checkpoint * 7).getTime()) return undefined;

  const blockStart = addDays(goalStart, (checkpoint - 4) * 7);
  const byWeekStart = new Map((weeks ?? []).map(w => [w.weekStart, w]));

  // The qualifying 4-week block must be entirely successful.
  for (let i = 0; i < 4; i++) {
    const ws = toDateString(addDays(blockStart, i * 7));
    if (!weekSucceeds(objective, byWeekStart.get(ws))) return undefined;
  }

  // Keep extending the streak past the qualifying block for every
  // additional fully-elapsed week that's still successful.
  let consistentWeeks = 4;
  while (true) {
    const weekStart = addDays(blockStart, consistentWeeks * 7);
    if (Date.now() < addDays(weekStart, 7).getTime()) break; // week not fully elapsed yet
    if (!weekSucceeds(objective, byWeekStart.get(toDateString(weekStart)))) break;
    consistentWeeks++;
  }

  const nextTiers = nextTiersFor(goal, goal.difficulty);
  if (nextTiers.length === 0) return undefined;

  return { checkpoint, consistentWeeks, nextTiers };
}

export function useEscalateGoalDifficulty(goalId: string, checkpoint: 4 | 8) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['user-goals', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['goal-weekly-rollup', user?.id] });
  };

  const accept = useMutation({
    mutationFn: async (difficulty: ExperienceLevel) => {
      if (!user) return;
      const { error } = await supabase
        .from('user_goals')
        .update({
          difficulty,
          difficulty_started_at: new Date().toISOString(),
          last_escalation_checkpoint: checkpoint,
        })
        .eq('user_id', user.id)
        .eq('goal_id', goalId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const decline = useMutation({
    mutationFn: async () => {
      if (!user) return;
      const { error } = await supabase
        .from('user_goals')
        .update({ last_escalation_checkpoint: checkpoint })
        .eq('user_id', user.id)
        .eq('goal_id', goalId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { accept, decline };
}
