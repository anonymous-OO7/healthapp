import { useState, useCallback } from 'react';
import { requestPermission } from 'react-native-health-connect';
import { HEALTH_PERMISSIONS } from '../config/healthPermissions';

const usePermissionFlow = ({ onComplete }) => {
  const [isFlowVisible, setIsFlowVisible] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRequesting, setIsRequesting] = useState(false);
  const [results, setResults] = useState([]);
  // results shape: [{ id, recordType, granted: bool, skipped: bool }]

  const currentPermission = HEALTH_PERMISSIONS[currentIndex] ?? null;

  // ── Start the flow ────────────────────────────────────────────────────────
  const startFlow = useCallback(() => {
    setCurrentIndex(0);
    setResults([]);
    setIsFlowVisible(true);
  }, []);

  // ── Advance to next permission or finish ──────────────────────────────────
  const advance = useCallback(
    updatedResults => {
      const nextIndex = currentIndex + 1;

      if (nextIndex >= HEALTH_PERMISSIONS.length) {
        setIsFlowVisible(false);

        const granted = updatedResults
          .filter(r => r.granted)
          .map(r => r.recordType);

        const skipped = updatedResults
          .filter(r => r.skipped)
          .map(r => r.recordType);

        onComplete?.({
          granted,
          skipped,
          total: HEALTH_PERMISSIONS.length,
          allGranted: granted.length === HEALTH_PERMISSIONS.length,
          deniedAll: false,
        });
      } else {
        setCurrentIndex(nextIndex);
      }
    },
    [currentIndex, onComplete],
  );

  // ── User taps "Allow" — request that single permission ───────────────────
  const handleAllow = useCallback(async () => {
    if (!currentPermission) return;
    setIsRequesting(true);

    try {
      const response = await requestPermission([
        {
          accessType: currentPermission.accessType,
          recordType: currentPermission.recordType,
        },
      ]);

      const wasGranted = response.some(
        p => p.recordType === currentPermission.recordType,
      );

      const newResult = {
        id: currentPermission.id,
        recordType: currentPermission.recordType,
        granted: wasGranted,
        skipped: false,
      };

      const updatedResults = [...results, newResult];
      setResults(updatedResults);
      advance(updatedResults);
    } catch (err) {
      console.error('Permission request failed:', err);
      // Treat as not granted, move on
      const newResult = {
        id: currentPermission.id,
        recordType: currentPermission.recordType,
        granted: false,
        skipped: false,
      };
      const updatedResults = [...results, newResult];
      setResults(updatedResults);
      advance(updatedResults);
    } finally {
      setIsRequesting(false);
    }
  }, [currentPermission, results, advance]);

  // ── User taps "Skip" — skip this permission, move to next ────────────────
  const handleSkip = useCallback(() => {
    if (!currentPermission) return;

    const newResult = {
      id: currentPermission.id,
      recordType: currentPermission.recordType,
      granted: false,
      skipped: true,
    };

    const updatedResults = [...results, newResult];
    setResults(updatedResults);
    advance(updatedResults);
  }, [currentPermission, results, advance]);

  // ── User taps "Deny All" — close immediately ─────────────────────────────
  const handleDenyAll = useCallback(() => {
    setIsFlowVisible(false);

    const granted = results.filter(r => r.granted).map(r => r.recordType);
    const skipped = HEALTH_PERMISSIONS.map(p => p.recordType);

    onComplete?.({
      granted,
      skipped,
      total: HEALTH_PERMISSIONS.length,
      allGranted: false,
      deniedAll: true,
    });
  }, [results, onComplete]);

  return {
    isFlowVisible,
    currentPermission,
    currentIndex,
    totalCount: HEALTH_PERMISSIONS.length,
    isRequesting,
    results,
    startFlow,
    handleAllow,
    handleSkip,
    handleDenyAll,
  };
};

export default usePermissionFlow;
