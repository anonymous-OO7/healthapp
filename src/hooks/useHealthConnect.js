// src/hooks/useHealthConnect.js
//
// Reads the user's Health Connect data (react-native-health-connect 6.x).
// - Only fetches the data types the user has actually allowed.
// - Result shapes match the library (ENERGY_TOTAL, DISTANCE, ...).
// - refresh() updates silently (no loading flicker).

import { useState, useEffect, useCallback, useRef } from 'react';
import { Linking, Platform } from 'react-native';
import {
  initialize,
  getSdkStatus,
  SdkAvailabilityStatus,
  readRecords,
  aggregateRecord,
  aggregateGroupByPeriod,
  openHealthConnectSettings,
  getGrantedPermissions,
  ExerciseType,
  SleepStageType,
} from 'react-native-health-connect';
import { HEALTH_CONNECT_PERMISSIONS } from '../components/HealthPermissionModal/HealthPermissionModal.jsx';

const HEALTH_CONNECT_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

const DAY_MS = 24 * 60 * 60 * 1000;

const EMPTY_DATA = {
  steps: 0,
  calories: 0,
  activeCalories: 0,
  distance: 0, // km
  floors: 0,
  heartRate: null, // latest bpm today
  heartRateMin: null,
  heartRateMax: null,
  heartRateAvg: null,
  restingHeartRate: null,
  sleepDuration: 0, // minutes
  sleepStart: null,
  sleepEnd: null,
  sleepStages: { deep: 0, light: 0, rem: 0, awake: 0 }, // minutes
  exerciseMinutes: 0,
  exerciseSessions: [], // [{ id, name, minutes, startTime, endTime }]
  weight: null, // kg
  height: null, // cm
  bmi: null,
  weeklySteps: [], // [{ date, value }] last 7 days, oldest first
};

const logDev = (...args) => {
  if (__DEV__) console.log('[HealthConnect]', ...args);
};

// ── Result readers (tolerant of older library shapes) ────────────────────────
const readKcal = r =>
  Math.round(
    r?.ENERGY_TOTAL?.inKilocalories ??
      r?.ACTIVE_CALORIES_TOTAL?.inKilocalories ??
      r?.inKilocalories ??
      0,
  );
const readKm = r =>
  Math.round(((r?.DISTANCE?.inMeters ?? r?.inMeters ?? 0) / 1000) * 100) / 100;
const readSteps = r => r?.COUNT_TOTAL ?? 0;
const readFloors = r => Math.round(r?.FLOORS_CLIMBED_TOTAL ?? 0);

// ── Exercise type → readable name ("STRENGTH_TRAINING" → "Strength training")
const EXERCISE_NAMES = Object.entries(ExerciseType || {}).reduce(
  (acc, [key, value]) => {
    const words = key.toLowerCase().replace(/_/g, ' ');
    acc[value] = words.charAt(0).toUpperCase() + words.slice(1);
    return acc;
  },
  {},
);
export const getExerciseName = (type, title) =>
  title || EXERCISE_NAMES[type] || 'Workout';

// ── Time helpers ─────────────────────────────────────────────────────────────
const startOfDay = date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};
const range = (start, end) => ({
  operator: 'between',
  startTime: new Date(start).toISOString(),
  endTime: new Date(end).toISOString(),
});
// Night before `date`: 6 pm previous day → 2 pm that day
const sleepWindow = date => {
  const start = startOfDay(date);
  start.setDate(start.getDate() - 1);
  start.setHours(18);
  const end = startOfDay(date);
  end.setHours(14);
  return range(start, Math.min(end.getTime(), Date.now()));
};
const minutesBetween = (a, b) => (new Date(b) - new Date(a)) / 60000;

const useHealthConnect = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sdkAvailable, setSdkAvailable] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [grantedList, setGrantedList] = useState([]);
  const [healthData, setHealthData] = useState(EMPTY_DATA);
  const [error, setError] = useState(null);
  const grantedRef = useRef(new Set());

  const has = type => grantedRef.current.has(type);

  // Runs `fn` only if `type` is allowed; returns `fallback` on any error
  const guarded = async (type, fallback, fn) => {
    if (!has(type)) return fallback;
    try {
      return await fn();
    } catch (err) {
      logDev(`${type} failed:`, err?.message || err);
      return fallback;
    }
  };

  // ── Init & SDK ──────────────────────────────────────────────────────────
  const init = useCallback(async () => {
    try {
      await initialize();
      setIsInitialized(true);
      return true;
    } catch (err) {
      logDev('init failed', err);
      setError('Failed to initialize Health Connect');
      return false;
    }
  }, []);

  const checkSdkStatus = useCallback(async () => {
    try {
      const status = await getSdkStatus();
      const ok = status === SdkAvailabilityStatus.SDK_AVAILABLE;
      setSdkAvailable(ok);
      return ok;
    } catch (err) {
      setSdkAvailable(false);
      return false;
    }
  }, []);

  // ── Permissions ─────────────────────────────────────────────────────────
  const checkGrantedPermissions = useCallback(async () => {
    try {
      const granted = (await getGrantedPermissions()) || [];
      const readTypes = granted
        .filter(p => p.accessType === 'read')
        .map(p => p.recordType);
      grantedRef.current = new Set(readTypes);
      setGrantedList(granted);

      const hasAtLeastOne = HEALTH_CONNECT_PERMISSIONS.some(p =>
        readTypes.includes(p.recordType),
      );
      setPermissionsGranted(hasAtLeastOne);
      return { granted, hasAtLeastOne };
    } catch (err) {
      logDev('permission check failed', err);
      grantedRef.current = new Set();
      setPermissionsGranted(false);
      return { granted: [], hasAtLeastOne: false };
    }
  }, []);

  const isPermissionGranted = useCallback(
    recordType =>
      grantedList.some(
        p => p.recordType === recordType && p.accessType === 'read',
      ),
    [grantedList],
  );

  // ── Single-metric fetchers ──────────────────────────────────────────────
  const aggregate = (recordType, timeRangeFilter, reader, fallback = 0) =>
    guarded(recordType, fallback, async () =>
      reader(await aggregateRecord({ recordType, timeRangeFilter })),
    );

  const fetchHeartRate = timeRangeFilter =>
    guarded(
      'HeartRate',
      { current: null, min: null, max: null, avg: null },
      async () => {
        const { records } = await readRecords('HeartRate', { timeRangeFilter });
        const samples = (records || [])
          .flatMap(r => r.samples || [])
          .filter(s => s.beatsPerMinute)
          .sort((a, b) => new Date(a.time) - new Date(b.time));
        if (!samples.length)
          return { current: null, min: null, max: null, avg: null };
        const bpm = samples.map(s => s.beatsPerMinute);
        return {
          current: bpm[bpm.length - 1],
          min: Math.min(...bpm),
          max: Math.max(...bpm),
          avg: Math.round(bpm.reduce((a, b) => a + b, 0) / bpm.length),
        };
      },
    );

  const fetchRestingHeartRate = endDate =>
    guarded('RestingHeartRate', null, async () => {
      const { records } = await readRecords('RestingHeartRate', {
        timeRangeFilter: range(endDate.getTime() - 7 * DAY_MS, endDate),
      });
      const latest = (records || []).sort(
        (a, b) => new Date(b.time) - new Date(a.time),
      )[0];
      return latest ? Math.round(latest.beatsPerMinute) : null;
    });

  const fetchSleep = timeRangeFilter =>
    guarded(
      'SleepSession',
      { duration: 0, start: null, end: null, stages: EMPTY_DATA.sleepStages },
      async () => {
        const { records } = await readRecords('SleepSession', {
          timeRangeFilter,
        });
        if (!records?.length) {
          return {
            duration: 0,
            start: null,
            end: null,
            stages: EMPTY_DATA.sleepStages,
          };
        }
        const stages = { deep: 0, light: 0, rem: 0, awake: 0 };
        let duration = 0;
        let start = null;
        let end = null;

        records.forEach(r => {
          duration += minutesBetween(r.startTime, r.endTime);
          if (!start || new Date(r.startTime) < new Date(start))
            start = r.startTime;
          if (!end || new Date(r.endTime) > new Date(end)) end = r.endTime;
          (r.stages || []).forEach(s => {
            const mins = minutesBetween(s.startTime, s.endTime);
            if (s.stage === SleepStageType.DEEP) stages.deep += mins;
            else if (s.stage === SleepStageType.REM) stages.rem += mins;
            else if (
              s.stage === SleepStageType.LIGHT ||
              s.stage === SleepStageType.SLEEPING
            )
              stages.light += mins;
            else if (
              s.stage === SleepStageType.AWAKE ||
              s.stage === SleepStageType.AWAKE_IN_BED ||
              s.stage === SleepStageType.OUT_OF_BED
            )
              stages.awake += mins;
          });
        });

        Object.keys(stages).forEach(k => (stages[k] = Math.round(stages[k])));
        return { duration: Math.round(duration), start, end, stages };
      },
    );

  const fetchExerciseSessions = timeRangeFilter =>
    guarded('ExerciseSession', [], async () => {
      const { records } = await readRecords('ExerciseSession', {
        timeRangeFilter,
      });
      return (records || [])
        .map((r, i) => ({
          id: r.metadata?.id || `${r.startTime}-${i}`,
          name: getExerciseName(r.exerciseType, r.title),
          minutes: Math.round(minutesBetween(r.startTime, r.endTime)),
          startTime: r.startTime,
          endTime: r.endTime,
        }))
        .sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
    });

  const fetchLatest = (recordType, lookbackDays, pick) =>
    guarded(recordType, null, async () => {
      const { records } = await readRecords(recordType, {
        timeRangeFilter: range(Date.now() - lookbackDays * DAY_MS, Date.now()),
        ascendingOrder: false,
        pageSize: 5,
      });
      const latest = (records || []).sort(
        (a, b) => new Date(b.time) - new Date(a.time),
      )[0];
      return latest ? pick(latest) : null;
    });

  const fetchWeeklySteps = () =>
    guarded('Steps', [], async () => {
      const start = startOfDay(Date.now() - 6 * DAY_MS);
      const rows = await aggregateGroupByPeriod({
        recordType: 'Steps',
        timeRangeFilter: range(start, Date.now()),
        timeRangeSlicer: { period: 'DAYS', length: 1 },
      });
      // Fill missing days with 0 so there are always 7 bars
      const byDay = {};
      (rows || []).forEach(row => {
        byDay[startOfDay(row.startTime).toDateString()] = readSteps(row.result);
      });
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start.getTime() + i * DAY_MS);
        return { date: d.toISOString(), value: byDay[d.toDateString()] || 0 };
      });
    });

  // ── One full day (today or any date) ────────────────────────────────────
  const fetchDay = async date => {
    const dayStart = startOfDay(date);
    const isToday = dayStart.toDateString() === new Date().toDateString();
    const dayEnd = isToday
      ? new Date()
      : new Date(dayStart.getTime() + DAY_MS - 1);
    const dayRange = range(dayStart, dayEnd);

    const [
      steps,
      calories,
      activeCalories,
      distance,
      floors,
      hr,
      restingHeartRate,
      sleep,
      exerciseSessions,
    ] = await Promise.all([
      aggregate('Steps', dayRange, readSteps),
      aggregate('TotalCaloriesBurned', dayRange, readKcal),
      aggregate('ActiveCaloriesBurned', dayRange, readKcal),
      aggregate('Distance', dayRange, readKm),
      aggregate('FloorsClimbed', dayRange, readFloors),
      fetchHeartRate(dayRange),
      fetchRestingHeartRate(dayEnd),
      fetchSleep(sleepWindow(dayStart)),
      fetchExerciseSessions(dayRange),
    ]);

    return {
      steps,
      calories,
      activeCalories,
      distance,
      floors,
      heartRate: hr.current,
      heartRateMin: hr.min,
      heartRateMax: hr.max,
      heartRateAvg: hr.avg,
      restingHeartRate,
      sleepDuration: sleep.duration,
      sleepStart: sleep.start,
      sleepEnd: sleep.end,
      sleepStages: sleep.stages,
      exerciseSessions,
      exerciseMinutes: exerciseSessions.reduce((sum, s) => sum + s.minutes, 0),
      date: dayStart.toISOString(),
    };
  };

  // ── Today + body + weekly ───────────────────────────────────────────────
  const fetchAllHealthData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    try {
      const [day, weight, heightM, weeklySteps] = await Promise.all([
        fetchDay(new Date()),
        fetchLatest('Weight', 90, r => r.weight?.inKilograms ?? null),
        fetchLatest('Height', 3 * 365, r => r.height?.inMeters ?? null),
        fetchWeeklySteps(),
      ]);

      const weightKg = weight ? Math.round(weight * 10) / 10 : null;
      const heightCm = heightM ? Math.round(heightM * 100) : null;
      const bmi =
        weightKg && heightM
          ? Math.round((weightKg / (heightM * heightM)) * 10) / 10
          : null;

      setHealthData({
        ...EMPTY_DATA,
        ...day,
        weight: weightKg,
        height: heightCm,
        bmi,
        weeklySteps,
      });
      setError(null);
    } catch (err) {
      logDev('fetch failed', err);
      setError('Failed to fetch health data');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Public: history helpers (same names/shapes as before) ───────────────
  const fetchHealthDataForDate = useCallback(async date => {
    try {
      return await fetchDay(date);
    } catch (err) {
      logDev('date fetch failed', err);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groupByDay = async (recordType, start, end, reader) =>
    guarded(recordType, [], async () =>
      (
        await aggregateGroupByPeriod({
          recordType,
          timeRangeFilter: range(start, end),
          timeRangeSlicer: { period: 'DAYS', length: 1 },
        })
      ).map(item => ({ date: item.startTime, value: reader(item.result) })),
    );

  const fetchWeeklyData = useCallback(async () => {
    const end = Date.now();
    const start = startOfDay(end - 6 * DAY_MS);
    const [steps, calories, distance] = await Promise.all([
      groupByDay('Steps', start, end, readSteps),
      groupByDay('TotalCaloriesBurned', start, end, readKcal),
      groupByDay('Distance', start, end, readKm),
    ]);
    return { steps, calories, distance };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchMonthlyData = useCallback(async (year, month) => {
    const start = new Date(year, month, 1);
    const end = Math.min(
      new Date(year, month + 1, 0, 23, 59, 59, 999).getTime(),
      Date.now(),
    );
    const [steps, calories, activeCalories, distance] = await Promise.all([
      groupByDay('Steps', start, end, readSteps),
      groupByDay('TotalCaloriesBurned', start, end, readKcal),
      groupByDay('ActiveCaloriesBurned', start, end, readKcal),
      groupByDay('Distance', start, end, readKm),
    ]);

    const daily = {};
    const put = (list, key) =>
      list.forEach(({ date, value }) => {
        const d = new Date(date).getDate();
        daily[d] = { ...(daily[d] || {}), [key]: value };
      });
    put(steps, 'steps');
    put(calories, 'calories');
    put(activeCalories, 'activeCalories');
    put(distance, 'distance');
    return daily;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Settings & install ──────────────────────────────────────────────────
  const openHealthConnect = useCallback(async () => {
    try {
      await openHealthConnectSettings();
    } catch (err) {
      logDev('open settings failed', err);
    }
  }, []);

  const installHealthConnect = useCallback(() => {
    Linking.openURL(HEALTH_CONNECT_URL).catch(() => {});
  }, []);

  // ── Boot & refresh ──────────────────────────────────────────────────────
  const setup = useCallback(async () => {
    setIsLoading(true);
    if (!(await init()) || !(await checkSdkStatus())) {
      setIsLoading(false);
      return;
    }
    const { hasAtLeastOne } = await checkGrantedPermissions();
    if (hasAtLeastOne) await fetchAllHealthData();
    else setIsLoading(false);
  }, [init, checkSdkStatus, checkGrantedPermissions, fetchAllHealthData]);

  const refresh = useCallback(async () => {
    const { hasAtLeastOne } = await checkGrantedPermissions();
    if (hasAtLeastOne) await fetchAllHealthData({ silent: true });
  }, [checkGrantedPermissions, fetchAllHealthData]);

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
