// src/utils/adUnits.js
//
// One place for every banner ad unit ID.
// - Development (__DEV__): always Google's test banner ID.
// - Production: rotates through the IDs of the given placement.

import { TestIds } from 'react-native-google-mobile-ads';

const RECIPE_BANNER_IDS = [
  'ca-app-pub-2888315269414105/2637642671',
  'ca-app-pub-2888315269414105/9861526576',
  'ca-app-pub-2888315269414105/7235363236',
  'ca-app-pub-2888315269414105/9501793290',
  'ca-app-pub-2888315269414105/6385315994',
  'ca-app-pub-2888315269414105/3759152656',
];

const PROD_BANNER_IDS = {
  recipes: RECIPE_BANNER_IDS,
  // TODO: create dedicated units in AdMob for better reporting and
  // replace these. Reusing the recipe units works fine meanwhile.
  workouts: RECIPE_BANNER_IDS,
  exercises: RECIPE_BANNER_IDS,
};

// ── Rewarded ad units ─────────────────────────────────────────────────────────
const PROD_REWARDED_IDS = {
  challenges: 'ca-app-pub-2888315269414105/2952125952',
  bodyFocus: 'ca-app-pub-2888315269414105/6616038798',
  // TODO: create a dedicated "Recipes" rewarded unit in AdMob and paste it
  // here. Until then the challenges unit is reused (works fine).
  recipes: 'ca-app-pub-2888315269414105/2952125952',
  // TODO: create a "Workout complete" rewarded unit and paste it here.
  // Until then the Body Focus unit is reused (works fine).
  workoutComplete: 'ca-app-pub-2888315269414105/6616038798',
};

export const getRewardedUnitId = placement => {
  if (__DEV__) {
    return TestIds.REWARDED;
  }
  return PROD_REWARDED_IDS[placement] || PROD_REWARDED_IDS.challenges;
};

// Items that need a rewarded ad: explicit `requiresReward: true` in the data,
// otherwise every 'advanced' item. Set `requiresReward: false` to opt one out.
export const requiresRewardedUnlock = item => {
  if (typeof item?.requiresReward === 'boolean') return item.requiresReward;
  return String(item?.difficulty || '').toLowerCase() === 'advanced';
};

export const getBannerUnitId = (placement, index = 0) => {
  if (__DEV__) {
    return TestIds.BANNER;
  }
  const ids = PROD_BANNER_IDS[placement] || RECIPE_BANNER_IDS;
  return ids[index % ids.length];
};

/**
 * Inserts an ad entry after every `every` items (never after the last item).
 * Returns: [{ type: 'item', item, index }, { type: 'ad', id, adIndex }, ...]
 */
export const withInFeedAds = (list, every = 3, idPrefix = 'ad') => {
  const result = [];
  let adIndex = 0;

  list.forEach((item, index) => {
    result.push({ type: 'item', item, index });

    const isEndOfGroup = (index + 1) % every === 0;
    const isLast = index === list.length - 1;
    if (isEndOfGroup && !isLast) {
      result.push({ type: 'ad', id: `${idPrefix}-${adIndex}`, adIndex });
      adIndex += 1;
    }
  });

  return result;
};
