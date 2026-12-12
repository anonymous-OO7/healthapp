// src/common/hooks/useFrequencyInterstitial.js
//
// Wraps useInterstitialAd so the ad is shown only on every Nth tap
// instead of every tap. Other taps navigate immediately.
//
// The counter lives at module level, so it is shared by every screen that
// uses the same `counterKey` (e.g. tapping a challenge on Home and a workout
// on Home count towards the same "every 3 taps").

import { useCallback } from 'react';
import { useInterstitialAd } from './useInterstitialAd';

const counters = {};

export const useFrequencyInterstitial = ({
  every = 3,
  counterKey = 'default',
} = {}) => {
  const { isLoading, showAdThenNavigate } = useInterstitialAd();

  const navigateWithAd = useCallback(
    navigateFn => {
      counters[counterKey] = (counters[counterKey] || 0) + 1;

      if (counters[counterKey] % every === 0) {
        // 3rd, 6th, 9th… tap → interstitial, then navigate
        showAdThenNavigate(navigateFn);
      } else {
        navigateFn();
      }
    },
    [every, counterKey, showAdThenNavigate],
  );

  return { isLoading, navigateWithAd };
};

export default useFrequencyInterstitial;
