// src/common/hooks/useInAppUpdate.js
//
// Checks the Play Store for a newer version when the app opens.
// - Normal updates  → FLEXIBLE: downloads in the background, user keeps using
//                     the app, then we ask to restart and install.
// - High priority   → IMMEDIATE: full-screen Google update flow.
//   (priority is set per release in the Play Console API, 0–5)

import { useEffect, useRef } from 'react';
import { Platform, Alert, AppState } from 'react-native';
import SpInAppUpdates, {
  IAUUpdateKind,
  IAUInstallStatus,
} from 'sp-react-native-in-app-updates';

const HIGH_PRIORITY = 4; // priority >= this → immediate update

const inAppUpdates = new SpInAppUpdates(__DEV__); // debug logs in dev only

export const useInAppUpdate = () => {
  const checkedRef = useRef(false);
  const downloadedRef = useRef(false);

  useEffect(() => {
    // Play Store in-app updates are Android only
    if (Platform.OS !== 'android' || checkedRef.current) return undefined;
    checkedRef.current = true; // once per app launch

    const promptInstall = () => {
      Alert.alert(
        'Update ready',
        'A new version has been downloaded. Restart the app to install it.',
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart', onPress: () => inAppUpdates.installUpdate() },
        ],
      );
    };

    const onStatus = ({ status }) => {
      if (status === IAUInstallStatus.DOWNLOADED) {
        downloadedRef.current = true;
        promptInstall();
      }
    };

    inAppUpdates.addStatusUpdateListener(onStatus);

    // If the user tapped "Later", remind them when they come back to the app
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active' && downloadedRef.current) {
        promptInstall();
      }
    });

    const check = async () => {
      try {
        const result = await inAppUpdates.checkNeedsUpdate();
        if (!result?.shouldUpdate) return;

        const priority = result?.other?.updatePriority ?? 0;
        await inAppUpdates.startUpdate({
          updateType:
            priority >= HIGH_PRIORITY
              ? IAUUpdateKind.IMMEDIATE
              : IAUUpdateKind.FLEXIBLE,
        });
      } catch (e) {
        // No Play Store, sideloaded/debug build, offline… → just skip
        if (__DEV__) console.log('[InAppUpdate] check skipped:', e?.message);
      }
    };

    // Small delay so the update check doesn't compete with app start-up
    const timer = setTimeout(check, 2000);

    return () => {
      clearTimeout(timer);
      appStateSub.remove();
      inAppUpdates.removeStatusUpdateListener(onStatus);
    };
  }, []);
};

export default useInAppUpdate;
