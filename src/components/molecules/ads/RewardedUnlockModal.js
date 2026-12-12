// src/components/molecules/ads/RewardedUnlockModal.js
//
// Opt-in prompt shown before a rewarded ad (required by AdMob policy:
// the user must choose to watch, and must know what they get).
// All texts can be overridden (e.g. with translations).

import React from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import { Colors } from '../../../assets/colors';

const PRIMARY = Colors?.primary || '#0066FF';

const RewardedUnlockModal = ({
  visible,
  itemName,
  itemType = 'workout', // 'workout' | 'challenge' | 'recipe' | 'category'
  unlockHours = 24,
  eyebrow,
  description,
  watchLabel = 'Watch ad to unlock',
  cancelLabel = 'Not now',
  onWatch,
  onClose,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    statusBarTranslucent
    onRequestClose={onClose}
  >
    <Pressable style={styles.overlay} onPress={onClose}>
      {/* Inner Pressable stops taps on the card from closing it */}
      <Pressable style={styles.card} onPress={() => {}}>
        <View style={styles.iconWrap}>
          <View style={styles.iconTint} />
          <Feather name="lock" size={28} color={PRIMARY} />
        </View>

        <Text style={styles.eyebrow}>{eyebrow || `Advanced ${itemType}`}</Text>
        {!!itemName && (
          <Text style={styles.title} numberOfLines={2}>
            {itemName}
          </Text>
        )}
        <Text style={styles.description}>
          {description ||
            `Watch a short video ad to unlock this ${itemType} for ${unlockHours} hours.`}
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.watchButton,
            pressed && styles.pressed,
          ]}
          onPress={onWatch}
        >
          <Feather name="play-circle" size={18} color="#FFFFFF" />
          <Text style={styles.watchText}>{watchLabel}</Text>
        </Pressable>

        <Pressable style={styles.cancelButton} onPress={onClose} hitSlop={8}>
          <Text style={styles.cancelText}>{cancelLabel}</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  </Modal>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 16,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 16,
  },
  iconTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: PRIMARY,
    opacity: 0.1,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
    textAlign: 'center',
    marginTop: 4,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#666666',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 22,
  },
  watchButton: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  watchText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  cancelButton: {
    paddingVertical: 14,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8E8E93',
  },
});

export default RewardedUnlockModal;
