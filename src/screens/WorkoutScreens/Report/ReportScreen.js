// screens/Report/ReportScreen.js
import React, { useContext, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import Feather from 'react-native-vector-icons/Feather';
import { BannerAdSize } from 'react-native-google-mobile-ads';

import { FitnessItems } from '../../context/Context';
import { BannerAdComponent } from '../../components/molecules/ads';
import { getBannerUnitId } from '../../utils/adUnits';

const PRIMARY = '#0066FF';
const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// BMI scale shown on the bar (15 → 40)
const BMI_MIN = 15;
const BMI_MAX = 40;
const BMI_BANDS = [
  { upTo: 18.5, label: 'Underweight', color: '#4FC3F7' },
  { upTo: 25, label: 'Healthy weight', color: '#4CAF50' },
  { upTo: 30, label: 'Overweight', color: '#FFB300' },
  { upTo: BMI_MAX, label: 'Obese', color: '#E53935' },
];

const getBmiBand = bmi =>
  BMI_BANDS.find(b => bmi < b.upTo) || BMI_BANDS[BMI_BANDS.length - 1];

const toNumber = v => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

const buildWeek = () => {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
  return DAY_NAMES.map((name, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const isToday = d.toDateString() === today.toDateString();
    return {
      name,
      date: d.getDate(),
      isToday,
      isFuture: d > today && !isToday,
    };
  });
};

const StatCard = ({ icon, value, label, tint }) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: tint }]}>{icon}</View>
    <Text style={styles.statValue} numberOfLines={1}>
      {value}
    </Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const ReportScreen = () => {
  const {
    workout,
    calories,
    minutes,
    weight,
    BMI,
    currentStreak,
    weeklyGoal,
    workoutsCompletedThisWeek,
  } = useContext(FitnessItems);

  const week = useMemo(buildWeek, []);
  const bmi = toNumber(BMI);
  const band = getBmiBand(bmi);
  const bmiPosition =
    ((Math.min(Math.max(bmi, BMI_MIN), BMI_MAX) - BMI_MIN) /
      (BMI_MAX - BMI_MIN)) *
    100;

  const goal = toNumber(weeklyGoal);
  const doneThisWeek = toNumber(workoutsCompletedThisWeek);
  const goalProgress = goal > 0 ? Math.min(doneThisWeek / goal, 1) : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <Text style={styles.header}>Report</Text>
        <Text style={styles.subHeader}>Your progress at a glance</Text>

        {/* ── Totals ── */}
        <View style={styles.statsRow}>
          <StatCard
            icon={<FontAwesome5 name="medal" size={18} color={PRIMARY} />}
            tint="#E3F2FD"
            value={toNumber(workout)}
            label="Workouts"
          />
          <StatCard
            icon={<FontAwesome5 name="fire-alt" size={18} color="#FF9800" />}
            tint="#FFF3E0"
            value={Math.round(toNumber(calories))}
            label="Kcal"
          />
          <StatCard
            icon={<Feather name="clock" size={18} color="#4CAF50" />}
            tint="#E8F5E9"
            value={Math.round(toNumber(minutes))}
            label="Minutes"
          />
        </View>

        {/* ── This week ── */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>This week</Text>
            {goal > 0 && (
              <Text style={styles.cardHint}>
                {doneThisWeek}/{goal} workouts
              </Text>
            )}
          </View>

          {goal > 0 && (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${goalProgress * 100}%` },
                ]}
              />
            </View>
          )}

          <View style={styles.weekRow}>
            {week.map((d, i) => (
              <View key={i} style={styles.dayItem}>
                <Text style={styles.dayName}>{d.name}</Text>
                <View style={[styles.dayCircle, d.isToday && styles.dayToday]}>
                  <Text
                    style={[
                      styles.dayNum,
                      d.isFuture && styles.dayFuture,
                      d.isToday && styles.dayTodayText,
                    ]}
                  >
                    {d.date}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.streakRow}>
            <View style={styles.streakIcon}>
              <FontAwesome5 name="fire-alt" size={18} color="#FF6B35" />
            </View>
            <View style={styles.flex}>
              <Text style={styles.streakValue}>
                {toNumber(currentStreak)} day streak
              </Text>
              <Text style={styles.cardHint}>
                {toNumber(currentStreak) > 0
                  ? 'Keep it going – work out today!'
                  : 'Complete a workout to start your streak.'}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Weight ── */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Weight</Text>
            <Pressable style={styles.pillButton} hitSlop={6}>
              <Feather name="plus" size={14} color="#FFFFFF" />
              <Text style={styles.pillButtonText}>Log</Text>
            </Pressable>
          </View>
          <View style={styles.weightRow}>
            <Text style={styles.bigValue}>
              {toNumber(weight) > 0 ? toNumber(weight) : '--'}
            </Text>
            <Text style={styles.bigUnit}>kg</Text>
          </View>
          <Text style={styles.cardHint}>
            Log your weight after workouts to see your trend here.
          </Text>
        </View>

        {/* ── BMI ── */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>BMI</Text>
            <Pressable style={styles.pillButton} hitSlop={6}>
              <Feather name="edit-2" size={12} color="#FFFFFF" />
              <Text style={styles.pillButtonText}>Edit</Text>
            </Pressable>
          </View>

          {bmi > 0 ? (
            <>
              <View style={styles.bmiValueRow}>
                <Text style={styles.bigValue}>{bmi.toFixed(1)}</Text>
                <View
                  style={[styles.bmiBadge, { backgroundColor: band.color }]}
                >
                  <Text style={styles.bmiBadgeText}>{band.label}</Text>
                </View>
              </View>

              <View style={styles.bmiBar}>
                {BMI_BANDS.map((b, i) => {
                  const from = i === 0 ? BMI_MIN : BMI_BANDS[i - 1].upTo;
                  return (
                    <View
                      key={b.label}
                      style={[
                        styles.bmiSegment,
                        { flex: b.upTo - from, backgroundColor: b.color },
                      ]}
                    />
                  );
                })}
                <View style={[styles.bmiMarker, { left: `${bmiPosition}%` }]} />
              </View>
              <View style={styles.bmiScale}>
                {[BMI_MIN, 18.5, 25, 30, BMI_MAX].map((v, i, arr) => {
                  const pct = ((v - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100;
                  const edge =
                    i === 0
                      ? styles.scaleFirst
                      : i === arr.length - 1
                      ? styles.scaleLast
                      : null;
                  return (
                    <Text
                      key={v}
                      style={[styles.bmiScaleText, { left: `${pct}%` }, edge]}
                    >
                      {v}
                    </Text>
                  );
                })}
              </View>
            </>
          ) : (
            <Text style={[styles.cardHint, styles.mt8]}>
              Add your height and weight to calculate your BMI.
            </Text>
          )}
        </View>

        {/* ── Ad ── */}
        <View style={styles.adWrap}>
          <BannerAdComponent
            size={BannerAdSize.MEDIUM_RECTANGLE}
            unitId={getBannerUnitId('workouts', 0)}
            containerStyle={styles.adInner}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ReportScreen;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mt8: { marginTop: 8 },
  container: { flex: 1, backgroundColor: '#F4F6FA' },
  scroll: { paddingHorizontal: 20, paddingBottom: 110 },

  header: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1A1A',
    marginTop: 12,
  },
  subHeader: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 2,
    marginBottom: 18,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statCard: {
    width: '31.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },

  // Cards
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  cardHint: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EEF2F8',
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: PRIMARY,
  },

  // Week
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  dayItem: { alignItems: 'center' },
  dayName: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 6,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayToday: { backgroundColor: PRIMARY },
  dayNum: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  dayFuture: { color: '#C4C4C4' },
  dayTodayText: { color: '#FFFFFF' },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
  },
  streakIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  streakValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },

  // Weight / BMI
  pillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  pillButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 10,
  },
  bigValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  bigUnit: {
    fontSize: 16,
    color: '#8E8E93',
    marginLeft: 6,
    marginBottom: 6,
  },
  bmiValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  bmiBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginLeft: 12,
  },
  bmiBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  bmiBar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'visible',
    marginTop: 16,
  },
  bmiSegment: {
    height: 10,
  },
  bmiMarker: {
    position: 'absolute',
    top: -5,
    width: 6,
    height: 20,
    marginLeft: -3,
    borderRadius: 3,
    backgroundColor: '#1A1A1A',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bmiScale: {
    height: 16,
    marginTop: 6,
  },
  bmiScaleText: {
    position: 'absolute',
    width: 32,
    marginLeft: -16,
    textAlign: 'center',
    fontSize: 11,
    color: '#8E8E93',
  },
  scaleFirst: { marginLeft: 0, textAlign: 'left' },
  scaleLast: { marginLeft: -32, textAlign: 'right' },

  adWrap: {
    alignItems: 'center',
    marginTop: 4,
  },
  adInner: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    overflow: 'hidden',
  },
});
