import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Image,
  ScrollView,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { responsiveFontSize } from 'react-native-responsive-dimensions';
import { useTheme } from '../../themes';
import { PrimaryButton } from '../../components/common/AppButton/Button';
import { AuthContext } from '../../setup/app-context-manager/Authcontext';

const { width, height } = Dimensions.get('window');

// ---------- Step definitions ----------
const STEPS = [
  {
    key: 'gender',
    type: 'gender',
    title: "What's your gender?",
    subtitle: 'Let us know you better',
    options: [
      {
        value: 'male',
        label: 'Male',
        image: require('../../assets/images/male.png'),
      },
      {
        value: 'female',
        label: 'Female',
        image: require('../../assets/images/female.png'),
      },
    ],
  },
  {
    key: 'goal',
    type: 'cardImage',
    title: 'What are your main goals?',
    options: [
      {
        value: 'lose_weight',
        label: 'Lose Weight',
        image: require('../../assets/images/goal_lose.png'),
      },
      {
        value: 'build_muscle',
        label: 'Build Muscle',
        image: require('../../assets/images/goal_muscle.png'),
      },
      {
        value: 'keep_fit',
        label: 'Keep Fit',
        image: require('../../assets/images/goal_fit.png'),
      },
    ],
  },
  {
    key: 'motivation',
    type: 'emoji',
    title: 'What motivates you the most?',
    options: [
      { value: 'feel_confident', label: 'Feel confident', emoji: '😁' },
      { value: 'release_stress', label: 'Release stress', emoji: '🎈' },
      { value: 'improve_health', label: 'Improve health', emoji: '💪' },
      { value: 'boost_energy', label: 'Boost energy', emoji: '🌞' },
    ],
  },
  {
    key: 'focusArea',
    type: 'simpleList',
    title: 'Please choose your focus area',
    options: [
      { value: 'full_body', label: 'Full Body' },
      { value: 'arm', label: 'Arm' },
      { value: 'chest', label: 'Chest' },
      { value: 'abs', label: 'Abs' },
      { value: 'leg', label: 'Leg' },
    ],
  },
  {
    key: 'pushUpLevel',
    type: 'emojiWithSub',
    title: 'How many push-ups can you do at one time?',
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

const ProfileOnboardingScreen = () => {
  const navigation = useNavigation();
  const { colors, fonts } = useTheme();
  const { saveUserProfile, login } = useContext(AuthContext); // 👈 from AuthContext
  const styles = createStyles(colors, fonts);

  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);

  const stepData = STEPS[currentStep];
  const progressPercent = ((currentStep + 1) / STEPS.length) * 100;

  const handleSelect = value => {
    setAnswers(prev => ({ ...prev, [stepData.key]: value }));
  };

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      finishOnboarding();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleSkip = () => {
    finishOnboarding();
  };

  const finishOnboarding = async () => {
    // Save collected data to AsyncStorage via AuthContext
    await saveUserProfile(answers);

    // Show generating-plan animation
    setIsGenerating(true);
    let p = 0;
    const interval = setInterval(() => {
      p += 2;
      setProgress(p);
      if (p >= 100) {
        clearInterval(interval);
        finalizeAndNavigate();
      }
    }, 40);
  };

  const finalizeAndNavigate = async () => {
    // Save fake token → AppNav will auto-switch to AppStack (DrawerPage)
    await login();
  };

  // ---------- Generating Plan Screen ----------
  if (isGenerating) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar backgroundColor={colors.white} barStyle="dark-content" />
        <View style={styles.generatingWrap}>
          <Text style={styles.generatingTitle}>
            GENERATING THE PLAN FOR YOU
          </Text>
          <Text style={styles.generatingSub}>
            Preparing your plan based on your goal...
          </Text>

          <View style={styles.circleWrap}>
            <View style={styles.circleBg} />
            <View
              style={[
                styles.circleProgress,
                {
                  borderTopColor: colors.buttonPrimary,
                  borderRightColor:
                    progress > 25 ? colors.buttonPrimary : '#EAEAEA',
                  borderBottomColor:
                    progress > 50 ? colors.buttonPrimary : '#EAEAEA',
                  borderLeftColor:
                    progress > 75 ? colors.buttonPrimary : '#EAEAEA',
                },
              ]}
            />
            <Text style={styles.percentText}>{progress}%</Text>
          </View>

          <View style={styles.checkList}>
            <View style={styles.checkItem}>
              <Icon name="checkmark" size={22} color={colors.buttonPrimary} />
              <Text style={styles.checkText}>
                Analyze your goal:{' '}
                <Text style={styles.checkHighlight}>
                  {answers.goal || 'Personalized'}
                </Text>
              </Text>
            </View>
            <View style={styles.checkItem}>
              <Icon name="checkmark" size={22} color={colors.buttonPrimary} />
              <Text style={styles.checkText}>
                Adjust your fitness level:{' '}
                <Text style={styles.checkHighlight}>
                  {answers.pushUpLevel || 'Beginner'}
                </Text>
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Render Options ----------
  const renderOptions = () => {
    const selectedValue = answers[stepData.key];

    switch (stepData.type) {
      case 'gender':
        return (
          <View style={styles.genderRow}>
            {stepData.options.map(opt => {
              const selected = selectedValue === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.genderItem,
                    selected && styles.genderItemSelected,
                  ]}
                  onPress={() => handleSelect(opt.value)}
                  activeOpacity={0.8}
                >
                  <Image
                    source={opt.image}
                    style={styles.genderImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.genderLabel}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'cardImage':
        return (
          <View style={styles.cardList}>
            {stepData.options.map(opt => {
              const selected = selectedValue === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.85}
                  style={[
                    styles.imageCard,
                    selected && {
                      backgroundColor: colors.buttonPrimary,
                      borderColor: colors.buttonPrimary,
                    },
                  ]}
                  onPress={() => handleSelect(opt.value)}
                >
                  <Text
                    style={[
                      styles.imageCardText,
                      selected && { color: colors.white },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Image
                    source={opt.image}
                    style={styles.cardImg}
                    resizeMode="contain"
                  />
                  {selected && (
                    <View style={styles.checkBadge}>
                      <Icon
                        name="checkmark"
                        size={16}
                        color={colors.buttonPrimary}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'emoji':
        return (
          <View style={styles.optionList}>
            {stepData.options.map(opt => {
              const selected = selectedValue === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.85}
                  style={[
                    styles.emojiCard,
                    selected && {
                      backgroundColor: colors.buttonPrimary,
                      borderColor: colors.buttonPrimary,
                    },
                  ]}
                  onPress={() => handleSelect(opt.value)}
                >
                  <Text style={styles.emojiText}>{opt.emoji}</Text>
                  <Text
                    style={[
                      styles.emojiLabel,
                      selected && { color: colors.white },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {selected && (
                    <View style={styles.rightCheck}>
                      <Icon name="checkmark-circle" size={26} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'simpleList':
        return (
          <View style={styles.optionList}>
            {stepData.options.map(opt => {
              const selected = selectedValue === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.85}
                  style={[
                    styles.simpleCard,
                    selected && {
                      backgroundColor: colors.buttonPrimary,
                      borderColor: colors.buttonPrimary,
                    },
                  ]}
                  onPress={() => handleSelect(opt.value)}
                >
                  <Text
                    style={[
                      styles.simpleLabel,
                      selected && { color: colors.white },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'emojiWithSub':
        return (
          <View style={styles.optionList}>
            {stepData.options.map(opt => {
              const selected = selectedValue === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.85}
                  style={[
                    styles.emojiSubCard,
                    selected && {
                      backgroundColor: colors.buttonPrimary,
                      borderColor: colors.buttonPrimary,
                    },
                  ]}
                  onPress={() => handleSelect(opt.value)}
                >
                  <Text style={styles.emojiSubIcon}>{opt.emoji}</Text>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={[
                        styles.emojiSubLabel,
                        selected && { color: colors.white },
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text
                      style={[
                        styles.emojiSubText,
                        selected && { color: '#E0E7FF' },
                      ]}
                    >
                      {opt.sub}
                    </Text>
                  </View>
                  {selected && (
                    <Icon name="checkmark-circle" size={26} color="#fff" />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor={colors.white} barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        {currentStep > 0 ? (
          <TouchableOpacity onPress={handleBack}>
            <Icon name="arrow-back" size={26} color={colors.black} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 26 }} />
        )}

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

        <TouchableOpacity onPress={handleSkip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Title */}
      <View style={styles.titleWrap}>
        <Text style={styles.title}>{stepData.title}</Text>
        {stepData.subtitle && (
          <Text style={styles.subtitle}>{stepData.subtitle}</Text>
        )}
      </View>

      {/* Options */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderOptions()}
      </ScrollView>

      {/* Footer Button */}
      <View style={styles.footer}>
        <PrimaryButton
          onPress={handleNext}
          title={currentStep === STEPS.length - 1 ? 'Finish' : 'Next'}
          backgroundColor={colors.buttonPrimary}
        />
      </View>
    </SafeAreaView>
  );
};

export default ProfileOnboardingScreen;

// ---------------- Styles ----------------
const createStyles = (colors, fonts) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.white },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    progressBarBg: {
      flex: 1,
      height: 6,
      backgroundColor: '#EAEAEA',
      borderRadius: 3,
      marginHorizontal: 12,
      overflow: 'hidden',
    },
    progressBarFill: { height: '100%', borderRadius: 3 },
    skipText: {
      color: colors.grey || '#888',
      fontFamily: fonts?.medium || 'Poppins-Medium',
      fontSize: 15,
    },

    titleWrap: { paddingHorizontal: 20, marginTop: 10, marginBottom: 20 },
    title: {
      fontSize: responsiveFontSize(2.8),
      fontFamily: fonts?.bold || 'Poppins-Bold',
      color: colors.black,
    },
    subtitle: {
      fontSize: responsiveFontSize(1.7),
      fontFamily: fonts?.regular || 'Poppins-Regular',
      color: colors.grey || '#888',
      marginTop: 6,
    },

    scrollContent: { paddingHorizontal: 20, paddingBottom: 20 },

    genderRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginTop: 20,
    },
    genderItem: {
      alignItems: 'center',
      padding: 10,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: 'transparent',
      width: width * 0.42,
    },
    genderItemSelected: {
      borderColor: colors.buttonPrimary,
      backgroundColor: '#F0F6FF',
    },
    genderImage: { width: '100%', height: height * 0.4 },
    genderLabel: {
      marginTop: 10,
      fontFamily: fonts?.bold || 'Poppins-Bold',
      fontSize: responsiveFontSize(2.2),
      color: colors.black,
    },

    cardList: { marginTop: 10 },
    imageCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#F8F8F8',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#EFEFEF',
      paddingHorizontal: 20,
      marginBottom: 16,
      height: 110,
      overflow: 'hidden',
    },
    imageCardText: {
      flex: 1,
      fontFamily: fonts?.bold || 'Poppins-Bold',
      fontSize: responsiveFontSize(2.2),
      color: colors.black,
    },
    cardImg: { width: 130, height: 110 },
    checkBadge: {
      position: 'absolute',
      top: 10,
      right: 10,
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 2,
    },

    optionList: { marginTop: 10 },

    emojiCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#F8F8F8',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#EFEFEF',
      padding: 18,
      marginBottom: 14,
    },
    emojiText: { fontSize: 26, marginRight: 14 },
    emojiLabel: {
      fontFamily: fonts?.bold || 'Poppins-Bold',
      fontSize: responsiveFontSize(2),
      color: colors.black,
      flex: 1,
    },
    rightCheck: { marginLeft: 'auto' },

    simpleCard: {
      backgroundColor: '#F8F8F8',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#EFEFEF',
      padding: 18,
      marginBottom: 14,
      width: width * 0.5,
    },
    simpleLabel: {
      fontFamily: fonts?.bold || 'Poppins-Bold',
      fontSize: responsiveFontSize(1.9),
      color: colors.black,
    },

    emojiSubCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#F8F8F8',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#EFEFEF',
      padding: 18,
      marginBottom: 14,
    },
    emojiSubIcon: { fontSize: 28 },
    emojiSubLabel: {
      fontFamily: fonts?.bold || 'Poppins-Bold',
      fontSize: responsiveFontSize(2),
      color: colors.black,
    },
    emojiSubText: {
      fontFamily: fonts?.regular || 'Poppins-Regular',
      fontSize: responsiveFontSize(1.6),
      color: colors.grey || '#888',
      marginTop: 2,
    },

    footer: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 10 },

    generatingWrap: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: 60,
    },
    generatingTitle: {
      fontSize: responsiveFontSize(3),
      fontFamily: fonts?.bold || 'Poppins-Bold',
      color: colors.black,
      textAlign: 'center',
    },
    generatingSub: {
      fontSize: responsiveFontSize(1.7),
      fontFamily: fonts?.regular || 'Poppins-Regular',
      color: colors.grey || '#888',
      marginTop: 10,
      textAlign: 'center',
    },
    circleWrap: {
      width: 200,
      height: 200,
      marginTop: 50,
      justifyContent: 'center',
      alignItems: 'center',
    },
    circleBg: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 100,
      borderWidth: 15,
      borderColor: '#EAEAEA',
    },
    circleProgress: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 100,
      borderWidth: 15,
      borderColor: 'transparent',
      transform: [{ rotate: '-45deg' }],
    },
    percentText: {
      fontSize: responsiveFontSize(4),
      fontFamily: fonts?.bold || 'Poppins-Bold',
      color: colors.black,
    },
    checkList: { marginTop: 60, alignSelf: 'stretch' },
    checkItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
    checkText: {
      marginLeft: 10,
      fontSize: responsiveFontSize(1.8),
      fontFamily: fonts?.medium || 'Poppins-Medium',
      color: colors.grey || '#888',
    },
    checkHighlight: {
      color: colors.buttonPrimary,
      fontFamily: fonts?.bold || 'Poppins-Bold',
    },
  });
