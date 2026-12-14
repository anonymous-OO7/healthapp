import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  StatusBar,
  TextInput,
  ScrollView,
  Share,
  Alert,
  BackHandler,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';

import { FitnessItems } from '../../context/Context';
import challenges from '../../assets/data/challenges';
import bodyTypes from '../../assets/data/bodyTypes';
import RewardedUnlockModal from '../../components/molecules/ads/RewardedUnlockModal';
import { useRewardedUnlock } from '../../common/hooks/useRewardedUnlock';
import { requiresRewardedUnlock } from '../../utils/adUnits';
import CoachAudio from '../../services/coach/CoachAudio';
import { CoachLines } from '../../services/coach/coachScript';

const PRIMARY = '#0066FF';

const FEELINGS = [
  { key: 'too_hard', emoji: '😫', label: 'Too hard' },
  { key: 'just_right', emoji: '😀', label: 'Just right' },
  { key: 'too_easy', emoji: '😌', label: 'Too easy' },
];

const CONFETTI_COLORS = [
  '#FF4081',
  '#FFEB3B',
  '#FF9800',
  '#4CAF50',
  '#00E5FF',
  '#E040FB',
];

// Advanced items that the bonus reward unlocks
const ADVANCED_IDS = [...challenges, ...bodyTypes]
  .filter(requiresRewardedUnlock)
  .map(item => item.id);

const formatTime = mins => {
  const totalSeconds = Math.round((mins || 0) * 60);
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const WorkoutCompleteScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { workoutId, workoutName, isChallenge, durationDays, currentDay } =
    route.params;

  const {
    sessionMinutes,
    sessionCalories,
    completed,
    completeWorkout,
    completeChallengeDay,
    weight: savedWeight,
  } = useContext(FitnessItems);

  const [feeling, setFeeling] = useState('just_right');
  const [weight, setWeight] = useState(savedWeight ? String(savedWeight) : '');
  const [unit, setUnit] = useState('KG');
  const [saving, setSaving] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const [rewardLoading, setRewardLoading] = useState(false);
  const savedRef = useRef(false);

  const { isUnlocked, unlock, showRewardedAd } = useRewardedUnlock();
  const hasLockedContent = ADVANCED_IDS.some(id => !isUnlocked(id));

  const exerciseCount = completed.length;
  const calories = sessionCalories || 0;

  // Random confetti once, not on every render
  const confetti = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        id: i,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 70}%`,
        rotate: `${Math.random() * 360}deg`,
      })),
    [],
  );

  // ── Celebrate: chime, vibration, coach, music fade-out ───────────────
  useEffect(() => {
    CoachAudio.endSession({ fade: true });
    CoachAudio.finishChime();
    CoachAudio.vibrate('complete');
    CoachAudio.say(CoachLines.complete(exerciseCount, calories), {
      interrupt: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Save progress once ───────────────────────────────────────────────
  const saveWorkout = async () => {
    if (savedRef.current) return;
    savedRef.current = true;
    const weightValue = parseFloat(String(weight).replace(',', '.'));
    await completeWorkout({
      name: workoutName,
      bodyType: workoutId,
      duration: Math.ceil(sessionMinutes || 0),
      calories: Math.ceil(calories),
      exerciseCount,
      exercises: completed,
      feeling,
      weight: Number.isFinite(weightValue) ? weightValue : null,
      weightUnit: unit,
    });
    if (isChallenge) {
      await completeChallengeDay(workoutId, currentDay, durationDays);
    }
  };

  const goHome = () => {
    CoachAudio.stopVoice();
    navigation.navigate('DashBoard');
  };

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveWorkout();
    } finally {
      setSaving(false);
    }
    // Opt-in bonus (AdMob policy: rewarded ads must be the user's choice)
    if (hasLockedContent) setShowOffer(true);
    else goHome();
  };

  // Android back = finish (never lose a completed workout)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleFinish();
      return true;
    });
    return () => sub.remove();
  });

  const handleWatchReward = async () => {
    setShowOffer(false);
    setRewardLoading(true);
    const result = await showRewardedAd('workoutComplete', {
      onLoaded: () => setRewardLoading(false),
    });
    setRewardLoading(false);

    if (result === 'earned') {
      for (const id of ADVANCED_IDS) {
        // eslint-disable-next-line no-await-in-loop
        await unlock(id);
      }
      Alert.alert(
        'Unlocked! 🎉',
        'All advanced workouts and challenges are open for the next 24 hours.',
        [{ text: 'Great', onPress: goHome }],
      );
    } else {
      goHome();
    }
  };

  const handleShare = () => {
    Share.share({
      message: `I just finished "${workoutName}" 💪 ${exerciseCount} exercises, ${Math.round(
        calories,
      )} kcal in ${formatTime(sessionMinutes)}.`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          {/* ── Hero ── */}
          <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
            {confetti.map(c => (
              <View
                key={c.id}
                style={[
                  styles.confetti,
                  {
                    backgroundColor: c.color,
                    left: c.left,
                    top: c.top,
                    transform: [{ rotate: c.rotate }],
                  },
                ]}
              />
            ))}

            <View style={styles.heroBar}>
              <Pressable
                style={styles.heroIcon}
                onPress={handleFinish}
                hitSlop={6}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
              <Pressable
                style={styles.heroIcon}
                onPress={handleShare}
                hitSlop={6}
              >
                <Feather name="share-2" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.trophy}>
              <Ionicons name="trophy" size={44} color="#FFC107" />
            </View>
            <Text style={styles.heroTitle}>Workout complete!</Text>
            <Text style={styles.heroSub} numberOfLines={2}>
              {workoutName}
              {isChallenge ? ` · Day ${currentDay} of ${durationDays}` : ''}
            </Text>
          </View>

          {/* ── Stats ── */}
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <View style={[styles.statIcon, { backgroundColor: '#E8F5E9' }]}>
                <Feather name="activity" size={18} color="#4CAF50" />
              </View>
              <Text style={styles.statValue}>{exerciseCount}</Text>
              <Text style={styles.statLabel}>Exercises</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <View style={[styles.statIcon, { backgroundColor: '#FFF3E0' }]}>
                <Feather name="zap" size={18} color="#FF9800" />
              </View>
              <Text style={styles.statValue}>{Math.round(calories)}</Text>
              <Text style={styles.statLabel}>Kcal</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <View style={[styles.statIcon, { backgroundColor: '#E3F2FD' }]}>
                <Feather name="clock" size={18} color={PRIMARY} />
              </View>
              <Text style={styles.statValue}>{formatTime(sessionMinutes)}</Text>
              <Text style={styles.statLabel}>Time</Text>
            </View>
          </View>

          {/* ── Challenge progress ── */}
          {isChallenge && durationDays > 0 && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Challenge progress</Text>
                <Text style={styles.cardHint}>
                  Day {currentDay}/{durationDays}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(
                        (currentDay / durationDays) * 100,
                        100,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>
          )}

          {/* ── Feedback ── */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>How did it feel?</Text>
            <Text style={styles.cardHint}>
              Your feedback helps us suggest the right workouts.
            </Text>
            <View style={styles.feelingRow}>
              {FEELINGS.map(f => {
                const selected = feeling === f.key;
                return (
                  <Pressable
                    key={f.key}
                    style={[styles.feeling, selected && styles.feelingSelected]}
                    onPress={() => setFeeling(f.key)}
                  >
                    <Text style={styles.feelingEmoji}>{f.emoji}</Text>
                    <Text
                      style={[
                        styles.feelingText,
                        selected && styles.feelingTextSelected,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ── Weight ── */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Today's weight</Text>
              <Text style={styles.cardHint}>Optional</Text>
            </View>
            <View style={styles.weightRow}>
              <TextInput
                style={styles.weightInput}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
                placeholder="0.0"
                placeholderTextColor="#C4C4C4"
                maxLength={6}
              />
              <Text style={styles.weightUnit}>{unit.toLowerCase()}</Text>
              <View style={styles.unitToggle}>
                {['KG', 'LB'].map(u => (
                  <Pressable
                    key={u}
                    style={[styles.unitBtn, unit === u && styles.unitBtnActive]}
                    onPress={() => setUnit(u)}
                  >
                    <Text
                      style={[
                        styles.unitBtnText,
                        unit === u && styles.unitBtnTextActive,
                      ]}
                    >
                      {u}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* ── Finish ── */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <Pressable
            style={({ pressed }) => [
              styles.finishBtn,
              pressed && styles.pressed,
            ]}
            onPress={handleFinish}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.finishText}>Finish</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* ── Opt-in rewarded bonus ── */}
      <RewardedUnlockModal
        visible={showOffer}
        eyebrow="Bonus reward"
        itemName="Unlock all advanced workouts"
        description="Watch a short video ad to unlock every advanced workout and challenge for 24 hours."
        cancelLabel="No thanks"
        onWatch={handleWatchReward}
        onClose={() => {
          setShowOffer(false);
          goHome();
        }}
      />

      {rewardLoading && (
        <View style={styles.loaderOverlay}>
          <View style={styles.loaderCard}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={styles.loaderText}>Loading ad...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

export default WorkoutCompleteScreen;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  container: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  scroll: {
    paddingBottom: 24,
  },

  // Hero
  hero: {
    backgroundColor: PRIMARY,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 64,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  confetti: {
    position: 'absolute',
    width: 7,
    height: 14,
    borderRadius: 2,
    opacity: 0.9,
  },
  heroBar: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trophy: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  heroSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 15,
    marginTop: 6,
    textAlign: 'center',
  },

  // Stats
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: -40,
    borderRadius: 20,
    paddingVertical: 18,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: '#E6E6E6',
    marginVertical: 6,
  },

  // Cards
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 14,
    borderRadius: 20,
    padding: 18,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  cardHint: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EEF2F8',
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },

  // Feeling
  feelingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  feeling: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#EEF0F4',
    backgroundColor: '#FAFBFC',
  },
  feelingSelected: {
    borderColor: PRIMARY,
    backgroundColor: '#EAF2FF',
  },
  feelingEmoji: {
    fontSize: 30,
  },
  feelingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 6,
  },
  feelingTextSelected: {
    color: PRIMARY,
  },

  // Weight
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  weightInput: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1A1A',
    padding: 0,
    minWidth: 70,
  },
  weightUnit: {
    flex: 1,
    fontSize: 16,
    color: '#8E8E93',
    marginLeft: 6,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F7',
    borderRadius: 12,
    padding: 3,
  },
  unitBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  unitBtnActive: {
    backgroundColor: PRIMARY,
  },
  unitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B6B70',
  },
  unitBtnTextActive: {
    color: '#FFFFFF',
  },

  // Bottom
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: '#F4F6FA',
  },
  finishBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finishText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },

  // Reward loader (plain View so the full-screen ad can open)
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
    elevation: 20,
  },
  loaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 12,
    fontSize: 15,
    color: '#333333',
  },
});
