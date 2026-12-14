import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  StatusBar,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { BannerAdSize } from 'react-native-google-mobile-ads';

import ExerciseMedia from '../../components/atoms/ExerciseMedia';
import {
  BannerAdComponent,
  AdLoadingOverlay,
} from '../../components/molecules/ads';
import CircularTimer from '../../components/workout/CircularTimer';
import WorkoutSettingsSheet from '../../components/workout/WorkoutSettingsSheet';
import QuitWorkoutDialog, {
  useQuitWorkout,
} from '../../components/workout/QuitWorkoutDialog';
import { useCountdown } from '../../components/workout/useCountdown';
import CoachAudio from '../../services/coach/CoachAudio';
import { CoachLines } from '../../services/coach/coachScript';
import { getWorkoutSettings } from '../../services/coach/workoutSettings';
import { getBannerUnitId } from '../../utils/adUnits';

const PRIMARY = '#0066FF';
const ADD_SECONDS = 20;

const formatTime = seconds => {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60)
    .toString()
    .padStart(2, '0');
  const secs = (s % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

const RestScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const { exercises, nextIndex } = route.params;
  const nextExercise = exercises[nextIndex];
  const nextIsTimed = nextExercise.type === 'time';

  const restSeconds = useRef(getWorkoutSettings().restSeconds).current;
  const [totalSeconds, setTotalSeconds] = useState(restSeconds);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const leavingRef = useRef(false);

  const quit = useQuitWorkout(navigation);
  const ringSize = Math.round(Math.min(width * 0.48, height * 0.24, 210));

  const goToNext = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    navigation.replace('Fit', {
      ...route.params,
      currentIndex: nextIndex,
      skipPrep: true,
    });
  }, [navigation, route.params, nextIndex]);

  // ── Rest start announcement ──────────────────────────────────────────
  useEffect(() => {
    CoachAudio.vibrate('rest');
    CoachAudio.say(
      CoachLines.rest(
        restSeconds,
        nextExercise,
        nextIndex + 1,
        exercises.length,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { remaining, addSeconds } = useCountdown(restSeconds, {
    running: !settingsOpen && !quit.visible,
    onTick: r => {
      if (r === 10 && totalSeconds >= 20) {
        CoachAudio.say(CoachLines.restTenLeft(nextExercise), {
          interrupt: true,
        });
      } else if (r > 0 && r <= 3) {
        CoachAudio.beep();
        CoachAudio.vibrate('tick');
        CoachAudio.say(CoachLines.count(r), { interrupt: true });
      }
    },
    onFinish: goToNext,
  });

  const handleAddTime = () => {
    addSeconds(ADD_SECONDS);
    setTotalSeconds(t => t + ADD_SECONDS);
    CoachAudio.vibrate('tick');
    CoachAudio.say(CoachLines.restExtended(ADD_SECONDS), { interrupt: true });
  };

  const handleSkip = () => {
    CoachAudio.stopVoice();
    goToNext();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />
      <AdLoadingOverlay visible={quit.isAdLoading} message="Loading..." />

      {/* ── Next exercise preview ── */}
      <View style={styles.top}>
        <ExerciseMedia exercise={nextExercise} style={styles.media} />

        <View style={styles.topBar}>
          <Pressable style={styles.iconButton} onPress={quit.open} hitSlop={6}>
            <Ionicons name="close" size={24} color="#1A1A1A" />
          </Pressable>
          <Pressable
            style={styles.iconButton}
            onPress={() => setSettingsOpen(true)}
            hitSlop={6}
          >
            <Ionicons name="musical-notes" size={20} color="#1A1A1A" />
          </Pressable>
        </View>
      </View>

      {/* ── Rest panel ── */}
      <View style={styles.panel}>
        <View style={styles.nextInfo}>
          <View style={styles.flex}>
            <Text style={styles.nextStep}>
              NEXT {nextIndex + 1}/{exercises.length}
            </Text>
            <Text style={styles.nextName} numberOfLines={2}>
              {nextExercise.name}
            </Text>
          </View>
          <View style={styles.nextValuePill}>
            <Feather
              name={nextIsTimed ? 'clock' : 'repeat'}
              size={14}
              color="#FFFFFF"
            />
            <Text style={styles.nextValue}>
              {nextIsTimed
                ? formatTime(nextExercise.value)
                : `x${nextExercise.value}`}
            </Text>
          </View>
        </View>

        <View style={styles.timerWrap}>
          <CircularTimer
            size={ringSize}
            strokeWidth={10}
            progress={remaining / totalSeconds}
            color="#FFFFFF"
            trackColor="rgba(255,255,255,0.22)"
          >
            <Text style={styles.restLabel}>REST</Text>
            <Text style={[styles.restTime, { fontSize: ringSize * 0.22 }]}>
              {formatTime(remaining)}
            </Text>
          </CircularTimer>

          <Pressable
            style={({ pressed }) => [
              styles.editRest,
              pressed && styles.pressed,
            ]}
            onPress={() => setSettingsOpen(true)}
          >
            <Feather name="sliders" size={14} color="#FFFFFF" />
            <Text style={styles.editRestText}>Edit rest time</Text>
          </Pressable>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            style={({ pressed }) => [styles.addTime, pressed && styles.pressed]}
            onPress={handleAddTime}
          >
            <Text style={styles.addTimeText}>+{ADD_SECONDS}s</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
            onPress={handleSkip}
          >
            <Text style={styles.skipText}>Skip</Text>
            <Feather name="chevron-right" size={20} color={PRIMARY} />
          </Pressable>
        </View>
      </View>

      {/* ── Banner ad (rest is a natural pause) ── */}
      <View style={[styles.adBar, { paddingBottom: insets.bottom }]}>
        <BannerAdComponent
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          unitId={getBannerUnitId('exercises', nextIndex)}
          containerStyle={styles.adInner}
        />
      </View>

      <WorkoutSettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <QuitWorkoutDialog
        visible={quit.visible}
        onResume={quit.close}
        onQuit={quit.confirmQuit}
        progressText={`${nextIndex} of ${exercises.length} exercises in`}
      />
    </SafeAreaView>
  );
};

export default RestScreen;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Top
  top: {
    flex: 0.9,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  media: {
    width: '82%',
    height: '78%',
  },
  topBar: {
    position: 'absolute',
    top: 6,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F3F7',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Panel
  panel: {
    flex: 1.25,
    backgroundColor: PRIMARY,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  nextInfo: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  nextStep: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  nextName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  nextValuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginLeft: 12,
  },
  nextValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginLeft: 6,
  },
  timerWrap: {
    alignItems: 'center',
  },
  restLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
  },
  restTime: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  editRest: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 14,
  },
  editRestText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  addTime: {
    flex: 0.47,
    backgroundColor: 'rgba(255,255,255,0.2)',
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addTimeText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  skip: {
    flex: 0.47,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipText: {
    color: PRIMARY,
    fontSize: 18,
    fontWeight: '800',
    marginRight: 2,
  },

  // Ad
  adBar: {
    backgroundColor: PRIMARY,
  },
  adInner: {
    backgroundColor: PRIMARY,
  },
});
