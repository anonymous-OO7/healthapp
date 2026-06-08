// components/HealthPermissionModal/HealthPermissionModal.jsx
import React, { useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  Animated,
  StyleSheet,
  Dimensions,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';

const { width } = Dimensions.get('window');

const HealthPermissionModal = ({
  visible,
  permission,
  currentIndex,
  totalCount,
  onAllow,
  onSkip,
  onDenyAll,
  isRequesting,
}) => {
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.9);
      opacityAnim.setValue(0);
    }
  }, [visible, permission?.id]);

  if (!permission) return null;

  const progressPercent = ((currentIndex + 1) / totalCount) * 100;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{ scale: scaleAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          {/* ── Header ── */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons
                name="shield-check"
                size={16}
                color="#0066FF"
              />
              <Text style={styles.headerLabel}>Health Data Permission</Text>
            </View>
            <Text style={styles.headerCount}>
              {currentIndex + 1} of {totalCount}
            </Text>
          </View>

          {/* ── Progress Bar ── */}
          <View style={styles.progressBarTrack}>
            <View
              style={[styles.progressBarFill, { width: `${progressPercent}%` }]}
            />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* ── Icon ── */}
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: permission.iconBg },
              ]}
            >
              <MaterialCommunityIcons
                name={permission.icon}
                size={36}
                color={permission.iconColor}
              />
            </View>

            {/* ── Title ── */}
            <Text style={styles.permissionTitle}>{permission.title}</Text>
            <Text style={styles.permissionSubtitle}>
              {permission.shortDesc}
            </Text>

            {/* ── What We Access ── */}
            <View style={styles.infoBox}>
              <View style={styles.infoBoxHeader}>
                <Feather name="database" size={14} color="#0066FF" />
                <Text style={styles.infoBoxTitle}>What we access</Text>
              </View>
              <Text style={styles.infoBoxText}>{permission.whatWeAccess}</Text>
            </View>

            {/* ── Why We Need It ── */}
            <View style={[styles.infoBox, styles.whyBox]}>
              <View style={styles.infoBoxHeader}>
                <Feather name="info" size={14} color="#FF9800" />
                <Text style={[styles.infoBoxTitle, { color: '#E65100' }]}>
                  Why we need it
                </Text>
              </View>
              <Text style={styles.infoBoxText}>{permission.whyWeNeedIt}</Text>
            </View>

            {/* ── Benefits ── */}
            <View style={styles.benefitsContainer}>
              <Text style={styles.benefitsTitle}>Benefits to you</Text>
              {permission.benefits.map((benefit, index) => (
                <View key={index} style={styles.benefitRow}>
                  <View style={styles.benefitDot} />
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>

            {/* ── Privacy Note ── */}
            <View style={styles.privacyNote}>
              <Feather name="lock" size={12} color="#4CAF50" />
              <Text style={styles.privacyNoteText}>
                Your data is read-only and never sold or shared with third
                parties. You can revoke access anytime in Health Connect
                settings.
              </Text>
            </View>
          </ScrollView>

          {/* ── Action Buttons ── */}
          <View style={styles.actionsContainer}>
            <Pressable
              style={[
                styles.allowButton,
                isRequesting && styles.buttonDisabled,
              ]}
              onPress={onAllow}
              disabled={isRequesting}
            >
              {isRequesting ? (
                <Text style={styles.allowButtonText}>Requesting...</Text>
              ) : (
                <>
                  <Feather name="check" size={18} color="#fff" />
                  <Text style={styles.allowButtonText}>Allow Access</Text>
                </>
              )}
            </Pressable>

            <View style={styles.secondaryActions}>
              <Pressable
                style={styles.skipButton}
                onPress={onSkip}
                disabled={isRequesting}
              >
                <Text style={styles.skipButtonText}>Skip This</Text>
              </Pressable>

              <Pressable
                style={styles.denyButton}
                onPress={onDenyAll}
                disabled={isRequesting}
              >
                <Text style={styles.denyButtonText}>Deny All</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 24,
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0066FF',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  headerCount: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },

  // Progress
  progressBarTrack: {
    height: 3,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 20,
    borderRadius: 2,
    marginBottom: 4,
  },
  progressBarFill: {
    height: 3,
    backgroundColor: '#0066FF',
    borderRadius: 2,
  },

  // Scroll
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    alignItems: 'center',
  },

  // Icon
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },

  // Title
  permissionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 4,
  },
  permissionSubtitle: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },

  // Info Boxes
  infoBox: {
    backgroundColor: '#F0F6FF',
    borderRadius: 12,
    padding: 14,
    width: '100%',
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#0066FF',
  },
  whyBox: {
    backgroundColor: '#FFF8F0',
    borderLeftColor: '#FF9800',
  },
  infoBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  infoBoxTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0066FF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoBoxText: {
    fontSize: 13,
    color: '#444',
    lineHeight: 20,
  },

  // Benefits
  benefitsContainer: {
    width: '100%',
    marginBottom: 14,
  },
  benefitsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 10,
  },
  benefitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4CAF50',
  },
  benefitText: {
    fontSize: 13,
    color: '#555',
    flex: 1,
    lineHeight: 18,
  },

  // Privacy
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F0FFF4',
    borderRadius: 10,
    padding: 12,
    width: '100%',
    marginBottom: 4,
  },
  privacyNoteText: {
    fontSize: 12,
    color: '#2E7D32',
    flex: 1,
    lineHeight: 18,
  },

  // Actions
  actionsContainer: {
    padding: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
    gap: 10,
  },
  allowButton: {
    backgroundColor: '#0066FF',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  allowButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 10,
  },
  skipButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  denyButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFF0F0',
    alignItems: 'center',
  },
  denyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D32F2F',
  },
});

export default HealthPermissionModal;
