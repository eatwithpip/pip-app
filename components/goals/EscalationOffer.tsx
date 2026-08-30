import { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Tag from '@/components/ui/Tag';
import Text from '@/components/ui/Text';
import { DIFFICULTY_OPTIONS, type ExperienceLevel } from '@/constants/difficulty';
import { type Objective } from '@/constants/goals';
import { GOAL_WINDOW_WEEKS } from '@/constants/goalWindow';
import { C } from '@/constants/palette';

interface EscalationOfferProps {
  consistentWeeks: number;
  goalTheme: string;
  currentWeek: number;
  nextTiers: Objective[];
  onAccept: (level: ExperienceLevel) => void;
  onDecline: () => void;
  pending?: boolean;
}

function levelFor(objective: Objective): ExperienceLevel | undefined {
  return DIFFICULTY_OPTIONS.find(d => d.objectiveDifficulty === objective.difficultyLevel)?.id;
}

export default function EscalationOffer({
  consistentWeeks,
  goalTheme,
  currentWeek,
  nextTiers,
  onAccept,
  onDecline,
  pending = false,
}: EscalationOfferProps) {
  const [confirming, setConfirming] = useState<Objective | null>(null);
  const confirmingLevel = confirming ? levelFor(confirming) : undefined;

  return (
    <View style={styles.container}>
      <Text style={styles.headline}>You've smashed this for {consistentWeeks} weeks 🎉</Text>
      <Text style={styles.subheading}>Ready for a bigger challenge?</Text>

      <View style={styles.options}>
        {nextTiers.map(objective => {
          const level = levelFor(objective);
          if (!level) return null;
          return (
            <TouchableOpacity
              key={level}
              style={styles.option}
              onPress={() => setConfirming(objective)}
              disabled={pending}
              activeOpacity={0.75}
            >
              <Tag label={objective.difficultyLevel} variant="outlined" />
              <Text style={styles.optionText}>{objective.text}</Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity onPress={onDecline} disabled={pending} hitSlop={8} style={styles.decline}>
          <Text style={styles.declineText}>No thanks, keep my current objective</Text>
        </TouchableOpacity>
      </View>

      {confirming && (
        <Modal visible title="Update your objective?" onClose={() => setConfirming(null)}>
          <Text style={styles.confirmText}>
            Are you sure you would like to update your objective to{' '}
            <Text style={styles.confirmTextBold}>{confirming.text}</Text>?
          </Text>
          <Text style={styles.confirmSubtext}>
            You will still be on week {currentWeek} of {GOAL_WINDOW_WEEKS} working toward your{' '}
            {goalTheme}.
          </Text>

          <View style={styles.confirmActions}>
            <Button
              label="Yes, update Objective"
              variant="brand"
              disabled={pending || !confirmingLevel}
              onPress={() => {
                if (!confirmingLevel) return;
                onAccept(confirmingLevel);
                setConfirming(null);
              }}
            />
            <Button
              label="No, keep current objective"
              variant="outline"
              disabled={pending}
              onPress={() => {
                onDecline();
                setConfirming(null);
              }}
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: C.sunshade,
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  headline: {
    fontSize: 24,
    fontWeight: '700',
    color: C.text,
  },
  subheading: {
    fontSize: 18,
    color: C.doveGrey,
    marginBottom: 8,
  },
  options: {
    gap: 10,
  },
  option: {
    backgroundColor: C.bg,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  optionText: {
    fontSize: 18,
    color: C.text,
    lineHeight: 20,
  },
  decline: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  declineText: {
    fontSize: 18,
    color: C.doveGrey,
    textDecorationLine: 'underline',
  },
  confirmText: {
    fontSize: 16,
    color: C.text,
    lineHeight: 22,
  },
  confirmTextBold: {
    fontSize: 16,
    fontWeight: '700',
    color: C.text,
  },
  confirmSubtext: {
    fontSize: 13,
    color: C.doveGrey,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 20,
  },
  confirmActions: {
    gap: 10,
  },
});
