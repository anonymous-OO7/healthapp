import React, { useState, useContext, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Svg, { Circle } from 'react-native-svg';
import {
  responsiveFontSize,
  responsiveWidth,
  responsiveHeight,
} from 'react-native-responsive-dimensions';
import { useTheme } from '../../themes';
import { PrimaryButton } from '../../components/common/AppButton/Button';
import { AuthContext } from '../../setup/app-context-manager/Authcontext';

// ---------- Layout constants ----------
const H_PADDING = responsiveWidth(5);
const RING_SIZE = responsiveWidth(50);
const RING_STROKE = responsiveWidth(3);
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// ---------- Step definitions ----------
const STEPS = [
  {
    key: 'gender',
    type: 'gender',
    title: "What's your gender?",
    subtitle: 'This helps us personalise your plan',
    options: [
      { value: 'male', label: 'Male', icon: 'male' },
      { value: 'female', label: 'Female', icon: 'female' },
    ],
  },
  {
    key: 'goal',
    type: 'list',
    title: 'What is your main goal?',
    subtitle: 'Pick the one that matters most right now',
    options: [
      {
        value: 'lose_weight',
        label: 'Lose Weight',
        sub: 'Burn fat and get leaner',
        icon: 'flame-outline',
      },
      {
        value: 'build_muscle',
        label: 'Build Muscle',
        sub: 'Get stronger and add size',
        icon: 'barbell-outline',
      },
      {
        value: 'keep_fit',
        label: 'Keep Fit',
        sub: 'Stay active and healthy',
        icon: 'heart-outline',
      },
    ],
  },
  {
    key: 'motivation',
    type: 'list',
    title: 'What motivates you the most?',
    subtitle: 'We will keep this in mind',
    options: [
      { value: 'feel_confident', label: 'Feel confident', emoji: '😁' },
      { value: 'release_stress', label: 'Release stress', emoji: '🎈' },
      { value: 'improve_health', label: 'Improve health', emoji: '💪' },
      { value: 'boost_energy', label: 'Boost energy', emoji: '🌞' },
    ],
  },
  {
    key: 'focusArea',
    type: 'list',
    title: 'Choose your focus area',
    subtitle: 'Workouts will target this area more',
    options: [
      { value: 'full_body', label: 'Full Body', icon: 'body-outline' },
      { value: 'arm', label: 'Arm', icon: 'hand-left-outline' },
      { value: 'chest', label: 'Chest', icon: 'shirt-outline' },
      { value: 'abs', label: 'Abs', icon: 'grid-outline' },
      { value: 'leg', label: 'Leg', icon: 'walk-outline' },
    ],
  },
  {
    key: 'pushUpLevel',
    type: 'list',
    title: 'How many push-ups can you do at one time?',
    subtitle: 'Be honest, we will adjust as you go',
    options: [
      {
        value: 'beginner',
        label: 'Beginner',
        sub: '3-5 push-ups',
        emoji: '☝️',
      },
      {
        value: 'intermediate',
        label: 'Intermediate',
        sub: '5-10 push-ups',
        emoji: '✌️',
      },
      { value: 'advanced', label: 'Advanced', sub: 'At least 10', emoji: '👍' },
    ],
  },
];

// Returns the display label for a saved answer
const getAnswerLabel = (answers, key) => {
  const step = STEPS.find(s => s.key === key);
  return step?.options.find(o => o.value === answers[key])?.label;
};

const ProfileOnboardingScreen = () => {
  const { colors, fonts } = useTheme();
  const { saveUserProfile, login } = useContext(AuthContext);
  const styles = createStyles(colors, fonts);

  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);

  const stepData = STEPS[currentStep];
  const selectedValue = answers[stepData.key];
  const isLastStep = currentStep === STEPS.length - 1;
  const progressPercent = ((currentStep + 1) / STEPS.length) * 100;
  const primaryTint = colors.primaryLight || '#F0F6FF';

  // ---------- Generating progress (cleaned up on unmount) ----------
  useEffect(() => {
    if (!isGenerating) return undefined;
    const interval = setInterval(() => {
      setProgress(p => Math.min(p + 2, 100));
    }, 40);
    return () => clearInterval(interval);
  }, [isGenerating]);

  useEffect(() => {
    if (isGenerating && progress >= 100) {
      // Saves token → AppNav switches to AppStack
      login();
    }
  }, [isGenerating, progress, login]);

  // ---------- Handlers ----------
  const handleSelect = value => {
    setAnswers(prev => ({ ...prev, [stepData.key]: value }));
  };

  const finishOnboarding = async () => {
    await saveUserProfile(answers);
    setProgress(0);
    setIsGenerating(true);
  };

  const handleNext = () => {
    if (!selectedValue) return;
    if (isLastStep) {
      finishOnboarding();
    } else {
      setCurrentStep(s => s + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(s => s - 1);
  };

  // ---------- Generating Plan Screen ----------
  if (isGenerating) {
    const checks = [
      {
        label: 'Analysing your goal',
        value: getAnswerLabel(answers, 'goal') || 'Personalised',
        doneAt: 30,
      },
      {
        label: 'Setting your focus area',
        value: getAnswerLabel(answers, 'focusArea') || 'Full Body',
        doneAt: 60,
      },
      {
        label: 'Adjusting your fitness level',
        value: getAnswerLabel(answers, 'pushUpLevel') || 'Beginner',
        doneAt: 90,
      },
    ];

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar backgroundColor={colors.white} barStyle="dark-content" />
        <View style={styles.generatingWrap}>
          <Text style={styles.generatingTitle}>Creating your plan</Text>
          <Text style={styles.generatingSub}>
            Preparing a plan based on your answers…
          </Text>

          {/* Progress ring */}
          <View style={styles.ringWrap}>
            <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={colors.lightGrey || '#EAEAEA'}
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={colors.buttonPrimary}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress / 100)}
              />
            </Svg>
            <Text style={styles.percentText}>{progress}%</Text>
          </View>

          {/* Checklist */}
          <View style={styles.checkList}>
            {checks.map(item => {
              const done = progress >= item.doneAt;
              return (
                <View key={item.label} style={styles.checkItem}>
                  <Icon
                    name={done ? 'checkmark-circle' : 'ellipse-outline'}
                    size={responsiveFontSize(2.6)}
                    color={
                      done
                        ? colors.buttonPrimary
                        : colors.lightGrey || '#CFCFCF'
                    }
                  />
                  <Text style={styles.checkText}>
                    {item.label}:{' '}
                    <Text style={styles.checkHighlight}>{item.value}</Text>
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Option renderers ----------
  const renderGender = () => (
    <View style={styles.genderRow}>
      {stepData.options.map(opt => {
        const selected = selectedValue === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            activeOpacity={0.85}
            onPress={() => handleSelect(opt.value)}
            style={[
              styles.genderCard,
              selected && {
                borderColor: colors.buttonPrimary,
                backgroundColor: primaryTint,
              },
            ]}
          >
            <View
              style={[
                styles.genderIconWrap,
                selected && { backgroundColor: colors.buttonPrimary },
              ]}
            >
              <Icon
                name={opt.icon}
                size={responsiveWidth(12)}
                color={selected ? colors.white : colors.buttonPrimary}
              />
            </View>
            <Text style={styles.genderLabel}>{opt.label}</Text>
            <Icon
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={responsiveFontSize(2.8)}
              color={
                selected ? colors.buttonPrimary : colors.lightGrey || '#CFCFCF'
              }
              style={styles.genderCheck}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderList = () => (
    <View>
      {stepData.options.map(opt => {
        const selected = selectedValue === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            activeOpacity={0.85}
            onPress={() => handleSelect(opt.value)}
            style={[
              styles.optionCard,
              selected && {
                borderColor: colors.buttonPrimary,
                backgroundColor: primaryTint,
              },
            ]}
          >
            {/* Leading: emoji or icon */}
            {(opt.emoji || opt.icon) && (
              <View style={styles.leadingWrap}>
                {opt.emoji ? (
                  <Text style={styles.emoji}>{opt.emoji}</Text>
                ) : (
                  <Icon
                    name={opt.icon}
                    size={responsiveFontSize(2.8)}
                    color={colors.buttonPrimary}
                  />
                )}
              </View>
            )}

            {/* Label + optional sub text */}
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionLabel}>{opt.label}</Text>
              {!!opt.sub && <Text style={styles.optionSub}>{opt.sub}</Text>}
            </View>

            {/* Trailing radio */}
            <Icon
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={responsiveFontSize(2.8)}
              color={
                selected ? colors.buttonPrimary : colors.lightGrey || '#CFCFCF'
              }
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor={colors.white} barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          disabled={currentStep === 0}
          style={styles.headerSide}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          {currentStep > 0 && (
            <Icon
              name="chevron-back"
              size={responsiveFontSize(3)}
              color={colors.black}
            />
          )}
        </TouchableOpacity>

        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${progressPercent}%`,
                backgroundColor: colors.buttonPrimary,
              },
            ]}
          />
        </View>

        <TouchableOpacity
          onPress={finishOnboarding}
          style={[styles.headerSide, styles.headerSideRight]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Step counter + title */}
      <View style={styles.titleWrap}>
        <Text style={styles.stepCounter}>
          Step {currentStep + 1} of {STEPS.length}
        </Text>
        <Text style={styles.title}>{stepData.title}</Text>
        {!!stepData.subtitle && (
          <Text style={styles.subtitle}>{stepData.subtitle}</Text>
        )}
      </View>

      {/* Options */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {stepData.type === 'gender' ? renderGender() : renderList()}
      </ScrollView>

      {/* Footer Button (disabled until an option is picked) */}
      <View
        style={[styles.footer, !selectedValue && styles.footerDisabled]}
        pointerEvents={selectedValue ? 'auto' : 'none'}
      >
        <PrimaryButton
          onPress={handleNext}
          title={isLastStep ? 'Finish' : 'Next'}
          backgroundColor={colors.buttonPrimary}
        />
      </View>
    </SafeAreaView>
  );
};

export default ProfileOnboardingScreen;

// ---------------- Styles ----------------
const createStyles = (colors, fonts) => {
  const light = fonts?.light || 'Poppins-Light';
  const regular = fonts?.regular || 'Poppins-Regular';
  const grey = colors.grey || '#888888';
  const border = colors.lightGrey || '#EFEFEF';
  const cardBg = colors.imageBackground || '#F8F8F8';

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.white },

    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: H_PADDING,
      paddingVertical: responsiveHeight(1.5),
    },
    headerSide: {
      width: responsiveWidth(12),
      justifyContent: 'center',
    },
    headerSideRight: { alignItems: 'flex-end' },
    progressBarBg: {
      flex: 1,
      height: responsiveHeight(0.7),
      backgroundColor: border,
      borderRadius: 100,
      overflow: 'hidden',
    },
    progressBarFill: { height: '100%', borderRadius: 100 },
    skipText: {
      color: grey,
      fontFamily: regular,
      fontSize: responsiveFontSize(1.8),
    },

    // Title
    titleWrap: {
      paddingHorizontal: H_PADDING,
      marginTop: responsiveHeight(1.5),
      marginBottom: responsiveHeight(2.5),
    },
    stepCounter: {
      fontFamily: light,
      fontSize: responsiveFontSize(1.6),
      color: grey,
      marginBottom: responsiveHeight(0.6),
    },
    title: {
      fontSize: responsiveFontSize(2.8),
      fontFamily: regular,
      color: colors.black,
      lineHeight: responsiveFontSize(3.8),
    },
    subtitle: {
      fontSize: responsiveFontSize(1.7),
      fontFamily: light,
      color: grey,
      marginTop: responsiveHeight(0.6),
    },

    // Scroll area
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: H_PADDING,
      paddingBottom: responsiveHeight(2),
    },

    // Gender cards
    genderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: responsiveHeight(2),
    },
    genderCard: {
      width: '48%',
      alignItems: 'center',
      paddingVertical: responsiveHeight(4),
      borderRadius: responsiveWidth(4),
      borderWidth: 1.5,
      borderColor: border,
      backgroundColor: cardBg,
    },
    genderIconWrap: {
      width: responsiveWidth(24),
      height: responsiveWidth(24),
      borderRadius: responsiveWidth(12),
      backgroundColor: colors.white,
      justifyContent: 'center',
      alignItems: 'center',
    },
    genderLabel: {
      marginTop: responsiveHeight(2),
      fontFamily: regular,
      fontSize: responsiveFontSize(2.1),
      color: colors.black,
    },
    genderCheck: { marginTop: responsiveHeight(1.5) },

    // Shared option card (goal, motivation, focus, push-ups)
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: responsiveHeight(8),
      paddingHorizontal: responsiveWidth(4),
      paddingVertical: responsiveHeight(1.6),
      marginBottom: responsiveHeight(1.6),
      borderRadius: responsiveWidth(4),
      borderWidth: 1.5,
      borderColor: border,
      backgroundColor: cardBg,
    },
    leadingWrap: {
      width: responsiveWidth(11),
      height: responsiveWidth(11),
      borderRadius: responsiveWidth(5.5),
      backgroundColor: colors.white,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: responsiveWidth(3.5),
    },
    emoji: { fontSize: responsiveFontSize(2.6) },
    optionTextWrap: { flex: 1, marginRight: responsiveWidth(3) },
    optionLabel: {
      fontFamily: regular,
      fontSize: responsiveFontSize(1.95),
      color: colors.black,
    },
    optionSub: {
      fontFamily: light,
      fontSize: responsiveFontSize(1.6),
      color: grey,
      marginTop: responsiveHeight(0.3),
    },

    // Footer
    footer: {
      paddingHorizontal: H_PADDING,
      paddingTop: responsiveHeight(1.2),
      paddingBottom: responsiveHeight(2.5),
    },
    footerDisabled: { opacity: 0.5 },

    // Generating screen
    generatingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: H_PADDING,
    },
    generatingTitle: {
      fontSize: responsiveFontSize(2.8),
      fontFamily: regular,
      color: colors.black,
      textAlign: 'center',
    },
    generatingSub: {
      fontSize: responsiveFontSize(1.7),
      fontFamily: light,
      color: grey,
      marginTop: responsiveHeight(1),
      textAlign: 'center',
    },
    ringWrap: {
      width: RING_SIZE,
      height: RING_SIZE,
      marginTop: responsiveHeight(5),
      justifyContent: 'center',
      alignItems: 'center',
    },
    ringSvg: {
      position: 'absolute',
      transform: [{ rotate: '-90deg' }],
    },
    percentText: {
      fontSize: responsiveFontSize(4),
      fontFamily: light,
      color: colors.black,
    },
    checkList: {
      marginTop: responsiveHeight(5),
      alignSelf: 'stretch',
      paddingHorizontal: responsiveWidth(4),
    },
    checkItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: responsiveHeight(1.8),
    },
    checkText: {
      flex: 1,
      marginLeft: responsiveWidth(3),
      fontSize: responsiveFontSize(1.8),
      fontFamily: light,
      color: grey,
    },
    checkHighlight: {
      color: colors.buttonPrimary,
      fontFamily: regular,
    },
  });
};
