// src/common/hooks/useRewardedUnlock.js
//
// Rewarded-ad unlocks for advanced challenges / workouts.
// - showRewardedAd(placement) loads + shows one rewarded ad and resolves with
//   'earned' | 'dismissed' | 'unavailable'.
// - Unlocks are saved in AsyncStorage and last UNLOCK_HOURS.

import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  RewardedAd,
  RewardedAdEventType,
  AdEventType,
} from 'react-native-google-mobile-ads';
import { getRewardedUnitId } from '../../utils/adUnits';
import { AdConfig } from '../../utils/AdConfig';

const STORAGE_KEY = '@rewarded_unlocks';
const UNLOCK_HOURS = 24;
const LOAD_TIMEOUT_MS = 12000;

// Shared across every screen using the hook
let unlockCache = null; // { [itemId]: expiryTimestamp }
const listeners = new Set();

const notify = () => listeners.forEach(fn => fn({ ...unlockCache }));

const loadUnlocks = async () => {
  if (unlockCache) return unlockCache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    // Drop expired entries
    unlockCache = Object.fromEntries(
      Object.entries(parsed).filter(([, expiry]) => expiry > now),
    );
  } catch (e) {
    unlockCache = {};
  }
  return unlockCache;
};

const saveUnlocks = async () => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(unlockCache));
  } catch (e) {
    // Non-fatal: the unlock still works for this session
  }
};

/**
 * Loads and shows a rewarded ad.
 * onLoaded is called right before the ad is shown (hide your loader there).
 */
export const showRewardedAd = (placement, { onLoaded } = {}) =>
  new Promise(resolve => {
    const ad = RewardedAd.createForAdRequest(
      getRewardedUnitId(placement),
      AdConfig?.AD_REQUEST_CONFIG,
    );

    let earned = false;
    let settled = false;
    const unsubscribers = [];

    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      unsubscribers.forEach(unsub => unsub());
      resolve(result);
    };

    // No fill / slow network → don't keep the user waiting forever
    const timeout = setTimeout(() => finish('unavailable'), LOAD_TIMEOUT_MS);

    unsubscribers.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        clearTimeout(timeout);
        onLoaded?.();
        ad.show().catch(() => finish('unavailable'));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        finish(earned ? 'earned' : 'dismissed');
      }),
      ad.addAdEventListener(AdEventType.ERROR, () => {
        finish(earned ? 'earned' : 'unavailable');
      }),
    );

    ad.load();
  });

export const useRewardedUnlock = () => {
  const [unlocks, setUnlocks] = useState(unlockCache || {});

  useEffect(() => {
    let mounted = true;
    listeners.add(setUnlocks);
    loadUnlocks().then(data => mounted && setUnlocks({ ...data }));
    return () => {
      mounted = false;
      listeners.delete(setUnlocks);
    };
  }, []);

  const isUnlocked = useCallback(
    id => (unlocks[id] || 0) > Date.now(),
    [unlocks],
  );

  const unlock = useCallback(async id => {
    await loadUnlocks();
    unlockCache[id] = Date.now() + UNLOCK_HOURS * 60 * 60 * 1000;
    notify();
    await saveUnlocks();
  }, []);

  return { isUnlocked, unlock, showRewardedAd };
};

export default useRewardedUnlock;
