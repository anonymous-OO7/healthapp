import { useState, useEffect, useCallback } from 'react';
import {
  initialize,
  getSdkStatus,
  SdkAvailabilityStatus,
  readRecords,
  aggregateRecord,
  aggregateGroupByPeriod,
  openHealthConnectSettings,
  getGrantedPermissions,
} from 'react-native-health-connect';
import { Linking, Platform } from 'react-native';

const HEALTH_CONNECT_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata&hl=en_IN';

const REQUIRED_PERMISSIONS = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'TotalCaloriesBurned' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'Distance' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'ExerciseSession' },
];

const useHealthConnect = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sdkAvailable, setSdkAvailable] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [grantedList, setGrantedList] = useState([]);
  const [healthData, setHealthData] = useState({
    steps: 0,
    calories: 0,
    activeCalories: 0,
    heartRate: null,
    heartRateMin: null,
    heartRateMax: null,
    heartRateAvg: null,
    distance: 0,
    sleepDuration: 0,
    exerciseMinutes: 0,
  });
  const [error, setError] = useState(null);

  // ─────────────────────────────────────────────
  // Time Helpers
  // ─────────────────────────────────────────────
  const getTodayRange = () => {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    return {
      startTime: startOfDay.toISOString(),
      endTime: now.toISOString(),
    };
  };

  const getDateRange = date => {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    return {
      startTime: startOfDay.toISOString(),
      endTime: endOfDay.toISOString(),
    };
  };

  const getSleepRange = () => {
    const now = new Date();
    const startOfYesterday = new Date(now);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    startOfYesterday.setHours(20, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(12, 0, 0, 0);
    return {
      startTime: startOfYesterday.toISOString(),
      endTime: endOfToday.toISOString(),
    };
  };

  // ─────────────────────────────────────────────
  // Init & SDK Check
  // ─────────────────────────────────────────────
  const init = useCallback(async () => {
    try {
      await initialize();
      setIsInitialized(true);
      return true;
    } catch (err) {
      console.error('Failed to initialize Health Connect:', err);
      setError('Failed to initialize Health Connect');
      return false;
    }
  }, []);

  const checkSdkStatus = useCallback(async () => {
    try {
      const status = await getSdkStatus();
      const isAvailable = status === SdkAvailabilityStatus.SDK_AVAILABLE;
      setSdkAvailable(isAvailable);
      return isAvailable;
    } catch (err) {
      console.error('Error checking SDK status:', err);
      setSdkAvailable(false);
      return false;
    }
  }, []);

  // ─────────────────────────────────────────────
  // Check What Permissions Are Already Granted
  // Called after flow completes or on app resume
  // ─────────────────────────────────────────────
  const checkGrantedPermissions = useCallback(async () => {
    try {
      const granted = await getGrantedPermissions();
      setGrantedList(granted);

      // Check if at least the core permissions are granted
      const grantedTypes = granted.map(p => p.recordType);
      const hasAtLeastOne = REQUIRED_PERMISSIONS.some(p =>
        grantedTypes.includes(p.recordType),
      );

      setPermissionsGranted(hasAtLeastOne);
      return { granted, hasAtLeastOne };
    } catch (err) {
      console.error('Error checking granted permissions:', err);
      setPermissionsGranted(false);
      return { granted: [], hasAtLeastOne: false };
    }
  }, []);

  // ─────────────────────────────────────────────
  // Check if a specific recordType is granted
  // ─────────────────────────────────────────────
  const isPermissionGranted = useCallback(
    recordType => {
      return grantedList.some(
        p => p.recordType === recordType && p.accessType === 'read',
      );
    },
    [grantedList],
  );

  // ─────────────────────────────────────────────
  // Data Fetchers — each checks its own permission
  // ─────────────────────────────────────────────
  const fetchStepsAggregate = async (startTime, endTime) => {
    try {
      const result = await aggregateRecord({
        recordType: 'Steps',
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      return result.COUNT_TOTAL || 0;
    } catch (err) {
      console.error('Error fetching steps:', err);
      return 0;
    }
  };

  const fetchCaloriesAggregate = async (startTime, endTime) => {
    try {
      const result = await aggregateRecord({
        recordType: 'TotalCaloriesBurned',
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      return Math.round(result.inKilocalories || 0);
    } catch (err) {
      console.error('Error fetching calories:', err);
      return 0;
    }
  };

  const fetchActiveCaloriesAggregate = async (startTime, endTime) => {
    try {
      const result = await aggregateRecord({
        recordType: 'ActiveCaloriesBurned',
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      return Math.round(result.inKilocalories || 0);
    } catch (err) {
      console.error('Error fetching active calories:', err);
      return 0;
    }
  };

  const fetchDistanceAggregate = async (startTime, endTime) => {
    try {
      const result = await aggregateRecord({
        recordType: 'Distance',
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      const meters = result.inMeters || 0;
      return Math.round(meters / 10) / 100;
    } catch (err) {
      console.error('Error fetching distance:', err);
      return 0;
    }
  };

  const fetchHeartRateRecords = async (startTime, endTime) => {
    try {
      const { records } = await readRecords('HeartRate', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });

      if (!records || records.length === 0) {
        return { current: null, min: null, max: null, avg: null };
      }

      const allSamples = records.flatMap(r => r.samples || []);
      if (allSamples.length === 0) {
        return { current: null, min: null, max: null, avg: null };
      }

      const bpmValues = allSamples.map(s => s.beatsPerMinute).filter(Boolean);

      return {
        current: bpmValues[bpmValues.length - 1] || null,
        min: Math.min(...bpmValues),
        max: Math.max(...bpmValues),
        avg: Math.round(
          bpmValues.reduce((a, b) => a + b, 0) / bpmValues.length,
        ),
      };
    } catch (err) {
      console.error('Error fetching heart rate:', err);
      return { current: null, min: null, max: null, avg: null };
    }
  };

  const fetchSleepRecords = async (startTime, endTime) => {
    try {
      const { records } = await readRecords('SleepSession', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });

      if (!records || records.length === 0) return 0;

      let totalMinutes = 0;
      records.forEach(record => {
        const start = new Date(record.startTime);
        const end = new Date(record.endTime);
        totalMinutes += (end - start) / (1000 * 60);
      });

      return Math.round(totalMinutes);
    } catch (err) {
      console.error('Error fetching sleep:', err);
      return 0;
    }
  };

  const fetchExerciseRecords = async (startTime, endTime) => {
    try {
      const { records } = await readRecords('ExerciseSession', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });

      if (!records || records.length === 0) return 0;

      let totalMinutes = 0;
      records.forEach(record => {
        const start = new Date(record.startTime);
        const end = new Date(record.endTime);
        totalMinutes += (end - start) / (1000 * 60);
      });

      return Math.round(totalMinutes);
    } catch (err) {
      console.error('Error fetching exercise:', err);
      return 0;
    }
  };

  // ─────────────────────────────────────────────
  // Fetch All Health Data
  // ─────────────────────────────────────────────
  const fetchAllHealthData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { startTime, endTime } = getTodayRange();
      const sleepRange = getSleepRange();

      const [
        steps,
        calories,
        activeCalories,
        heartRateData,
        distance,
        sleepDuration,
        exerciseMinutes,
      ] = await Promise.all([
        fetchStepsAggregate(startTime, endTime),
        fetchCaloriesAggregate(startTime, endTime),
        fetchActiveCaloriesAggregate(startTime, endTime),
        fetchHeartRateRecords(startTime, endTime),
        fetchDistanceAggregate(startTime, endTime),
        fetchSleepRecords(sleepRange.startTime, sleepRange.endTime),
        fetchExerciseRecords(startTime, endTime),
      ]);

      setHealthData({
        steps,
        calories,
        activeCalories,
        heartRate: heartRateData.current,
        heartRateMin: heartRateData.min,
        heartRateMax: heartRateData.max,
        heartRateAvg: heartRateData.avg,
        distance,
        sleepDuration,
        exerciseMinutes,
      });

      setError(null);
    } catch (err) {
      console.error('Error fetching health data:', err);
      setError('Failed to fetch health data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ─────────────────────────────────────────────
  // Fetch for Specific Date
  // ─────────────────────────────────────────────
  const fetchHealthDataForDate = useCallback(async date => {
    try {
      const { startTime, endTime } = getDateRange(date);

      const sleepStartTime = new Date(date);
      sleepStartTime.setDate(sleepStartTime.getDate() - 1);
      sleepStartTime.setHours(20, 0, 0, 0);

      const sleepEndTime = new Date(date);
      sleepEndTime.setHours(12, 0, 0, 0);

      const [
        steps,
        calories,
        activeCalories,
        heartRateData,
        distance,
        sleepDuration,
        exerciseMinutes,
      ] = await Promise.all([
        fetchStepsAggregate(startTime, endTime),
        fetchCaloriesAggregate(startTime, endTime),
        fetchActiveCaloriesAggregate(startTime, endTime),
        fetchHeartRateRecords(startTime, endTime),
        fetchDistanceAggregate(startTime, endTime),
        fetchSleepRecords(
          sleepStartTime.toISOString(),
          sleepEndTime.toISOString(),
        ),
        fetchExerciseRecords(startTime, endTime),
      ]);

      return {
        steps,
        calories,
        activeCalories,
        heartRate: heartRateData.current,
        heartRateMin: heartRateData.min,
        heartRateMax: heartRateData.max,
        heartRateAvg: heartRateData.avg,
        distance,
        sleepDuration,
        exerciseMinutes,
        date: date.toISOString(),
      };
    } catch (err) {
      console.error('Error fetching health data for date:', err);
      return null;
    }
  }, []);

  // ─────────────────────────────────────────────
  // Weekly Data
  // ─────────────────────────────────────────────
  const fetchWeeklyData = useCallback(async () => {
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);

      const timeRangeFilter = {
        operator: 'between',
        startTime: startDate.toISOString(),
        endTime: endDate.toISOString(),
      };
      const timeRangeSlicer = { period: 'DAYS', length: 1 };

      const [stepsData, caloriesData, distanceData] = await Promise.all([
        aggregateGroupByPeriod({
          recordType: 'Steps',
          timeRangeFilter,
          timeRangeSlicer,
        }),
        aggregateGroupByPeriod({
          recordType: 'TotalCaloriesBurned',
          timeRangeFilter,
          timeRangeSlicer,
        }),
        aggregateGroupByPeriod({
          recordType: 'Distance',
          timeRangeFilter,
          timeRangeSlicer,
        }),
      ]);

      return {
        steps: stepsData.map(item => ({
          date: item.startTime,
          value: item.result.COUNT_TOTAL || 0,
        })),
        calories: caloriesData.map(item => ({
          date: item.startTime,
          value: Math.round(item.result.inKilocalories || 0),
        })),
        distance: distanceData.map(item => ({
          date: item.startTime,
          value: Math.round((item.result.inMeters || 0) / 10) / 100,
        })),
      };
    } catch (err) {
      console.error('Error fetching weekly data:', err);
      return { steps: [], calories: [], distance: [] };
    }
  }, []);

  // ─────────────────────────────────────────────
  // Monthly Data
  // ─────────────────────────────────────────────
  const fetchMonthlyData = useCallback(async (year, month) => {
    try {
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, month + 1, 0, 23, 59, 59, 999);

      const timeRangeFilter = {
        operator: 'between',
        startTime: startDate.toISOString(),
        endTime: endDate.toISOString(),
      };
      const timeRangeSlicer = { period: 'DAYS', length: 1 };

      const [stepsData, caloriesData, activeCaloriesData, distanceData] =
        await Promise.all([
          aggregateGroupByPeriod({
            recordType: 'Steps',
            timeRangeFilter,
            timeRangeSlicer,
          }),
          aggregateGroupByPeriod({
            recordType: 'TotalCaloriesBurned',
            timeRangeFilter,
            timeRangeSlicer,
          }),
          aggregateGroupByPeriod({
            recordType: 'ActiveCaloriesBurned',
            timeRangeFilter,
            timeRangeSlicer,
          }),
          aggregateGroupByPeriod({
            recordType: 'Distance',
            timeRangeFilter,
            timeRangeSlicer,
          }),
        ]);

      const dailyData = {};

      stepsData.forEach(item => {
        const date = new Date(item.startTime).getDate();
        if (!dailyData[date]) dailyData[date] = {};
        dailyData[date].steps = item.result.COUNT_TOTAL || 0;
      });

      caloriesData.forEach(item => {
        const date = new Date(item.startTime).getDate();
        if (!dailyData[date]) dailyData[date] = {};
        dailyData[date].calories = Math.round(item.result.inKilocalories || 0);
      });

      activeCaloriesData.forEach(item => {
        const date = new Date(item.startTime).getDate();
        if (!dailyData[date]) dailyData[date] = {};
        dailyData[date].activeCalories = Math.round(
          item.result.inKilocalories || 0,
        );
      });

      distanceData.forEach(item => {
        const date = new Date(item.startTime).getDate();
        if (!dailyData[date]) dailyData[date] = {};
        dailyData[date].distance =
          Math.round((item.result.inMeters || 0) / 10) / 100;
      });

      return dailyData;
    } catch (err) {
      console.error('Error fetching monthly data:', err);
      return {};
    }
  }, []);

  // ─────────────────────────────────────────────
  // Settings & Install
  // ─────────────────────────────────────────────
  const openHealthConnect = async () => {
    try {
      await openHealthConnectSettings();
    } catch (err) {
      console.error('Error opening Health Connect settings:', err);
    }
  };

  const installHealthConnect = () => {
    Linking.openURL(HEALTH_CONNECT_URL).catch(err => {
      console.error('Error opening Play Store:', err);
    });
  };

  // ─────────────────────────────────────────────
  // Setup — Only init + SDK check, NO permission request
  // ─────────────────────────────────────────────
  const setup = useCallback(async () => {
    setIsLoading(true);

    const initialized = await init();
    if (!initialized) {
      setIsLoading(false);
      return;
    }

    const sdkOk = await checkSdkStatus();
    if (!sdkOk) {
      setIsLoading(false);
      return;
    }

    // Just check what's already granted — do NOT request anything
    const { hasAtLeastOne } = await checkGrantedPermissions();

    if (hasAtLeastOne) {
      await fetchAllHealthData();
    } else {
      // No permissions yet — show permission flow
      setIsLoading(false);
    }
  }, [init, checkSdkStatus, checkGrantedPermissions, fetchAllHealthData]);

  // ─────────────────────────────────────────────
  // Refresh
  // ─────────────────────────────────────────────
  const refresh = useCallback(async () => {
    const { hasAtLeastOne } = await checkGrantedPermissions();
    if (hasAtLeastOne) {
      await fetchAllHealthData();
    }
  }, [checkGrantedPermissions, fetchAllHealthData]);

  // ─────────────────────────────────────────────
  // Boot
  // ─────────────────────────────────────────────
  useEffect(() => {
    if (Platform.OS === 'android') {
      setup();
    } else {
      setIsLoading(false);
      setError('Health Connect is only available on Android');
    }
  }, [setup]);

  return {
    isInitialized,
    isLoading,
    sdkAvailable,
    permissionsGranted,
    grantedList,
    healthData,
    error,
    refresh,
    checkGrantedPermissions,
    isPermissionGranted,
    openHealthConnect,
    installHealthConnect,
    fetchHealthDataForDate,
    fetchWeeklyData,
    fetchMonthlyData,
  };
};

export default useHealthConnect;
