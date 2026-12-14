// src/components/workout/QuitWorkoutDialog.js
//
// "Quit workout?" sheet + hook that handles the Android back button,
// stops the coach and shows the interstitial (your existing logic) on quit.

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  StyleSheet,
  BackHandler,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import { useInterstitialAd } from '../../common/hooks/useInterstitialAd';
import CoachAudio from '../../services/coach/CoachAudio';

export const useQuitWorkout = navigation => {
  const [visible, setVisible] = useState(false);
  const { isLoading: isAdLoading, showAdThenNavigate } = useInterstitialAd();

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const confirmQuit = useCallback(() => {
    setVisible(false);
    CoachAudio.stopVoice();
    CoachAudio.endSession({ fade: false });
    showAdThenNavigate(() => navigation.goBack());
  }, [navigation, showAdThenNavigate]);

  // Hardware back → ask first instead of leaving mid-workout
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setVisible(v => !v);
      return true;
    });
    return () => sub.remove();
  }, []);

  // Disable the iOS swipe-back gesture during a workout
  useEffect(() => {
    navigation.setOptions?.({ gestureEnabled: false });
  }, [navigation]);

  return { visible, open, close, confirmQuit, isAdLoading };
};

const QuitWorkoutDialog = ({ visible, onResume, onQuit, progressText }) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    statusBarTranslucent
    onRequestClose={onResume}
  >
    <Pressable style={styles.overlay} onPress={onResume}>
      <Pressable style={styles.card} onPress={() => {}}>
        <View style={styles.iconWrap}>
          <Feather name="pause-circle" size={30} color="#0066FF" />
        </View>
        <Text style={styles.title}>Quit this workout?</Text>
        <Text style={styles.body}>
          {progressText
            ? `You're ${progressText}. Your progress for this session won't be saved.`
            : "Your progress for this session won't be saved."}
        </Text>

        <Pressable
          style={({ pressed }) => [styles.resume, pressed && styles.pressed]}
          onPress={onResume}
        >
          <Text style={styles.resumeText}>Keep going</Text>
        </Pressable>
        <Pressable style={styles.quit} onPress={onQuit} hitSlop={8}>
          <Text style={styles.quitText}>Quit workout</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  </Modal>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    paddingBottom: 12,
    alignItems: 'center',
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#EAF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B70',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 22,
  },
  resume: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0066FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  resumeText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  quit: {
    paddingVertical: 14,
  },
  quitText: {
    color: '#E53935',
    fontSize: 15,
    fontWeight: '600',
  },
});

export default QuitWorkoutDialog;
