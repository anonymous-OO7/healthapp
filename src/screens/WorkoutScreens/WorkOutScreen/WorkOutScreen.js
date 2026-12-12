import React, {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
  useCallback,
} from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
  StatusBar,
  Animated,
  InteractionManager,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';
import AntDesign from 'react-native-vector-icons/AntDesign';
import { BannerAdSize } from 'react-native-google-mobile-ads';

import { FitnessItems } from '../../../context/Context.js';
import {
  formatExerciseValue,
  getDifficultyColor,
  getExercisesByIds,
  calculateTotalDuration,
  calculateTotalCalories,
} from '../../../utils/exerciseHelper.js';
import ExerciseMedia from '../../../components/atoms/ExerciseMedia';
import challenges from '../../../assets/data/challenges';
import { BannerAdComponent } from '../../../components/molecules/ads';
import { getBannerUnitId, withInFeedAds } from '../../../utils/adUnits';

// ── Layout constants ──────────────────────────────────────────────────────────
const HEADER_HEIGHT = 340; // full image height
const SHEET_OVERLAP = 28; // how far the content sheet overlaps the image
const BAR_HEIGHT = 56; // collapsed top bar height (below status bar)
const INFO_GAP = 20; // gap between info block and sheet
const DAY_SIZE = 38;
const DAY_GAP = 8;
const EXERCISES_PER_AD = 3; // banner after every 3 exercises

const INTENSITY_COLORS = {
  light: '#4CAF50',
  medium: '#FF9800',
  high: '#F44336',
};

// ── Memoised rows (only re-render when their own data changes) ──────────────
const ExerciseRow = memo(({ item, index, isCompleted, showMedia }) => (
  <View style={styles.exerciseCard}>
    <View style={styles.exerciseIndex}>
      <Text style={styles.exerciseIndexText}>{index + 1}</Text>
    </View>

    {/* Media mounts after the screen transition finishes – keeps it smooth */}
    {showMedia ? (
      <ExerciseMedia exercise={item} style={styles.exerciseImage} paused />
    ) : (
      <View style={styles.exerciseImage} />
    )}

    <View style={styles.exerciseInfo}>
      <Text style={styles.exerciseName} numberOfLines={1}>
        {item.name}
      </Text>
      <View style={styles.exerciseValueContainer}>
        <Feather
          name={item.type === 'time' ? 'clock' : 'repeat'}
          size={14}
          color="#8E8E93"
        />
        <Text style={styles.exerciseValue}>
          {formatExerciseValue(item.type, item.value)}
        </Text>
        <View style={styles.caloriesBadge}>
          <Feather name="zap" size={10} color="#FF9800" />
          <Text style={styles.caloriesText}>{item.calories} cal</Text>
        </View>
      </View>
    </View>

    {isCompleted && (
      <View style={styles.completedBadge}>
        <AntDesign name="checkcircle" size={22} color="#4CAF50" />
      </View>
    )}
  </View>
));

const DayCircle = memo(({ day, isCompleted, isCurrent }) => (
  <View
    style={[
      styles.dayCircle,
      isCompleted && styles.dayCircleCompleted,
      isCurrent && styles.dayCircleCurrent,
    ]}
  >
    {isCompleted ? (
      <AntDesign name="check" size={14} color="#FFFFFF" />
    ) : (
      <Text
        style={[styles.dayCircleText, isCurrent && styles.dayCircleTextCurrent]}
      >
        {day}
      </Text>
    )}
  </View>
));

// ── Screen ────────────────────────────────────────────────────────────────────
const WorkOutScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { completed, resetSession, startChallenge, getChallengeProgress } =
    useContext(FitnessItems);

  const {
    id,
    name,
    image,
    description,
    duration,
    calories,
    totalExercises,
    exercises = [],
    difficulty,
    isChallenge,
    durationDays = 0,
    badge,
  } = route.params || {};

  // ── Challenge state ─────────────────────────────────────────────────────
  const challengeProgress = isChallenge ? getChallengeProgress(id) : null;
  const currentDay = Math.min(
    Math.max(challengeProgress?.currentDay || 1, 1),
    durationDays || 1,
  );
  const completedDays = challengeProgress?.completedDays;

  // Use the day's own plan when the challenge has one (e.g. 7 Day Ab Challenge)
  const dayPlan = useMemo(() => {
    if (!isChallenge) return null;
    const challenge = challenges.find(c => c.id === id);
    return challenge?.dailyPlan?.find(p => p.day === currentDay) || null;
  }, [isChallenge, id, currentDay]);

  const dayExercises = useMemo(
    () => (dayPlan ? getExercisesByIds(dayPlan.exerciseIds) : exercises),
    [dayPlan, exercises],
  );

  const stats = useMemo(
    () =>
      dayPlan
        ? {
            duration: calculateTotalDuration(dayPlan.exerciseIds),
            calories: calculateTotalCalories(dayPlan.exerciseIds),
            count: dayExercises.length,
          }
        : { duration, calories, count: totalExercises ?? exercises.length },
    [dayPlan, dayExercises, duration, calories, totalExercises, exercises],
  );

  const exerciseFeed = useMemo(
    () => withInFeedAds(dayExercises, EXERCISES_PER_AD, 'exercise-ad'),
    [dayExercises],
  );

  const completedSet = useMemo(() => new Set(completed || []), [completed]);
  const completedDaySet = useMemo(
    () => new Set(completedDays),
    [completedDays],
  );
  const days = useMemo(
    () => Array.from({ length: durationDays }, (_, i) => i + 1),
    [durationDays],
  );

  // ── Defer heavy media until navigation animation is done ───────────────
  const [showMedia, setShowMedia] = useState(false);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() =>
      setShowMedia(true),
    );
    return () => task.cancel();
  }, []);

  // ── Scroll-driven animation values (all on the native thread) ──────────
  const scrollY = useRef(new Animated.Value(0)).current;
  const [infoHeight, setInfoHeight] = useState(70);

  const topBarHeight = insets.top + BAR_HEIGHT;
  // Scroll distance at which the sheet reaches the bottom of the top bar
  const collapseAt = HEADER_HEIGHT - SHEET_OVERLAP - topBarHeight;
  // Where the back+title row starts (just above the info block)
  const rowStartY =
    HEADER_HEIGHT -
    SHEET_OVERLAP -
    INFO_GAP -
    infoHeight -
    BAR_HEIGHT -
    insets.top;

  const anim = useMemo(() => {
    const fadeStart = collapseAt * 0.6;
    return {
      imageTranslate: scrollY.interpolate({
        inputRange: [-HEADER_HEIGHT, 0, HEADER_HEIGHT],
        outputRange: [HEADER_HEIGHT / 2, 0, -HEADER_HEIGHT / 2],
        extrapolate: 'clamp',
      }),
      imageScale: scrollY.interpolate({
        inputRange: [-HEADER_HEIGHT, 0],
        outputRange: [2, 1],
        extrapolate: 'clamp',
      }),
      overlayOpacity: scrollY.interpolate({
        inputRange: [0, collapseAt],
        outputRange: [0, 0.35],
        extrapolate: 'clamp',
      }),
      infoOpacity: scrollY.interpolate({
        inputRange: [0, collapseAt * 0.45],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
      rowTranslate: scrollY.interpolate({
        inputRange: [0, collapseAt],
        outputRange: [Math.max(rowStartY, 0), 0],
        extrapolate: 'clamp',
      }),
      lightOpacity: scrollY.interpolate({
        inputRange: [fadeStart, collapseAt],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
      darkOpacity: scrollY.interpolate({
        inputRange: [fadeStart, collapseAt],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    };
  }, [scrollY, collapseAt, rowStartY]);

  // Status bar text colour flips only when crossing the threshold
  const isCollapsedRef = useRef(false);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: e => {
          const collapsed = e.nativeEvent.contentOffset.y > collapseAt * 0.8;
          if (collapsed !== isCollapsedRef.current) {
            isCollapsedRef.current = collapsed;
            StatusBar.setBarStyle(
              collapsed ? 'dark-content' : 'light-content',
              true,
            );
          }
        },
      }),
    [scrollY, collapseAt],
  );

  // Restore status bar when leaving the screen
  useEffect(() => {
    StatusBar.setBarStyle('light-content');
    return () => StatusBar.setBarStyle('dark-content');
  }, []);

  // ── Auto-scroll the day strip to the current day ────────────────────────
  const dayScrollRef = useRef(null);
  const onDayStripLayout = useCallback(() => {
    const x = Math.max(0, (currentDay - 3) * (DAY_SIZE + DAY_GAP));
    dayScrollRef.current?.scrollTo({ x, animated: false });
  }, [currentDay]);

  // ── Actions ─────────────────────────────────────────────────────────────
  const handleStartWorkout = async () => {
    if (isChallenge && !challengeProgress) {
      await startChallenge(id);
    }
    resetSession();
    navigation.navigate('Fit', {
      exercises: dayExercises,
      workoutId: id,
      workoutName: name,
      isChallenge,
      durationDays,
      currentDay,
      currentIndex: 0,
    });
  };

  const difficultyColor = getDifficultyColor(difficulty);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      {/* ── 1. Parallax image (moves up at half speed, hides behind sheet) ── */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.header,
          {
            transform: [
              { translateY: anim.imageTranslate },
              { scale: anim.imageScale },
            ],
          },
        ]}
      >
        <Animated.Image
          style={styles.headerImage}
          source={{ uri: image }}
          resizeMode="cover"
          fadeDuration={0}
        />
        <View style={styles.headerGradient} />
        <Animated.View
          style={[styles.headerDim, { opacity: anim.overlayOpacity }]}
        />

        {/* Info that fades out as you scroll */}
        <Animated.View
          style={[styles.headerInfo, { opacity: anim.infoOpacity }]}
          onLayout={e => setInfoHeight(e.nativeEvent.layout.height)}
        >
          {isChallenge && (
            <View style={styles.challengeTag}>
              <Text style={styles.challengeTagEmoji}>{badge}</Text>
              <Text style={styles.challengeTagText}>
                {durationDays} Day Challenge
              </Text>
            </View>
          )}
          {!!description && (
            <Text style={styles.headerDescription} numberOfLines={2}>
              {description}
            </Text>
          )}
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.difficultyBadge,
                { backgroundColor: difficultyColor },
              ]}
            >
              <Text style={styles.difficultyText}>{difficulty}</Text>
            </View>
            {dayPlan?.intensity && (
              <View
                style={[
                  styles.difficultyBadge,
                  {
                    backgroundColor:
                      INTENSITY_COLORS[dayPlan.intensity] || '#0066FF',
                    marginLeft: 8,
                  },
                ]}
              >
                <Text style={styles.difficultyText}>
                  {dayPlan.intensity} intensity
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
      </Animated.View>

      {/* ── 2. Scrolling content sheet ── */}
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{
          paddingTop: HEADER_HEIGHT - SHEET_OVERLAP,
        }}
      >
        <View
          style={[
            styles.sheet,
            {
              minHeight: windowHeight - topBarHeight,
              paddingBottom: 110 + insets.bottom,
            },
          ]}
        >
          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIconContainer,
                  { backgroundColor: '#E3F2FD' },
                ]}
              >
                <Feather name="clock" size={20} color="#0066FF" />
              </View>
              <Text style={styles.statValue}>{stats.duration}</Text>
              <Text style={styles.statLabel}>Minutes</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIconContainer,
                  { backgroundColor: '#FFF3E0' },
                ]}
              >
                <Feather name="zap" size={20} color="#FF9800" />
              </View>
              <Text style={styles.statValue}>{stats.calories}</Text>
              <Text style={styles.statLabel}>Calories</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIconContainer,
                  { backgroundColor: '#E8F5E9' },
                ]}
              >
                <Feather name="activity" size={20} color="#4CAF50" />
              </View>
              <Text style={styles.statValue}>{stats.count}</Text>
              <Text style={styles.statLabel}>Exercises</Text>
            </View>
          </View>

          {/* Challenge progress */}
          {isChallenge && durationDays > 0 && (
            <View style={styles.challengeProgressSection}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressSectionTitle}>
                  Challenge Progress
                </Text>
                <Text style={styles.progressCount}>
                  {completedDays?.length}/{durationDays} days
                </Text>
              </View>
              <ScrollView
                ref={dayScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.daysContainer}
                onLayout={onDayStripLayout}
              >
                {days.map(day => (
                  <DayCircle
                    key={day}
                    day={day}
                    isCompleted={completedDaySet.has(day)}
                    isCurrent={day === currentDay}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {/* Exercises */}
          <View style={styles.exerciseSection}>
            <Text style={styles.sectionTitle}>
              {isChallenge ? `Day ${currentDay} Exercises` : 'Exercises'}
            </Text>
            {exerciseFeed.map(entry =>
              entry.type === 'ad' ? (
                // Ads mount after the screen transition, like the media
                showMedia && (
                  <View key={entry.id} style={styles.inFeedAdContainer}>
                    <BannerAdComponent
                      size={BannerAdSize.LARGE_BANNER}
                      unitId={getBannerUnitId('exercises', entry.adIndex)}
                      containerStyle={styles.inFeedAd}
                    />
                  </View>
                )
              ) : (
                <ExerciseRow
                  key={entry.item.id}
                  item={entry.item}
                  index={entry.index}
                  isCompleted={completedSet.has(entry.item.name)}
                  showMedia={showMedia}
                />
              ),
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {/* ── 3. Top bar background (fades in when collapsed) ── */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.topBarBg,
          { height: topBarHeight, opacity: anim.darkOpacity },
        ]}
      />

      {/* ── 4. Back arrow + title on one line, slides up to the top ── */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.titleRow,
          { top: insets.top, transform: [{ translateY: anim.rowTranslate }] },
        ]}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.backButton}
        >
          <Animated.View
            style={[
              styles.backBg,
              styles.backBgLight,
              { opacity: anim.lightOpacity },
            ]}
          />
          <Animated.View
            style={[
              styles.backBg,
              styles.backBgDark,
              { opacity: anim.darkOpacity },
            ]}
          />
          <Animated.View
            style={[styles.backIcon, { opacity: anim.lightOpacity }]}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Animated.View>
          <Animated.View
            style={[styles.backIcon, { opacity: anim.darkOpacity }]}
          >
            <Ionicons name="arrow-back" size={22} color="#1A1A1A" />
          </Animated.View>
        </Pressable>

        <View style={styles.titleWrap} pointerEvents="none">
          <Animated.Text
            numberOfLines={1}
            style={[
              styles.title,
              styles.titleLight,
              { opacity: anim.lightOpacity },
            ]}
          >
            {name}
          </Animated.Text>
          <Animated.Text
            numberOfLines={1}
            style={[
              styles.title,
              styles.titleDark,
              styles.titleOverlay,
              { opacity: anim.darkOpacity },
            ]}
          >
            {name}
          </Animated.Text>
        </View>
      </Animated.View>

      {/* ── 5. Start button ── */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.startButton,
            pressed && { opacity: 0.85 },
          ]}
          onPress={handleStartWorkout}
        >
          <Feather name="play" size={20} color="#FFFFFF" />
          <Text style={styles.startButtonText}>
            {isChallenge ? `START DAY ${currentDay}` : 'START WORKOUT'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default WorkOutScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },

  // Header image
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: HEADER_HEIGHT,
    backgroundColor: '#1A1A1A',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  headerGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  headerDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
  },
  headerInfo: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: SHEET_OVERLAP + INFO_GAP,
  },
  challengeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 102, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  challengeTagEmoji: {
    fontSize: 13,
    marginRight: 6,
  },
  challengeTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  headerDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.88)',
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },

  // Collapsing top bar
  topBarBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E6E6E6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 4,
  },
  titleRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    elevation: 5,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
  },
  backBgLight: {
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  backBgDark: {
    backgroundColor: '#F2F2F4',
  },
  backIcon: {
    position: 'absolute',
  },
  titleWrap: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  titleLight: {
    color: '#FFFFFF',
  },
  titleDark: {
    color: '#1A1A1A',
  },
  titleOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
  },

  // Content sheet
  sheet: {
    backgroundColor: '#FAFAFA',
    borderTopLeftRadius: SHEET_OVERLAP,
    borderTopRightRadius: SHEET_OVERLAP,
    paddingTop: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: '#E6E6E6',
    marginVertical: 6,
  },

  // Challenge progress
  challengeProgressSection: {
    marginTop: 24,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  progressSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  progressCount: {
    fontSize: 13,
    color: '#8E8E93',
  },
  daysContainer: {
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  dayCircle: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    backgroundColor: '#EFEFF2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: DAY_GAP,
  },
  dayCircleCompleted: {
    backgroundColor: '#4CAF50',
  },
  dayCircleCurrent: {
    backgroundColor: '#0066FF',
  },
  dayCircleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
  },
  dayCircleTextCurrent: {
    color: '#FFFFFF',
  },

  // Exercises
  exerciseSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 14,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  exerciseIndex: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  exerciseIndexText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
  },
  exerciseImage: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    overflow: 'hidden',
  },
  exerciseInfo: {
    flex: 1,
    marginLeft: 14,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 6,
  },
  exerciseValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseValue: {
    fontSize: 13,
    color: '#8E8E93',
    marginLeft: 5,
  },
  caloriesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 10,
  },
  caloriesText: {
    fontSize: 10,
    color: '#FF9800',
    fontWeight: '600',
    marginLeft: 3,
  },
  completedBadge: {
    marginLeft: 10,
  },

  // In-feed banner
  inFeedAdContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  inFeedAd: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  startButton: {
    backgroundColor: '#0066FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    borderRadius: 27,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
    letterSpacing: 0.3,
  },
});
