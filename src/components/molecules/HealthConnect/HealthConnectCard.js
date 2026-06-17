import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Platform,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import useHealthConnect from '../../../hooks/useHealthConnect.js';
import usePermissionFlow from '../../../hooks/usePermissionFlow.js';
import HealthPermissionModal from '../../HealthPermissionModal/HealthPermissionModal.jsx';
import styles from './HealthConnectCard.styles';

// ── Constants ─────────────────────────────────────────────────────────────────
const STEP_GOAL = 10000;

// ── Helpers ───────────────────────────────────────────────────────────────────
const formatSleepDuration = minutes => {
  if (!minutes) return '--';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

const formatNumber = num => {
  if (num === null || num === undefined) return '0';
  return num.toLocaleString();
};

const formatDistance = value => {
  if (value === null || value === undefined) return '0.0';
  return Number(value).toFixed(1);
};

// ── Sub-components ────────────────────────────────────────────────────────────
const ProgressBar = ({ progress }) => {
  const clamped = Math.max(0, Math.min(progress, 1));
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${clamped * 100}%` }]} />
    </View>
  );
};

const MetricTile = ({ icon, iconBg, value, unit, label }) => (
  <View style={styles.metricTile}>
    <View style={[styles.metricIconWrap, { backgroundColor: iconBg }]}>
      {icon}
    </View>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>
      {value}
      {unit ? <Text style={styles.metricUnit}> {unit}</Text> : null}
    </Text>
  </View>
);

const InsightPill = ({ icon, text }) => (
  <View style={styles.insightPill}>
    {icon}
    <Text style={styles.insightText}>{text}</Text>
  </View>
);

const StatusItem = ({ done, text }) => (
  <View style={styles.statusRow}>
    <View style={styles.statusIcon}>
      {done ? (
        <Feather name="check-circle" size={20} color="#4CAF50" />
      ) : (
        <Feather name="alert-circle" size={20} color="#FF9800" />
      )}
    </View>
    <Text
      style={[
        styles.statusText,
        done ? styles.statusDone : styles.statusPending,
      ]}
    >
      {text}
    </Text>
  </View>
);

// ── Main ──────────────────────────────────────────────────────────────────────
const HealthConnectCard = () => {
  const navigation = useNavigation();

  const {
    isLoading,
    sdkAvailable,
    permissionsGranted,
    healthData,
    error,
    refresh,
    checkGrantedPermissions,
    openHealthConnect,
    installHealthConnect,
  } = useHealthConnect();

  const [lastSync, setLastSync] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ── Permission Flow ──────────────────────────────────────────────────────
  const {
    isFlowVisible,
    currentPermission,
    currentIndex,
    totalCount,
    isRequesting,
    startFlow,
    handleAllow,
    handleSkip,
    handleDenyAll,
  } = usePermissionFlow({
    onComplete: async ({ granted, deniedAll }) => {
      if (deniedAll || granted.length === 0) return;
      await checkGrantedPermissions();
      await refresh();
      setLastSync(new Date());
    },
  });

  useEffect(() => {
    if (!isLoading && permissionsGranted) {
      setLastSync(new Date());
    }
  }, [isLoading, permissionsGranted]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setLastSync(new Date());
    setIsRefreshing(false);
  };

  // ── Guards ───────────────────────────────────────────────────────────────
  if (Platform.OS !== 'android') {
    return (
      <View style={styles.container}>
        <View style={styles.notSupportedCard}>
          <Feather name="smartphone" size={24} color="#F57C00" />
          <Text style={[styles.notSupportedText, { marginTop: 8 }]}>
            Health Connect is only available on Android devices
          </Text>
        </View>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0066FF" />
          <Text style={styles.loadingText}>
            Connecting to Health Connect...
          </Text>
        </View>
      </View>
    );
  }

  if (!sdkAvailable) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconContainer}>
            <MaterialCommunityIcons
              name="heart-pulse"
              size={32}
              color="#FF9800"
            />
          </View>
          <Text style={styles.permissionTitle}>Health Connect Required</Text>
          <Text style={styles.permissionDescription}>
            To track your health data, please install Health Connect from the
            Play Store.
          </Text>
          <StatusItem done={false} text="Health Connect not installed" />
          <Pressable
            style={[styles.permissionButton, styles.installButton]}
            onPress={installHealthConnect}
          >
            <Text style={styles.permissionButtonText}>
              Install Health Connect
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!permissionsGranted) {
    return (
      <View style={styles.container}>
        <HealthPermissionModal
          visible={isFlowVisible}
          permission={currentPermission}
          currentIndex={currentIndex}
          totalCount={totalCount}
          onAllow={handleAllow}
          onSkip={handleSkip}
          onDenyAll={handleDenyAll}
          isRequesting={isRequesting}
        />

        <View style={styles.permissionCard}>
          <View
            style={[
              styles.permissionIconContainer,
              { backgroundColor: '#E3F2FD' },
            ]}
          >
            <MaterialCommunityIcons
              name="shield-check"
              size={32}
              color="#0066FF"
            />
          </View>

          <Text style={styles.permissionTitle}>Health Access Needed</Text>
          <Text style={styles.permissionDescription}>
            We'll show you each permission one at a time and explain exactly
            what data we read and why — before asking for access.
          </Text>

          <StatusItem done={true} text="Health Connect is installed" />
          <StatusItem done={false} text="Permissions not yet granted" />

          <Pressable style={styles.permissionButton} onPress={startFlow}>
            <Text style={styles.permissionButtonText}>
              Review & Grant Permissions
            </Text>
          </Pressable>

          <Pressable
            style={[styles.permissionButton, styles.secondaryButton]}
            onPress={openHealthConnect}
          >
            <Text style={styles.secondaryButtonText}>Manage in Settings</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.errorCard}>
          <Feather name="alert-triangle" size={24} color="#D32F2F" />
          <Text style={[styles.errorText, { marginTop: 8 }]}>{error}</Text>
          <Pressable
            style={[styles.permissionButton, { marginTop: 12 }]}
            onPress={handleRefresh}
          >
            <Text style={styles.permissionButtonText}>Retry</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Dashboard data ───────────────────────────────────────────────────────
  const steps = healthData.steps || 0;
  const calories = healthData.calories || 0;
  const activeCalories = healthData.activeCalories || 0;
  const heartRate = healthData.heartRate || null;
  const sleepDuration = healthData.sleepDuration || 0;
  const distance = healthData.distance || 0;

  const stepProgress = steps / STEP_GOAL;
  const stepPercent = Math.min(100, Math.round(stepProgress * 100));
  const stepsLeft = Math.max(STEP_GOAL - steps, 0);

  const goalReached = steps >= STEP_GOAL;
  const insightText = goalReached
    ? '🎉 Daily step goal reached!'
    : `${formatNumber(stepsLeft)} steps left to reach your goal`;

  // ── Dashboard ────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <View style={styles.healthCard}>
        {/* ── Header ── */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={styles.headerIcon}>
              <MaterialCommunityIcons
                name="heart-pulse"
                size={18}
                color="#4CAF50"
              />
            </View>
            <View>
              <Text style={styles.headerTitle}>Health Connect</Text>
              <Text style={styles.headerSubtitle}>Today's Activity</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={[styles.iconButton, { marginRight: 8 }]}
              onPress={() => navigation.navigate('HealthHistory')}
            >
              <Feather name="calendar" size={16} color="#0066FF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={handleRefresh}
              disabled={isRefreshing}
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color="#0066FF" />
              ) : (
                <Feather name="refresh-cw" size={16} color="#0066FF" />
              )}
            </Pressable>
          </View>
        </View>

        {/* ── Tappable body ── */}
        <Pressable
          style={styles.cardBody}
          onPress={() => navigation.navigate('HealthHistory')}
        >
          {/* ── Hero: Steps ── */}
          <View style={styles.heroSection}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroEyebrow}>Steps</Text>
              <Text style={styles.heroValue}>{formatNumber(steps)}</Text>
              <Text style={styles.heroGoalText}>
                {stepPercent}% of {formatNumber(STEP_GOAL)} goal
              </Text>
            </View>

            <View
              style={[
                styles.heroBadge,
                goalReached && styles.heroBadgeGoalReached,
              ]}
            >
              <MaterialCommunityIcons
                name={goalReached ? 'trophy' : 'shoe-print'}
                size={24}
                color={goalReached ? '#FF9800' : '#0066FF'}
              />
            </View>
          </View>

          {/* ── Progress bar ── */}
          <ProgressBar progress={stepProgress} />

          <View style={styles.progressMetaRow}>
            <Text style={styles.progressMetaText}>
              {goalReached
                ? 'Goal complete'
                : `${formatNumber(stepsLeft)} to go`}
            </Text>
            <Text style={styles.progressMetaText}>
              {lastSync
                ? `Synced ${lastSync.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Syncing...'}
            </Text>
          </View>

          {/* ── Divider ── */}
          <View style={styles.divider} />

          {/* ── Metric tiles ── */}
          <View style={styles.metricsGrid}>
            <MetricTile
              icon={
                <MaterialCommunityIcons name="fire" size={17} color="#FF6B4A" />
              }
              iconBg="#FFF1ED"
              value={formatNumber(calories)}
              unit="kcal"
              label="Calories"
            />
            <MetricTile
              icon={
                <MaterialCommunityIcons
                  name="heart"
                  size={17}
                  color="#E91E63"
                />
              }
              iconBg="#FDECF3"
              value={heartRate || '--'}
              unit={heartRate ? 'bpm' : ''}
              label="Heart Rate"
            />
            <MetricTile
              icon={
                <MaterialCommunityIcons name="bed" size={17} color="#5C6BC0" />
              }
              iconBg="#EEF0FF"
              value={formatSleepDuration(sleepDuration)}
              label="Sleep"
            />
            <MetricTile
              icon={
                <MaterialCommunityIcons
                  name="map-marker-distance"
                  size={17}
                  color="#9C27B0"
                />
              }
              iconBg="#F7EDFB"
              value={formatDistance(distance)}
              unit="km"
              label="Distance"
            />
          </View>

          {/* ── Insight row ── */}
          <View style={styles.bottomRow}>
            <InsightPill
              icon={
                <MaterialCommunityIcons
                  name={goalReached ? 'star' : 'lightning-bolt'}
                  size={13}
                  color="#0066FF"
                  style={{ marginRight: 5 }}
                />
              }
              text={
                activeCalories > 0
                  ? `${formatNumber(
                      activeCalories,
                    )} active kcal · ${insightText}`
                  : insightText
              }
            />
            <Feather name="chevron-right" size={16} color="#C0C0C0" />
          </View>
        </Pressable>
      </View>
    </View>
  );
};

export default HealthConnectCard;
