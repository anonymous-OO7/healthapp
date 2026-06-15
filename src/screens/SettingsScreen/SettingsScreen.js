import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  Platform,
  StatusBar,
  Alert,
  Modal,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  responsiveHeight,
  responsiveWidth,
  responsiveFontSize,
} from 'react-native-responsive-dimensions';
import { useTranslation } from 'react-i18next';

import LanguageSwitcher from '../../components/LanguageSwitcher';
import useHealthConnect from '../../hooks/useHealthConnect';

const PLAY_STORE_PACKAGE = 'com.recipieapp';
const APP_STORE_ID = '0000000000';
const FEEDBACK_EMAIL = 'yadav.gaurav00729@gmail.com';
const APP_VERSION = '1.0.0';

const SettingsScreen = () => {
  const { i18n } = useTranslation();
  const currentLanguage = i18n.language;

  const [showLanguageModal, setShowLanguageModal] = useState(false);

  // ── Health Connect Hook ──
  const {
    isLoading: hcLoading,
    sdkAvailable,
    permissionsGranted,
    openHealthConnect,
    installHealthConnect,
    refresh: refreshHealthConnect,
  } = useHealthConnect();

  // ── Language helpers ──
  const languageLabel = useMemo(() => {
    switch (currentLanguage) {
      case 'en':
        return 'English';
      case 'hi':
        return 'हिन्दी';
      default:
        return currentLanguage?.toUpperCase() || 'Default';
    }
  }, [currentLanguage]);

  // ── Health Connect status logic ──
  const isHealthConnected = sdkAvailable && permissionsGranted;

  const healthStatusText = useMemo(() => {
    if (Platform.OS !== 'android') return '⚠️ Android Only';
    if (hcLoading) return 'Checking status...';
    if (!sdkAvailable) return '⚠️ Health Connect Not Installed';
    if (!permissionsGranted) return '⚠️ Not Connected — Tap to allow';
    return '✅ Connected Successfully';
  }, [hcLoading, sdkAvailable, permissionsGranted]);

  const handleHealthConnect = async () => {
    if (Platform.OS !== 'android') {
      Alert.alert(
        'Unavailable',
        'Health Connect is only available on Android devices.',
      );
      return;
    }

    if (!sdkAvailable) {
      Alert.alert(
        'Install Health Connect',
        'Health Connect is not installed on this device. Would you like to install it from the Play Store?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Install', onPress: () => installHealthConnect() },
        ],
      );
      return;
    }

    // SDK available — open the Health Connect settings to manage permissions
    try {
      await openHealthConnect();
      // Re-check after user returns from settings
      setTimeout(() => {
        refreshHealthConnect();
      }, 800);
    } catch (err) {
      Alert.alert('Error', 'Could not open Health Connect settings.');
    }
  };

  // ── Share / Rate / Feedback ──
  const handleShare = async () => {
    try {
      const message =
        Platform.OS === 'ios'
          ? `Check out this awesome fitness app!\nhttps://apps.apple.com/app/id${APP_STORE_ID}`
          : `Check out this awesome fitness app!\nhttps://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;
      await Share.share({ message });
    } catch (err) {
      console.log('Share error:', err);
    }
  };

  const handleRateUs = () => {
    const url =
      Platform.OS === 'ios'
        ? `itms-apps://itunes.apple.com/app/id${APP_STORE_ID}?action=write-review`
        : `market://details?id=${PLAY_STORE_PACKAGE}`;

    Linking.openURL(url).catch(() => {
      Linking.openURL(
        Platform.OS === 'ios'
          ? `https://apps.apple.com/app/id${APP_STORE_ID}`
          : `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`,
      );
    });
  };

  const handleFeedback = async () => {
    const subject = 'App Feedback';
    const body =
      `Hi eatfit team,\n\nBelow is my feedback regarding the app:\n\n\n\n` +
      `-----------------------------\n` +
      `App Version: ${APP_VERSION}\n` +
      `Platform: ${Platform.OS}\n`;

    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        Linking.openURL(url);
      } else {
        Alert.alert(
          'No Email App Found',
          `Please send your feedback to:\n${FEEDBACK_EMAIL}`,
        );
      }
    } catch (e) {
      Alert.alert('Error', 'Could not open email app.');
    }
  };

  // ── Row Renderer ──
  const renderItem = ({
    icon,
    iconBg,
    title,
    subtitle,
    subtitleColor,
    onPress,
    rightComponent,
  }) => (
    <TouchableOpacity activeOpacity={0.7} style={styles.row} onPress={onPress}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.textWrap}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!subtitle && (
          <Text
            style={[
              styles.rowSubtitle,
              subtitleColor ? { color: subtitleColor } : null,
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>
      {rightComponent || (
        <Feather name="chevron-right" size={22} color="#C4C4C4" />
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>SETTINGS</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* SECTION 1 */}
        <View style={styles.section}>
          {renderItem({
            icon: <Ionicons name="settings-sharp" size={20} color="#fff" />,
            iconBg: '#3A86FF',
            title: 'General Settings',
            onPress: () => {},
          })}

          {renderItem({
            icon: <Ionicons name="mic" size={20} color="#fff" />,
            iconBg: '#FF9F1C',
            title: 'Voice Options (TTS)',
            onPress: () => {},
          })}

          {renderItem({
            icon: (
              <MaterialCommunityIcons
                name="message-text"
                size={20}
                color="#fff"
              />
            ),
            iconBg: '#22C7D5',
            title: 'Suggest Other Features',
            onPress: () => {},
          })}

          {renderItem({
            icon: <Ionicons name="globe" size={20} color="#fff" />,
            iconBg: '#7B2FF7',
            title: 'Language Options',
            subtitle: languageLabel,
            onPress: () => setShowLanguageModal(true),
          })}

          {renderItem({
            icon: (
              <MaterialCommunityIcons
                name="heart-pulse"
                size={20}
                color="#3A86FF"
              />
            ),
            iconBg: '#EAF2FF',
            title: 'Sync to Health Connect',
            subtitle: healthStatusText,
            subtitleColor: isHealthConnected ? '#22C55E' : '#E5895C',
            onPress: handleHealthConnect,
            rightComponent: (
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isHealthConnected ? '#22C55E' : '#E0E0E0',
                  },
                ]}
              />
            ),
          })}
        </View>

        {/* SECTION 2 */}
        <View style={styles.section}>
          {renderItem({
            icon: <Ionicons name="share-social" size={20} color="#fff" />,
            iconBg: '#6B7A8F',
            title: 'Share with friends',
            onPress: handleShare,
          })}

          {renderItem({
            icon: <Ionicons name="star" size={20} color="#fff" />,
            iconBg: '#6B7A8F',
            title: 'Rate us',
            onPress: handleRateUs,
          })}

          {renderItem({
            icon: <Feather name="edit-3" size={20} color="#fff" />,
            iconBg: '#6B7A8F',
            title: 'Feedback',
            onPress: handleFeedback,
          })}

          {renderItem({
            icon: <MaterialIcons name="block" size={20} color="#fff" />,
            iconBg: '#6B7A8F',
            title: 'Remove Ads',
            onPress: () => {},
          })}
        </View>

        <Text style={styles.versionText}>Version {APP_VERSION}</Text>
      </ScrollView>

      {/* ── Language Modal ── */}
      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentBottom}>
            <LanguageSwitcher onClose={() => setShowLanguageModal(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default SettingsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F4F7',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: responsiveWidth(5),
    paddingVertical: responsiveHeight(2),
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    fontSize: responsiveFontSize(2.6),
    fontWeight: '800',
    color: '#1A1A1A',
    letterSpacing: 1,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: responsiveHeight(1.5),
    paddingHorizontal: responsiveWidth(4),
    paddingVertical: responsiveHeight(0.5),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: responsiveHeight(1.7),
    borderBottomWidth: 1,
    borderBottomColor: '#F1F1F1',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  textWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: responsiveFontSize(2),
    color: '#1A1A1A',
    fontWeight: '600',
  },
  rowSubtitle: {
    fontSize: responsiveFontSize(1.5),
    color: '#3A86FF',
    marginTop: 2,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  versionText: {
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: responsiveFontSize(1.6),
    marginTop: responsiveHeight(3),
  },

  // Modal styles (same look as RecipieScreen)
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContentBottom: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
  },
});
