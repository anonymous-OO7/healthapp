// components/HealthPermissionModal/HealthPermissionModal.jsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  Animated,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';

// ── Every data type the app reads (single source of truth) ───────────────────
// recordType must match react-native-health-connect record names.
export const HEALTH_PERMISSIONS = [
  {
    recordType: 'Steps',
    title: 'Steps',
    desc: 'Daily step count and goal progress',
    icon: 'shoe-print',
    iconColor: '#0066FF',
    iconBg: '#E8F1FF',
  },
  {
    recordType: 'Distance',
    title: 'Distance',
    desc: 'How far you walked or ran',
    icon: 'map-marker-distance',
    iconColor: '#9C27B0',
    iconBg: '#F7EDFB',
  },
  {
    recordType: 'FloorsClimbed',
    title: 'Floors climbed',
    desc: 'Stairs you climbed today',
    icon: 'stairs',
    iconColor: '#00897B',
    iconBg: '#E0F2F1',
  },
  {
    recordType: 'TotalCaloriesBurned',
    title: 'Calories burned',
    desc: 'Total energy you burn through the day',
    icon: 'fire',
    iconColor: '#FF6B4A',
    iconBg: '#FFF1ED',
  },
  {
    recordType: 'ActiveCaloriesBurned',
    title: 'Active calories',
    desc: 'Calories burned while you are active',
    icon: 'lightning-bolt',
    iconColor: '#FF9800',
    iconBg: '#FFF6E5',
  },
  {
    recordType: 'ExerciseSession',
    title: 'Workouts',
    desc: 'Workouts logged by you or other apps',
    icon: 'run-fast',
    iconColor: '#43A047',
    iconBg: '#E8F5E9',
  },
  {
    recordType: 'HeartRate',
    title: 'Heart rate',
    desc: "Latest reading and today's range",
    icon: 'heart',
    iconColor: '#E91E63',
    iconBg: '#FDECF3',
  },
  {
    recordType: 'RestingHeartRate',
    title: 'Resting heart rate',
    desc: 'A key sign of your fitness level',
    icon: 'heart-pulse',
    iconColor: '#D81B60',
    iconBg: '#FCE4EC',
  },
  {
    recordType: 'SleepSession',
    title: 'Sleep',
    desc: 'Sleep time and deep / light / REM stages',
    icon: 'bed',
    iconColor: '#5C6BC0',
    iconBg: '#EEF0FF',
  },
  {
    recordType: 'Weight',
    title: 'Weight',
    desc: 'Your latest weight, used for BMI',
    icon: 'scale-bathroom',
    iconColor: '#6D4C41',
    iconBg: '#EFEBE9',
  },
  {
    recordType: 'Height',
    title: 'Height',
    desc: 'Used to calculate your BMI',
    icon: 'human-male-height',
    iconColor: '#546E7A',
    iconBg: '#ECEFF1',
  },
];

// Permission objects in the shape Health Connect expects
export const HEALTH_CONNECT_PERMISSIONS = HEALTH_PERMISSIONS.map(p => ({
  accessType: 'read',
  recordType: p.recordType,
}));

const HealthPermissionModal = ({
  visible,
  onAllowAll,
  onClose,
  isRequesting,
}) => {
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.95);
      opacityAnim.setValue(0);
    }
  }, [visible, scaleAnim, opacityAnim]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => !isRequesting && onClose?.()}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* ── Header ── */}
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons
                name="heart-pulse"
                size={34}
                color="#0066FF"
              />
            </View>
            <Text style={styles.title}>Connect Health Connect</Text>
            <Text style={styles.subtitle}>
              Allow access once and your activity syncs automatically. On the
              next screen, turn on{' '}
              <Text style={styles.subtitleStrong}>Allow all</Text>.
            </Text>

            {/* ── What we read ── */}
            <Text style={styles.sectionLabel}>What we read</Text>
            <View style={styles.list}>
              {HEALTH_PERMISSIONS.map((p, index) => (
                <View
                  key={p.recordType}
                  style={[
                    styles.row,
                    index === HEALTH_PERMISSIONS.length - 1 && styles.rowLast,
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: p.iconBg }]}>
                    <MaterialCommunityIcons
                      name={p.icon}
                      size={18}
                      color={p.iconColor}
                    />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{p.title}</Text>
                    <Text style={styles.rowDesc}>{p.desc}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* ── Privacy note ── */}
            <View style={styles.privacyNote}>
              <Feather name="lock" size={13} color="#2E7D32" />
              <Text style={styles.privacyNoteText}>
                Read-only access. Your data is never sold or shared, and you can
                change access anytime in Health Connect settings.
              </Text>
            </View>
          </ScrollView>

          {/* ── Actions ── */}
          <View style={styles.actionsContainer}>
            <Pressable
              style={({ pressed }) => [
                styles.allowButton,
                (isRequesting || pressed) && styles.buttonDimmed,
              ]}
              onPress={onAllowAll}
              disabled={isRequesting}
            >
              {isRequesting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#FFFFFF" />
                  <Text style={styles.allowButtonText}>Allow all</Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={styles.notNowButton}
              onPress={onClose}
              disabled={isRequesting}
              hitSlop={8}
            >
              <Text style={styles.notNowText}>Not now</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },

  // Header
  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#E8F1FF',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 20,
  },
  subtitleStrong: {
    color: '#1A1A1A',
    fontWeight: '600',
  },

  // List
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#999999',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  list: {
    backgroundColor: '#FAFAFA',
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E6E6E6',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  rowDesc: {
    fontSize: 12,
    color: '#888888',
    marginTop: 2,
  },

  // Privacy
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FAF2',
    borderRadius: 12,
    padding: 12,
  },
  privacyNoteText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 12,
    color: '#2E7D32',
    lineHeight: 18,
  },

  // Actions
  actionsContainer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EEEEEE',
  },
  allowButton: {
    backgroundColor: '#0066FF',
    borderRadius: 14,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDimmed: {
    opacity: 0.75,
  },
  allowButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  notNowButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  notNowText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#777777',
  },
});

export default HealthPermissionModal;
