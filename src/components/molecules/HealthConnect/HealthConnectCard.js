import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  memo,
} from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Platform,
  AppState,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { initialize, requestPermission } from 'react-native-health-connect';
import useHealthConnect from '../../../hooks/useHealthConnect.js';
import HealthPermissionModal, {
  HEALTH_PERMISSIONS,
  HEALTH_CONNECT_PERMISSIONS,
} from '../../HealthPermissionModal/HealthPermissionModal.jsx';
import CircularTimer from '../../workout/CircularTimer';

// ── Constants ─────────────────────────────────────────────────────────────────
const STEP_GOAL = 10000;
const TOTAL_PERMISSIONS = HEALTH_PERMISSIONS.length;
const PRIMARY = '#0066FF';
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const SLEEP_COLORS = {
  deep: '#3949AB',
  light: '#7986CB',
  rem: '#AB47BC',
  awake: '#FFB74D',
};

// ── Formatters ────────────────────────────────────────────────────────────────
const formatNumber = num =>
  num === null || num === undefined || Number.isNaN(num)
    ? '0'
    : Math.round(num).toLocaleString();

const formatDuration = minutes => {
  if (!minutes) return '--';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

const formatClock = iso =>
  iso
    ? new Date(iso).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

const formatToday = () =>
  new Date().toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

const bmiCategory = bmi => {
  if (!bmi) return null;
  if (bmi < 18.5) return { label: 'Underweight', color: '#0288D1' };
  if (bmi < 25) return { label: 'Healthy', color: '#43A047' };
  if (bmi < 30) return { label: 'Overweight', color: '#FB8C00' };
  return { label: 'Obese', color: '#E53935' };
};

// ── Small pieces ──────────────────────────────────────────────────────────────
const StatusItem = ({ done, text }) => (
  <View style={styles.statusRow}>
    <Feather
      name={done ? 'check-circle' : 'alert-circle'}
      size={18}
      color={done ? '#43A047' : '#FB8C00'}
    />
    <Text style={[styles.statusText, { color: done ? '#2E7D32' : '#E65100' }]}>
      {text}
    </Text>
  </View>
);

const MiniStat = ({ icon, color, value, unit, label }) => (
  <View style={styles.miniStat}>
    <View style={[styles.miniIcon, { backgroundColor: `${color}1A` }]}>
      <MaterialCommunityIcons name={icon} size={16} color={color} />
    </View>
    <View style={styles.flex}>
      <Text style={styles.miniValue} numberOfLines={1}>
        {value}
        {!!unit && <Text style={styles.miniUnit}> {unit}</Text>}
      </Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  </View>
);

const Tile = ({
  icon,
  color,
  title,
  value,
  unit,
  sub,
  locked,
  onLockedPress,
  children,
}) => (
  <Pressable style={styles.tile} disabled={!locked} onPress={onLockedPress}>
    <View style={styles.tileHeader}>
      <View style={[styles.tileIcon, { backgroundColor: `${color}1A` }]}>
        <MaterialCommunityIcons name={icon} size={16} color={color} />
      </View>
      <Text style={styles.tileTitle}>{title}</Text>
    </View>

    {locked ? (
      <View style={styles.lockedBox}>
        <Feather name="lock" size={13} color="#9AA0A6" />
        <Text style={styles.lockedText}>Tap to connect</Text>
      </View>
    ) : (
      <>
        <Text style={styles.tileValue} numberOfLines={1}>
          {value}
          {!!unit && <Text style={styles.tileUnit}> {unit}</Text>}
        </Text>
        {children}
        {!!sub && (
          <Text style={styles.tileSub} numberOfLines={2}>
            {sub}
          </Text>
        )}
      </>
    )}
  </Pressable>
);

const SleepStageBar = ({ stages }) => {
  const total = stages.deep + stages.light + stages.rem + stages.awake;
  if (!total) return null;
  return (
    <View style={styles.stageBar}>
      {['deep', 'light', 'rem', 'awake'].map(k =>
        stages[k] > 0 ? (
          <View
            key={k}
            style={{ flex: stages[k], backgroundColor: SLEEP_COLORS[k] }}
          />
        ) : null,
      )}
    </View>
  );
};

const WeeklySteps = memo(({ data, goal }) => {
  if (!data?.length) return null;
  const max = Math.max(goal, ...data.map(d => d.value), 1);
  const avg = Math.round(data.reduce((s, d) => s + d.value, 0) / data.length);
  const goalPct = (goal / max) * 100;
  const daysHit = data.filter(d => d.value >= goal).length;

  return (
    <View style={styles.weekly}>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionLabel}>Last 7 days</Text>
        <Text style={styles.sectionHint}>
          Avg {formatNumber(avg)} · goal hit {daysHit}/7
        </Text>
      </View>

      <View style={styles.chartArea}>
        <View style={[styles.goalLine, { bottom: `${goalPct}%` }]} />
        {data.map((d, i) => {
          const isToday = i === data.length - 1;
          const hit = d.value >= goal;
          return (
            <View key={d.date} style={styles.barCol}>
              <View
                style={[
                  styles.bar,
                  {
                    height: `${Math.max((d.value / max) * 100, 3)}%`,
                    backgroundColor: hit
                      ? '#43A047'
                      : isToday
                      ? PRIMARY
                      : '#BFD6FF',
                  },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.labelsRow}>
        {data.map((d, i) => (
          <Text
            key={d.date}
            style={[
              styles.barLabel,
              i === data.length - 1 && styles.barLabelToday,
            ]}
          >
            {DAY_LETTERS[new Date(d.date).getDay()]}
          </Text>
        ))}
      </View>
    </View>
  );
});

// ── Main ──────────────────────────────────────────────────────────────────────
const HealthConnectCard = () => {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();

  const {
    isLoading,
    sdkAvailable,
    permissionsGranted,
    healthData,
    error,
    refresh,
    checkGrantedPermissions,
    isPermissionGranted,
    openHealthConnect,
    installHealthConnect,
  } = useHealthConnect();

  const [lastSync, setLastSync] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [grantedCount, setGrantedCount] = useState(null); // null = not asked yet
  const [permissionError, setPermissionError] = useState(null);
  const requestingRef = useRef(false);

  const ringSize = Math.round(Math.min(width * 0.32, 132));

  const missingPermissions = useMemo(
    () => HEALTH_PERMISSIONS.filter(p => !isPermissionGranted(p.recordType)),
    [isPermissionGranted],
  );
  const canRead = useCallback(
    type => isPermissionGranted(type),
    [isPermissionGranted],
  );

  useEffect(() => {
    if (!isLoading && permissionsGranted) setLastSync(new Date());
  }, [isLoading, permissionsGranted]);

  // Re-check when the user comes back (e.g. from Health Connect settings)
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = AppState.addEventListener('change', async state => {
      if (state !== 'active' || !sdkAvailable) return;
      try {
        await refresh();
        setLastSync(new Date());
      } catch (e) {
        // keep current state
      }
    });
    return () => sub.remove();
  }, [sdkAvailable, refresh]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refresh();
      setLastSync(new Date());
    } finally {
      setIsRefreshing(false);
    }
  }, [refresh]);

  // One system dialog with every permission – user can tap "Allow all"
  const handleAllowAll = useCallback(async () => {
    if (requestingRef.current) return;
    requestingRef.current = true;
    setIsRequesting(true);
    setPermissionError(null);

    try {
      const ready = await initialize();
      if (!ready)
        throw new Error('Health Connect could not be started on this device.');

      const granted =
        (await requestPermission(HEALTH_CONNECT_PERMISSIONS)) || [];
      setIsModalVisible(false);
      setGrantedCount(granted.length);

      if (granted.length > 0) {
        await checkGrantedPermissions();
        await refresh();
        setLastSync(new Date());
      }
    } catch (e) {
      setIsModalVisible(false);
      setPermissionError(
        e?.message || 'Something went wrong while requesting access.',
      );
    } finally {
      requestingRef.current = false;
      setIsRequesting(false);
    }
  }, [checkGrantedPermissions, refresh]);

  const openModal = useCallback(() => setIsModalVisible(true), []);

  const modal = (
    <HealthPermissionModal
      visible={isModalVisible}
      isRequesting={isRequesting}
      onAllowAll={handleAllowAll}
      onClose={() => setIsModalVisible(false)}
    />
  );

  // ── States before the dashboard ──────────────────────────────────────────
  if (Platform.OS !== 'android') {
    return (
      <View style={styles.container}>
        <View style={[styles.card, styles.centerCard]}>
          <Feather name="smartphone" size={26} color="#F57C00" />
          <Text style={styles.stateText}>
            Health Connect is only available on Android devices.
          </Text>
        </View>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={[styles.card, styles.centerCard]}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.stateText}>Loading your health data…</Text>
        </View>
      </View>
    );
  }

  if (!sdkAvailable) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={[styles.stateIcon, { backgroundColor: '#FFF3E0' }]}>
            <MaterialCommunityIcons
              name="heart-pulse"
              size={30}
              color="#FB8C00"
            />
          </View>
          <Text style={styles.stateTitle}>Connect Health Connect</Text>
          <Text style={styles.stateBody}>
            Install Google's free Health Connect app to see your steps, heart
            rate, sleep and more right here.
          </Text>
          <StatusItem done={false} text="Health Connect not installed" />
          <Pressable style={styles.primaryBtn} onPress={installHealthConnect}>
            <Text style={styles.primaryBtnText}>Install Health Connect</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!permissionsGranted) {
    const askedBefore = grantedCount !== null;
    const noneGranted = askedBefore && grantedCount === 0;

    return (
      <View style={styles.container}>
        {modal}
        <View style={styles.card}>
          <View style={[styles.stateIcon, { backgroundColor: '#E3F2FD' }]}>
            <MaterialCommunityIcons
              name="shield-check"
              size={30}
              color={PRIMARY}
            />
          </View>
          <Text style={styles.stateTitle}>See your daily health here</Text>
          <Text style={styles.stateBody}>
            {noneGranted
              ? 'If the permission screen did not appear, Android may be blocking repeated requests. Open Health Connect settings and turn access on there.'
              : 'Allow read-only access once to see steps, heart rate, sleep, workouts, weight and more.'}
          </Text>

          <View style={styles.previewRow}>
            {HEALTH_PERMISSIONS.slice(0, 6).map(p => (
              <View
                key={p.recordType}
                style={[styles.previewIcon, { backgroundColor: p.iconBg }]}
              >
                <MaterialCommunityIcons
                  name={p.icon}
                  size={16}
                  color={p.iconColor}
                />
              </View>
            ))}
            <Text style={styles.previewMore}>+{TOTAL_PERMISSIONS - 6}</Text>
          </View>

          <StatusItem done text="Health Connect is installed" />
          <StatusItem
            done={false}
            text={
              noneGranted
                ? 'No permissions were allowed'
                : 'Access not yet allowed'
            }
          />
          {!!permissionError && (
            <StatusItem done={false} text={permissionError} />
          )}

          <Pressable
            style={[styles.primaryBtn, isRequesting && styles.dimmed]}
            onPress={openModal}
            disabled={isRequesting}
          >
            <Text style={styles.primaryBtnText}>Allow access</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={openHealthConnect}>
            <Text style={styles.secondaryBtnText}>
              Open Health Connect settings
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <View style={[styles.card, styles.centerCard]}>
          <Feather name="alert-triangle" size={26} color="#D32F2F" />
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            style={[styles.primaryBtn, styles.retryBtn]}
            onPress={handleRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Retry</Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Dashboard ────────────────────────────────────────────────────────────
  const d = healthData || {};
  const steps = d.steps || 0;
  const stepProgress = steps / STEP_GOAL;
  const goalReached = steps >= STEP_GOAL;
  const bmiInfo = bmiCategory(d.bmi);

  const heartSub = [
    d.restingHeartRate ? `Resting ${d.restingHeartRate}` : null,
    d.heartRateMin && d.heartRateMax
      ? `Range ${d.heartRateMin}–${d.heartRateMax}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const sleepSub =
    d.sleepStart && d.sleepEnd
      ? `${formatClock(d.sleepStart)} – ${formatClock(d.sleepEnd)}`
      : canRead('SleepSession')
      ? 'No sleep recorded'
      : null;

  const bodySub = [
    d.bmi ? `BMI ${d.bmi}${bmiInfo ? ` · ${bmiInfo.label}` : ''}` : null,
    d.height ? `${d.height} cm` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.container}>
      {modal}
      <View style={styles.card}>
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <MaterialCommunityIcons
              name="heart-pulse"
              size={18}
              color="#43A047"
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.headerTitle}>Today</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {formatToday()}
              {lastSync
                ? ` · Synced ${formatClock(lastSync.toISOString())}`
                : ''}
            </Text>
          </View>
          <Pressable
            style={styles.iconBtn}
            onPress={() => navigation.navigate('HealthHistory')}
            hitSlop={6}
          >
            <Feather name="calendar" size={16} color={PRIMARY} />
          </Pressable>
          <Pressable
            style={[styles.iconBtn, styles.ml8]}
            onPress={handleRefresh}
            disabled={isRefreshing}
            hitSlop={6}
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color={PRIMARY} />
            ) : (
              <Feather name="refresh-cw" size={16} color={PRIMARY} />
            )}
          </Pressable>
        </View>

        {/* ── Missing data banner ── */}
        {missingPermissions.length > 0 && (
          <Pressable style={styles.banner} onPress={openModal}>
            <MaterialCommunityIcons
              name="link-variant"
              size={18}
              color={PRIMARY}
            />
            <Text style={styles.bannerText} numberOfLines={2}>
              Connect {missingPermissions.length} more data type
              {missingPermissions.length > 1 ? 's' : ''} for a full picture
            </Text>
            <Text style={styles.bannerAction}>Allow</Text>
          </Pressable>
        )}

        <Pressable onPress={() => navigation.navigate('HealthHistory')}>
          {/* ── Steps hero ── */}
          <View style={styles.hero}>
            <CircularTimer
              size={ringSize}
              strokeWidth={11}
              progress={stepProgress}
              color={goalReached ? '#43A047' : PRIMARY}
              trackColor="#EEF2F8"
            >
              <MaterialCommunityIcons
                name={goalReached ? 'trophy' : 'shoe-print'}
                size={16}
                color={goalReached ? '#FB8C00' : PRIMARY}
              />
              <Text
                style={styles.ringValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatNumber(steps)}
              </Text>
              <Text style={styles.ringLabel}>
                {Math.min(100, Math.round(stepProgress * 100))}% of{' '}
                {STEP_GOAL / 1000}k
              </Text>
            </CircularTimer>

            <View style={styles.heroStats}>
              <MiniStat
                icon="map-marker-distance"
                color="#8E24AA"
                value={
                  canRead('Distance')
                    ? Number(d.distance || 0).toFixed(2)
                    : '--'
                }
                unit="km"
                label="Distance"
              />
              <MiniStat
                icon="lightning-bolt"
                color="#FB8C00"
                value={
                  canRead('ActiveCaloriesBurned')
                    ? formatNumber(d.activeCalories)
                    : '--'
                }
                unit="kcal"
                label="Active calories"
              />
              <MiniStat
                icon="stairs"
                color="#00897B"
                value={canRead('FloorsClimbed') ? formatNumber(d.floors) : '--'}
                label="Floors climbed"
              />
            </View>
          </View>

          <Text style={styles.insight}>
            {goalReached
              ? '🎉 Daily step goal reached – great work!'
              : `${formatNumber(
                  STEP_GOAL - steps,
                )} steps to go · about ${Math.max(
                  1,
                  Math.round((STEP_GOAL - steps) / 110),
                )} min of brisk walking`}
          </Text>

          <WeeklySteps data={d.weeklySteps} goal={STEP_GOAL} />

          {/* ── Tiles ── */}
          <View style={styles.tiles}>
            <Tile
              icon="fire"
              color="#F4511E"
              title="Calories"
              value={formatNumber(d.calories)}
              unit="kcal"
              sub={
                d.activeCalories
                  ? `${formatNumber(d.activeCalories)} kcal active`
                  : 'Total burned today'
              }
              locked={!canRead('TotalCaloriesBurned')}
              onLockedPress={openModal}
            />
            <Tile
              icon="heart"
              color="#E91E63"
              title="Heart rate"
              value={d.heartRate ? Math.round(d.heartRate) : '--'}
              unit={d.heartRate ? 'bpm' : ''}
              sub={heartSub || 'No readings today'}
              locked={!canRead('HeartRate') && !canRead('RestingHeartRate')}
              onLockedPress={openModal}
            />
            <Tile
              icon="bed"
              color="#3949AB"
              title="Sleep"
              value={formatDuration(d.sleepDuration)}
              sub={sleepSub}
              locked={!canRead('SleepSession')}
              onLockedPress={openModal}
            >
              <SleepStageBar stages={d.sleepStages || {}} />
            </Tile>
            <Tile
              icon="scale-bathroom"
              color="#6D4C41"
              title="Body"
              value={d.weight ? d.weight : '--'}
              unit={d.weight ? 'kg' : ''}
              sub={bodySub || 'No weight logged'}
              locked={!canRead('Weight') && !canRead('Height')}
              onLockedPress={openModal}
            />
          </View>

          {/* Sleep legend (only when stages exist) */}
          {d.sleepStages &&
            d.sleepStages.deep + d.sleepStages.light + d.sleepStages.rem >
              0 && (
              <View style={styles.legend}>
                {['deep', 'light', 'rem', 'awake'].map(k => (
                  <View key={k} style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: SLEEP_COLORS[k] },
                      ]}
                    />
                    <Text style={styles.legendText}>
                      {k === 'rem'
                        ? 'REM'
                        : k.charAt(0).toUpperCase() + k.slice(1)}{' '}
                      {formatDuration(d.sleepStages[k])}
                    </Text>
                  </View>
                ))}
              </View>
            )}

          {/* ── Workouts ── */}
          {canRead('ExerciseSession') && (
            <View style={styles.workouts}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionLabel}>Workouts today</Text>
                {d.exerciseMinutes > 0 && (
                  <Text style={styles.sectionHint}>
                    {formatDuration(d.exerciseMinutes)} total
                  </Text>
                )}
              </View>
              {d.exerciseSessions?.length ? (
                d.exerciseSessions.slice(0, 3).map(s => (
                  <View key={s.id} style={styles.workoutRow}>
                    <View style={styles.workoutIcon}>
                      <MaterialCommunityIcons
                        name="run-fast"
                        size={16}
                        color="#43A047"
                      />
                    </View>
                    <Text style={styles.workoutName} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={styles.workoutMeta}>
                      {formatDuration(s.minutes)} · {formatClock(s.startTime)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>
                  No workouts logged yet today.
                </Text>
              )}
            </View>
          )}

          {/* ── Footer ── */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>See full history</Text>
            <Feather name="chevron-right" size={16} color={PRIMARY} />
          </View>
        </Pressable>
      </View>
    </View>
  );
};

export default HealthConnectCard;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex: { flex: 1 },
  ml8: { marginLeft: 8 },
  dimmed: { opacity: 0.7 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  container: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  centerCard: {
    alignItems: 'center',
    paddingVertical: 28,
  },

  // States
  stateText: {
    marginTop: 10,
    fontSize: 14,
    color: '#5F6368',
    textAlign: 'center',
  },
  stateIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B70',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  previewIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 3,
  },
  previewMore: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8E8E93',
    marginLeft: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    marginLeft: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  retryBtn: {
    alignSelf: 'stretch',
    marginTop: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  secondaryBtnText: {
    color: PRIMARY,
    fontSize: 14,
    fontWeight: '600',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 1,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EEF4FF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Banner
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF4FF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    color: '#1A1A1A',
    marginHorizontal: 10,
  },
  bannerAction: {
    fontSize: 13,
    fontWeight: '700',
    color: PRIMARY,
  },

  // Hero
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
  },
  ringValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
    maxWidth: '80%',
    marginTop: 2,
  },
  ringLabel: {
    fontSize: 11,
    color: '#8E8E93',
  },
  heroStats: {
    flex: 1,
    marginLeft: 16,
  },
  miniStat: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
  },
  miniIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  miniValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  miniUnit: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  miniLabel: {
    fontSize: 11,
    color: '#8E8E93',
  },
  insight: {
    fontSize: 13,
    color: '#5F6368',
    backgroundColor: '#F6F8FB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 14,
    overflow: 'hidden',
  },

  // Weekly chart
  weekly: {
    marginTop: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  sectionHint: {
    fontSize: 12,
    color: '#8E8E93',
  },
  chartArea: {
    flexDirection: 'row',
    height: 78,
    marginTop: 10,
  },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(67,160,71,0.55)',
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: 16,
    borderRadius: 6,
  },
  labelsRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  barLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    color: '#8E8E93',
  },
  barLabelToday: {
    color: PRIMARY,
    fontWeight: '700',
  },

  // Tiles
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  tile: {
    width: '48.5%',
    backgroundColor: '#F7F8FA',
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    minHeight: 112,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  tileIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5F6368',
  },
  tileValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  tileUnit: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  tileSub: {
    fontSize: 11,
    lineHeight: 15,
    color: '#8E8E93',
    marginTop: 4,
  },
  lockedBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D5D9DF',
    borderRadius: 12,
    paddingVertical: 12,
  },
  lockedText: {
    fontSize: 12,
    color: '#9AA0A6',
    marginLeft: 6,
  },
  stageBar: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: -2,
    marginBottom: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    marginBottom: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
  },
  legendText: {
    fontSize: 11,
    color: '#5F6368',
  },

  // Workouts
  workouts: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
  },
  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  workoutIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  workoutName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  workoutMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginLeft: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 8,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
  },
  footerText: {
    fontSize: 14,
    fontWeight: '600',
    color: PRIMARY,
    marginRight: 2,
  },
});
