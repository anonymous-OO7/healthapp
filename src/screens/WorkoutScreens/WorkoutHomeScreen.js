import React, { useContext, useState, useMemo, useCallback } from 'react';
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StatusBar,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';

import { FitnessItems } from '../../context/Context';
import bodyTypes from '../../assets/data/bodyTypes';
import challenges from '../../assets/data/challenges';
import {
  getExercisesByIds,
  calculateTotalDuration,
  calculateTotalCalories,
  getDifficultyColor,
} from '../../utils/exerciseHelper';
import HealthConnectCard from '../../components/molecules/HealthConnect/HealthConnectCard';
import {
  BannerAdComponent,
  AdLoadingOverlay,
} from '../../components/molecules/ads';
import RewardedUnlockModal from '../../components/molecules/ads/RewardedUnlockModal';
import { useFrequencyInterstitial } from '../../common/hooks/useFrequencyInterstitial';
import { useRewardedUnlock } from '../../common/hooks/useRewardedUnlock';
import {
  getBannerUnitId,
  withInFeedAds,
  requiresRewardedUnlock,
} from '../../utils/adUnits';
import styles from './WorkoutHomeScreen.styles';

// ── Ad settings ───────────────────────────────────────────────────────────────
const INTERSTITIAL_EVERY = 3; // interstitial on every 3rd challenge/workout tap
const WORKOUTS_PER_AD = 3; // banner after every 3 workouts

// ── Helpers ───────────────────────────────────────────────────────────────────
const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const generateWeekDays = () => {
  const today = new Date();
  const currentDay = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (currentDay === 0 ? 6 : currentDay - 1));

  return DAY_NAMES.map((day, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const isToday = date.toDateString() === today.toDateString();
    return {
      day,
      date: date.getDate(),
      isToday,
      isPast: date < today && !isToday,
    };
  });
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 21) return 'Good Evening';
  return 'Good Night';
};

const WorkoutHomeScreen = props => {
  const navigation = useNavigation();
  const {
    weeklyGoal,
    workoutsCompletedThisWeek,
    currentStreak,
    totalWorkouts,
    getChallengeProgress,
  } = useContext(FitnessItems);

  const [selectedBodyType, setSelectedBodyType] = useState('all');

  // Shared counter: challenge taps + workout taps count together
  const { isLoading: isAdLoading, navigateWithAd } = useFrequencyInterstitial({
    every: INTERSTITIAL_EVERY,
    counterKey: 'workouts',
  });

  // Rewarded unlocks for advanced items
  const { isUnlocked, unlock, showRewardedAd } = useRewardedUnlock();
  const [pendingUnlock, setPendingUnlock] = useState(null); // { kind, item, params }
  const [isRewardLoading, setIsRewardLoading] = useState(false);

  const weekDays = useMemo(generateWeekDays, []);

  const filteredBodyTypes = useMemo(() => {
    if (selectedBodyType === 'all') return bodyTypes;
    return bodyTypes.filter(bt => bt.id === selectedBodyType);
  }, [selectedBodyType]);

  const workoutFeed = useMemo(
    () => withInFeedAds(filteredBodyTypes, WORKOUTS_PER_AD, 'workout-ad'),
    [filteredBodyTypes],
  );

  // Guard against a 0 / missing weekly goal (avoids NaN% / Infinity%)
  const weeklyProgress =
    weeklyGoal > 0
      ? Math.min(((workoutsCompletedThisWeek || 0) / weeklyGoal) * 100, 100)
      : 0;

  const handleBodyTypePress = useCallback(
    item => {
      const exercises = getExercisesByIds(item.exerciseIds);
      const params = {
        id: item.id,
        name: item.name,
        image: item.image,
        description: item.description,
        duration: calculateTotalDuration(item.exerciseIds),
        calories: calculateTotalCalories(item.exerciseIds),
        totalExercises: exercises.length,
        exercises,
        difficulty: item.difficulty,
        isChallenge: false,
      };

      // Advanced + still locked → rewarded flow (no interstitial)
      if (requiresRewardedUnlock(item) && !isUnlocked(item.id)) {
        setPendingUnlock({ kind: 'workout', item, params });
        return;
      }
      navigateWithAd(() => navigation.navigate('Workout', params));
    },
    [navigation, navigateWithAd, isUnlocked],
  );

  const handleChallengePress = useCallback(
    item => {
      const exercises = getExercisesByIds(item.exerciseIds);
      const progress = getChallengeProgress(item.id);
      const params = {
        id: item.id,
        name: item.name,
        image: item.image,
        description: item.description,
        duration: calculateTotalDuration(item.exerciseIds),
        calories: calculateTotalCalories(item.exerciseIds),
        totalExercises: exercises.length,
        exercises,
        difficulty: item.difficulty,
        isChallenge: true,
        durationDays: item.durationDays,
        badge: item.badge,
        progress,
      };

      // A started challenge stays open; otherwise advanced ones need a reward
      if (requiresRewardedUnlock(item) && !progress && !isUnlocked(item.id)) {
        setPendingUnlock({ kind: 'challenge', item, params });
        return;
      }
      navigateWithAd(() => navigation.navigate('Workout', params));
    },
    [navigation, navigateWithAd, getChallengeProgress, isUnlocked],
  );

  // User agreed to watch the rewarded ad
  const handleWatchRewarded = useCallback(async () => {
    if (!pendingUnlock) return;
    const { kind, item, params } = pendingUnlock;

    // Close the prompt first – a full-screen ad can't open over a Modal on iOS
    setPendingUnlock(null);
    setIsRewardLoading(true);

    const result = await showRewardedAd(
      kind === 'challenge' ? 'challenges' : 'bodyFocus',
      { onLoaded: () => setIsRewardLoading(false) },
    );
    setIsRewardLoading(false);

    if (result === 'earned') {
      await unlock(item.id);
      navigation.navigate('Workout', params);
    } else if (result === 'unavailable') {
      // No ad to show (no fill / offline) – don't block the user
      navigation.navigate('Workout', params);
    } else {
      Alert.alert(
        'Not unlocked',
        'Watch the full ad to unlock this ' +
          (kind === 'challenge' ? 'challenge.' : 'workout.'),
      );
    }
  }, [pendingUnlock, showRewardedAd, unlock, navigation]);

  const openDrawer = () => {
    if (props?.props?.navigation?.openDrawer) {
      props.props.navigation.openDrawer();
    } else if (props?.navigation?.openDrawer) {
      props.navigation.openDrawer();
    }
  };

  const renderChallengeCard = item => {
    const progress = getChallengeProgress(item.id);
    const isStarted = !!progress;
    const isLocked =
      requiresRewardedUnlock(item) && !isStarted && !isUnlocked(item.id);
    const completedDays = progress?.completedDays?.length || 0;
    const progressPercent =
      isStarted && item.durationDays > 0
        ? Math.min((completedDays / item.durationDays) * 100, 100)
        : 0;

    return (
      <Pressable
        key={item.id}
        style={styles.challengeCard}
        onPress={() => handleChallengePress(item)}
      >
        <Image source={{ uri: item.image }} style={styles.challengeImage} />
        <View style={styles.challengeOverlay} />

        <View style={styles.challengeBadge}>
          <Text style={styles.challengeBadgeText}>
            {item.durationDays} Days
          </Text>
        </View>

        {isLocked && (
          <View style={adStyles.lockPill}>
            <Feather name="lock" size={11} color="#FFFFFF" />
            <Text style={adStyles.lockPillText}>Unlock</Text>
          </View>
        )}

        {isStarted && (
          <View style={styles.progressBadge}>
            <Text style={styles.progressBadgeText}>
              Day {progress.currentDay}
            </Text>
          </View>
        )}

        <View style={styles.challengeContent}>
          <Text style={styles.challengeTitle} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.challengeSubtitle} numberOfLines={2}>
            {item.description}
          </Text>

          {isStarted && (
            <View style={styles.challengeProgressBar}>
              <View
                style={[
                  styles.challengeProgressFill,
                  { width: `${progressPercent}%` },
                ]}
              />
            </View>
          )}

          <View style={styles.challengeMeta}>
            <View style={styles.metaItem}>
              <Feather name="activity" size={12} color="#FFFFFF" />
              <Text style={styles.challengeMetaText}>
                {item.exerciseIds.length} exercises
              </Text>
            </View>
            <View
              style={[
                styles.difficultyBadge,
                { backgroundColor: getDifficultyColor(item.difficulty) },
              ]}
            >
              <Text style={styles.difficultyText}>{item.difficulty}</Text>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAFAFA" />
      <AdLoadingOverlay visible={isAdLoading} message="Loading..." />

      <RewardedUnlockModal
        visible={!!pendingUnlock}
        itemName={pendingUnlock?.item?.name}
        itemType={pendingUnlock?.kind === 'challenge' ? 'challenge' : 'workout'}
        onWatch={handleWatchRewarded}
        onClose={() => setPendingUnlock(null)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        // index 5 = the "Body Focus" chip section below (keep in sync)
        stickyHeaderIndices={[5]}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 0 ── Top bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeftContainer}>
            <Pressable
              style={styles.drawerIconBtn}
              onPress={openDrawer}
              hitSlop={8}
            >
              <Feather name="menu" size={22} color="#1A1A1A" />
            </Pressable>
            <View style={styles.topBarLeft}>
              <Text style={styles.greetingText}>{getGreeting()}</Text>
            </View>
          </View>
          <View style={styles.topBarRight}>
            {/* Bell no longer opens the drawer – hook up notifications here */}
            <Pressable style={styles.headerIconBtn} hitSlop={8}>
              <Feather name="bell" size={20} color="#1A1A1A" />
            </Pressable>
          </View>
        </View>

        {/* 1 ── Health Connect */}
        <HealthConnectCard />

        {/* 2 ── Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF3E0' }]}>
              <Text style={styles.statIconText}>🔥</Text>
            </View>
            <View>
              <Text style={styles.statValue}>{currentStreak || 0}</Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: '#E3F2FD' }]}>
              <Text style={styles.statIconText}>💪</Text>
            </View>
            <View>
              <Text style={styles.statValue}>{totalWorkouts || 0}</Text>
              <Text style={styles.statLabel}>Workouts</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: '#E8F5E9' }]}>
              <Text style={styles.statIconText}>🎯</Text>
            </View>
            <View>
              <Text style={styles.statValue}>
                {workoutsCompletedThisWeek || 0}/{weeklyGoal || 0}
              </Text>
              <Text style={styles.statLabel}>This Week</Text>
            </View>
          </View>
        </View>

        {/* 3 ── Weekly goal */}
        <View style={styles.weeklyGoalCard}>
          <View style={styles.goalHeader}>
            <View>
              <Text style={styles.goalLabel}>Weekly Goal</Text>
              <Text style={styles.goalProgress}>
                {workoutsCompletedThisWeek || 0} of {weeklyGoal || 0} workouts
                completed
              </Text>
            </View>
            <Pressable style={styles.editBtn} hitSlop={8}>
              <Feather name="edit-2" size={16} color="#0066FF" />
            </Pressable>
          </View>

          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <View
                style={[styles.progressFill, { width: `${weeklyProgress}%` }]}
              />
            </View>
            <Text style={styles.progressPercent}>
              {Math.round(weeklyProgress)}%
            </Text>
          </View>

          <View style={styles.daySelector}>
            {weekDays.map((item, index) => (
              <View key={`day-${index}`} style={styles.dayItem}>
                <Text style={styles.dayText}>{item.day}</Text>
                <View
                  style={[
                    styles.dayNum,
                    item.isPast && styles.dayNumPast,
                    item.isToday && styles.dayNumSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumText,
                      item.isToday && styles.dayNumTextSelected,
                    ]}
                  >
                    {item.date}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* 4 ── Challenges */}
        <View>
          <View style={styles.sectionHeaderWithAction}>
            <Text style={styles.sectionTitle}>🔥 Challenges</Text>
            <Pressable hitSlop={8}>
              <Text style={styles.seeAllText}>See All</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.challengeList}
          >
            {challenges.map(renderChallengeCard)}
          </ScrollView>
        </View>

        {/* 5 ── Body focus chips (sticky) */}
        <View style={styles.stickyChipSection}>
          <View style={styles.sectionHeaderWithAction}>
            <Text style={styles.sectionTitle}>Body Focus</Text>
            <Pressable hitSlop={8}>
              <Text style={styles.seeAllText}>See All</Text>
            </Pressable>
          </View>

          <View style={styles.chipRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipContainer}
            >
              <Pressable
                style={[
                  styles.chipItem,
                  selectedBodyType === 'all' && styles.chipItemSelected,
                ]}
                onPress={() => setSelectedBodyType('all')}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    selectedBodyType === 'all' && styles.chipLabelSelected,
                  ]}
                >
                  All
                </Text>
              </Pressable>

              {bodyTypes.map(bt => (
                <Pressable
                  key={bt.id}
                  style={[
                    styles.chipItem,
                    selectedBodyType === bt.id && styles.chipItemSelected,
                  ]}
                  onPress={() => setSelectedBodyType(bt.id)}
                >
                  <Text style={styles.chipIcon}>{bt.icon}</Text>
                  <Text
                    style={[
                      styles.chipLabel,
                      selectedBodyType === bt.id && styles.chipLabelSelected,
                    ]}
                  >
                    {bt.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* 6 ── Workouts (banner after every 3) */}
        <View style={styles.workoutsContainer}>
          {workoutFeed.map(entry => {
            if (entry.type === 'ad') {
              return (
                <View key={entry.id} style={adStyles.inFeedAdContainer}>
                  <BannerAdComponent
                    size={BannerAdSize.MEDIUM_RECTANGLE}
                    unitId={getBannerUnitId('workouts', entry.adIndex)}
                    containerStyle={adStyles.inFeedAd}
                  />
                </View>
              );
            }

            const item = entry.item;
            const isLocked =
              requiresRewardedUnlock(item) && !isUnlocked(item.id);
            return (
              <Pressable
                key={item.id}
                style={styles.workoutCard}
                onPress={() => handleBodyTypePress(item)}
              >
                <Image
                  source={{ uri: item.image }}
                  style={styles.workoutImage}
                />

                <View style={styles.workoutContent}>
                  <View style={styles.workoutInfo}>
                    <View style={styles.workoutTitleRow}>
                      <Text style={styles.workoutIcon}>{item.icon}</Text>
                      <Text style={styles.workoutTitle} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                    <Text style={styles.workoutSubtitle} numberOfLines={2}>
                      {item.description}
                    </Text>

                    <View style={styles.workoutMeta}>
                      <View style={styles.metaItem}>
                        <Feather name="clock" size={14} color="#8E8E93" />
                        <Text style={styles.workoutMetaText}>
                          {calculateTotalDuration(item.exerciseIds)} mins
                        </Text>
                      </View>
                      <View style={styles.metaDivider} />
                      <View style={styles.metaItem}>
                        <Feather name="activity" size={14} color="#8E8E93" />
                        <Text style={styles.workoutMetaText}>
                          {item.exerciseIds.length} exercises
                        </Text>
                      </View>
                      <View style={styles.metaDivider} />
                      <View
                        style={[
                          styles.workoutDifficultyBadge,
                          {
                            backgroundColor: `${getDifficultyColor(
                              item.difficulty,
                            )}20`,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.workoutDifficultyText,
                            { color: getDifficultyColor(item.difficulty) },
                          ]}
                        >
                          {item.difficulty}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.workoutAction}>
                    {isLocked ? (
                      <Feather name="lock" size={20} color="#0066FF" />
                    ) : (
                      <MaterialCommunityIcons
                        name="lightning-bolt"
                        size={24}
                        color="#0066FF"
                      />
                    )}
                  </View>
                </View>
              </Pressable>
            );
          })}

          <View style={{ height: 100 }} />
        </View>
      </ScrollView>

      {/* Rewarded ad loader – a plain View (not a Modal) so the ad can open */}
      {isRewardLoading && (
        <View style={adStyles.rewardLoader}>
          <View style={adStyles.rewardLoaderCard}>
            <ActivityIndicator size="large" color="#0066FF" />
            <Text style={adStyles.rewardLoaderText}>Loading ad...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

export default WorkoutHomeScreen;

// In-feed ad styles (kept here so WorkoutHomeScreen.styles stays unchanged)
const adStyles = StyleSheet.create({
  inFeedAdContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  inFeedAd: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },

  // "Unlock" pill on locked challenge cards
  lockPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  lockPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },

  // Full-screen loader while the rewarded ad loads
  rewardLoader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 20,
    zIndex: 20,
  },
  rewardLoaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  rewardLoaderText: {
    marginTop: 12,
    fontSize: 15,
    color: '#333333',
  },
});
