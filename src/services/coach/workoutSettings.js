// src/services/coach/workoutSettings.js
//
// Workout preferences (music, voice coach, effects, timers), saved on the
// device and shared by every screen through a tiny store.

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MUSIC_TRACKS } from './musicTracks';

const STORAGE_KEY = '@workout_settings_v1';

export const DEFAULT_WORKOUT_SETTINGS = {
  musicEnabled: true,
  trackId: MUSIC_TRACKS[0].id,
  volume: 0.5, // 0 – 1
  repeatMode: 'all', // 'all' = play next track, 'one' = loop current
  voiceEnabled: true, // spoken coach
  effectsEnabled: true, // whistle, beeps, chime
  vibrationEnabled: true,
  restSeconds: 25,
  prepSeconds: 15,
};

export const LIMITS = {
  restSeconds: { min: 10, max: 120, step: 5 },
  prepSeconds: { min: 5, max: 30, step: 5 },
};

let state = { ...DEFAULT_WORKOUT_SETTINGS };
let loaded = false;
let loadingPromise = null;
let saveTimer = null;
const listeners = new Set();

const notify = () => listeners.forEach(fn => fn(state));

export const isWorkoutSettingsLoaded = () => loaded;
export const getWorkoutSettings = () => state;

export const loadWorkoutSettings = () => {
  if (loaded) return Promise.resolve(state);
  if (!loadingPromise) {
    loadingPromise = AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        if (raw) state = { ...DEFAULT_WORKOUT_SETTINGS, ...JSON.parse(raw) };
      })
      .catch(() => {})
      .finally(() => {
        loaded = true;
        notify();
      })
      .then(() => state);
  }
  return loadingPromise;
};

export const updateWorkoutSettings = patch => {
  state = { ...state, ...patch };
  notify();
  // Debounced save – the volume slider can fire many updates per second
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, 400);
};

export const subscribeWorkoutSettings = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** React hook: [settings, update] */
export const useWorkoutSettings = () => {
  const [settings, setSettings] = useState(state);
  useEffect(() => {
    const unsubscribe = subscribeWorkoutSettings(setSettings);
    loadWorkoutSettings().then(() => setSettings(state));
    return unsubscribe;
  }, []);
  return [settings, updateWorkoutSettings];
};
