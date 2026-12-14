import React, {
  useState,
  useContext,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  StatusBar,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { FitnessItems } from '../../context/Context';
import ExerciseMedia from '../../components/atoms/ExerciseMedia';
import { AdLoadingOverlay } from '../../components/molecules/ads';
import CircularTimer from '../../components/workout/CircularTimer';
import WorkoutSettingsSheet from '../../components/workout/WorkoutSettingsSheet';
import QuitWorkoutDialog, {
  useQuitWorkout,
} from '../../components/workout/QuitWorkoutDialog';
import { useCountdown } from '../../components/workout/useCountdown';
import CoachAudio from '../../services/coach/CoachAudio';
import { CoachLines } from '../../services/coach/coachScript';
import {
  getWorkoutSettings,
  isWorkoutSettingsLoaded,
  loadWorkoutSettings,
} from '../../services/coach/workoutSettings';

const PRIMARY = '#0066FF';

const formatTime = seconds => {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60)
    .toString()
    .padStart(2, '0');
  const secs = (s % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

const targetLabel = exercise =>
  exercise.type === 'time' ? formatTime(exercise.value) : `x${exercise.value}`;

// ── Segmented progress bar (one segment per exercise) ────────────────────────
const SegmentBar = ({ total, current }) => (
  <View style={styles.segments}>
    {Array.from({ length: total }, (_, i) => (
      <View
        key={i}
        style={[
          styles.segment,
          i < current && styles.segmentDone,
          i === current && styles.segmentActive,
        ]}
      />
    ))}
  </View>
);

// ── Wait for saved settings (prep time, sounds) before starting ─────────────
const FitScreen = () => {
  const [ready, setReady] = useState(isWorkoutSettingsLoaded());

  useEffect(() => {
    if (!ready) loadWorkoutSettings().then(() => setReady(true));
  }, [ready]);

  if (!ready) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }
  return <FitSession />;
};

// ── Session ──────────────────────────────────────────────────────────────────
const FitSession = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const {
    exercises,
    workoutId,
    workoutName,
    isChallenge,
    durationDays,
    currentDay,
    currentIndex = 0,
    skipPrep,
  } = route.params;

  const current = exercises[currentIndex];
  const nextExercise = exercises[currentIndex + 1];
  const isLast = currentIndex + 1 >= exercises.length;
  const isTimed = current.type === 'time';

  const {
    completed,
    setCompleted,
    sessionMinutes,
    setSessionMinutes,
    sessionCalories,
    setSessionCalories,
  } = useContext(FitnessItems);

  const [phase, setPhase] = useState(
    currentIndex === 0 && !skipPrep ? 'prep' : 'active',
  );
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const prepSeconds = useRef(getWorkoutSettings().prepSeconds).current;
  const leavingRef = useRef(false);
  const activeStartRef = useRef(null);

  const quit = useQuitWorkout(navigation);
  const blocked = settingsOpen || quit.visible; // freeze timers behind modals

  const ringSize = Math.round(Math.min(width * 0.46, height * 0.23, 200));

  // ── Start music once per workout (no-op if already playing) ──────────
  useEffect(() => {
    CoachAudio.startSession();
  }, []);

  // ── Announce each phase ──────────────────────────────────────────────
  useEffect(() => {
    if (phase === 'prep') {
      CoachAudio.vibrate('tick');
      CoachAudio.say(CoachLines.getReady(current, currentIndex === 0), {
        interrupt: true,
      });
    } else {
      activeStartRef.current = Date.now();
      CoachAudio.whistle();
      CoachAudio.vibrate('start');
      CoachAudio.say(CoachLines.start(current), { interrupt: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // ── Leave this exercise (done or skipped) ────────────────────────────
  const finishExercise = useCallback(
    markComplete => {
      if (leavingRef.current) return;
      leavingRef.current = true;

      const elapsedMin = activeStartRef.current
        ? (Date.now() - activeStartRef.current) / 60000
        : 0;
      setSessionMinutes(sessionMinutes + elapsedMin);

      if (markComplete) {
        if (!completed.includes(current.name)) {
          setCompleted([...completed, current.name]);
        }
        setSessionCalories(sessionCalories + (current.calories || 6));
        CoachAudio.whistle();
        CoachAudio.vibrate('end');
      } else {
        CoachAudio.stopVoice();
      }

      if (isLast) {
        navigation.replace('WorkoutComplete', {
          workoutId,
          workoutName,
          isChallenge,
          durationDays,
          currentDay,
        });
      } else {
        navigation.replace('Rest', {
          ...route.params,
          nextIndex: currentIndex + 1,
        });
      }
    },
    [
      completed,
      current,
      currentIndex,
      isLast,
      sessionMinutes,
      sessionCalories,
      workoutId,
      workoutName,
      isChallenge,
      durationDays,
      currentDay,
      navigation,
      route.params,
      setCompleted,
      setSessionMinutes,
      setSessionCalories,
    ],
  );

  // ── Prep countdown ───────────────────────────────────────────────────
  const prep = useCountdown(phase === 'prep' ? prepSeconds : -1, {
    running: phase === 'prep' && !blocked,
    onTick: r => {
      if (r > 0 && r <= 3) {
        CoachAudio.beep();
        CoachAudio.vibrate('tick');
        CoachAudio.say(CoachLines.count(r), { interrupt: true });
      }
    },
    onFinish: () => setPhase('active'),
  });

  // ── Exercise countdown (timed exercises only) ────────────────────────
  const timer = useCountdown(isTimed ? current.value : -1, {
    running: phase === 'active' && isTimed && !paused && !blocked,
    onTick: r => {
      const half = Math.floor(current.value / 2);
      if (current.value >= 20 && r === half) {
        CoachAudio.say(CoachLines.halfway());
      } else if (r > 0 && r <= 3) {
        CoachAudio.beep();
        CoachAudio.vibrate('tick');
        CoachAudio.say(CoachLines.count(r), { interrupt: true });
      }
    },
    onFinish: () => finishExercise(true),
  });

  // ── Controls ─────────────────────────────────────────────────────────
  const togglePause = () => {
    const nextPaused = !paused;
    setPaused(nextPaused);
    CoachAudio.vibrate('tick');
    CoachAudio.say(nextPaused ? CoachLines.paused() : CoachLines.resumed(), {
      interrupt: true,
    });
  };

  const goToPrevious = () => {
    if (currentIndex === 0 || leavingRef.current) return;
    leavingRef.current = true;
    CoachAudio.stopVoice();
    navigation.replace('Fit', {
      ...route.params,
      currentIndex: currentIndex - 1,
      skipPrep: true,
    });
  };

  // ── Render ───────────────────────────────────────────────────────────
  const renderPrep = () => (
    <View style={styles.panelBody}>
      <Text style={styles.eyebrow}>GET READY</Text>
      <Text style={styles.exerciseName} numberOfLines={2}>
        {current.name}
      </Text>
      <View style={styles.targetChip}>
        <Feather
          name={isTimed ? 'clock' : 'repeat'}
          size={14}
          color={PRIMARY}
        />
        <Text style={styles.targetChipText}>{targetLabel(current)}</Text>
      </View>

      <View style={styles.timerRow}>
        <CircularTimer
          size={ringSize}
          strokeWidth={10}
          progress={prep.remaining / prepSeconds}
        >
          <Text style={[styles.bigNumber, { fontSize: ringSize * 0.32 }]}>
            {Math.max(prep.remaining, 0)}
          </Text>
          <Text style={styles.ringCaption}>seconds</Text>
        </CircularTimer>
      </View>

      <Pressable
        style={({ pressed }) => [styles.startNow, pressed && styles.pressed]}
        onPress={() => setPhase('active')}
      >
        <Text style={styles.startNowText}>Start now</Text>
        <Feather name="chevron-right" size={20} color={PRIMARY} />
      </Pressable>
    </View>
  );

  const renderActive = () => (
    <View style={styles.panelBody}>
      <Text style={styles.exerciseName} numberOfLines={2}>
        {current.name}
      </Text>

      <View style={styles.timerRow}>
        {isTimed ? (
          <CircularTimer
            size={ringSize}
            strokeWidth={10}
            progress={timer.remaining / current.value}
            color={paused ? '#B0B3BA' : PRIMARY}
          >
            <Text style={[styles.bigTime, { fontSize: ringSize * 0.22 }]}>
              {formatTime(timer.remaining)}
            </Text>
            <Text style={styles.ringCaption}>
              {paused ? 'paused' : `of ${formatTime(current.value)}`}
            </Text>
          </CircularTimer>
        ) : (
          <View style={[styles.repsBox, { height: ringSize }]}>
            <Text style={[styles.repsValue, { fontSize: ringSize * 0.42 }]}>
              x{current.value}
            </Text>
            <Text style={styles.ringCaption}>reps</Text>
          </View>
        )}
      </View>

      <View style={styles.controlsRow}>
        <Pressable
          onPress={goToPrevious}
          style={[styles.navButton, currentIndex === 0 && styles.disabled]}
          disabled={currentIndex === 0}
          hitSlop={6}
        >
          <Ionicons name="play-skip-back" size={22} color="#1A1A1A" />
        </Pressable>

        {isTimed ? (
          <Pressable
            style={({ pressed }) => [
              styles.mainPill,
              pressed && styles.pressed,
            ]}
            onPress={togglePause}
          >
            <Ionicons
              name={paused ? 'play' : 'pause'}
              size={30}
              color="#FFFFFF"
            />
          </Pressable>
        ) : (
          <Pressable
            style={({ pressed }) => [
              styles.mainPill,
              pressed && styles.pressed,
            ]}
            onPress={() => finishExercise(true)}
          >
            <Feather name="check" size={24} color="#FFFFFF" />
            <Text style={styles.mainPillText}>DONE</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => finishExercise(false)}
          style={styles.navButton}
          hitSlop={6}
        >
          <Ionicons name="play-skip-forward" size={22} color="#1A1A1A" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />
      <AdLoadingOverlay visible={quit.isAdLoading} message="Loading..." />

      {/* ── Header ── */}
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={quit.open} hitSlop={6}>
          <Ionicons name="close" size={24} color="#1A1A1A" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerStep}>
            Exercise {currentIndex + 1} of {exercises.length}
          </Text>
          <Text style={styles.headerName} numberOfLines={1}>
            {workoutName}
            {isChallenge ? ` · Day ${currentDay}` : ''}
          </Text>
        </View>
        <Pressable
          style={styles.iconButton}
          onPress={() => setSettingsOpen(true)}
          hitSlop={6}
        >
          <Ionicons name="musical-notes" size={20} color="#1A1A1A" />
        </Pressable>
      </View>

      <SegmentBar total={exercises.length} current={currentIndex} />

      {/* ── Exercise demo ── */}
      <View style={styles.mediaCard}>
        <ExerciseMedia exercise={current} style={styles.media} />
        <View style={styles.mediaChips}>
          <View style={styles.chip}>
            <Feather name="zap" size={12} color="#FF9800" />
            <Text style={styles.chipText}>{current.calories || 6} kcal</Text>
          </View>
        </View>
      </View>

      {/* ── Bottom panel ── */}
      <View style={[styles.panel, { paddingBottom: insets.bottom + 14 }]}>
        {phase === 'prep' ? renderPrep() : renderActive()}

        <View style={styles.upNext}>
          {nextExercise ? (
            <>
              <Text style={styles.upNextLabel}>UP NEXT</Text>
              <Text style={styles.upNextName} numberOfLines={1}>
                {nextExercise.name}
              </Text>
              <Text style={styles.upNextValue}>
                {targetLabel(nextExercise)}
              </Text>
            </>
          ) : (
            <Text style={styles.upNextLabel}>
              LAST EXERCISE – FINISH STRONG!
            </Text>
          )}
        </View>
      </View>

      <WorkoutSettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <QuitWorkoutDialog
        visible={quit.visible}
        onResume={quit.close}
        onQuit={quit.confirmQuit}
        progressText={`on exercise ${currentIndex + 1} of ${exercises.length}`}
      />
    </SafeAreaView>
  );
};

export default FitScreen;

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F6FA',
  },
  container: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.85 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 12,
  },
  headerStep: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerName: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  segments: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDE2EA',
    marginHorizontal: 2,
  },
  segmentDone: { backgroundColor: PRIMARY },
  segmentActive: { backgroundColor: '#8DB8FF' },

  // Media
  mediaCard: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  media: {
    width: '100%',
    height: '100%',
  },
  mediaChips: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E68900',
    marginLeft: 4,
  },

  // Panel
  panel: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 20,
    paddingHorizontal: 20,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  panelBody: {
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '800',
    color: PRIMARY,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  exerciseName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  targetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EAF2FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginTop: 8,
  },
  targetChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY,
    marginLeft: 6,
  },
  timerRow: {
    marginVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigNumber: {
    fontWeight: '800',
    color: '#1A1A1A',
  },
  bigTime: {
    fontWeight: '800',
    color: '#1A1A1A',
    fontVariant: ['tabular-nums'],
  },
  ringCaption: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  repsBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  repsValue: {
    fontWeight: '800',
    color: '#1A1A1A',
  },
  startNow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 24,
    paddingHorizontal: 22,
    height: 46,
  },
  startNowText: {
    fontSize: 16,
    fontWeight: '700',
    color: PRIMARY,
    marginRight: 4,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 340,
  },
  navButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#F1F3F7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainPill: {
    flexDirection: 'row',
    width: 140,
    height: 62,
    borderRadius: 31,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  mainPillText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginLeft: 6,
  },

  // Up next
  upNext: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
  },
  upNextLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#8E8E93',
    letterSpacing: 1,
  },
  upNextName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  upNextValue: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY,
    marginLeft: 8,
  },
});
