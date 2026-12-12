import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/core';
import { SafeAreaView } from 'react-native-safe-area-context';
import { responsiveFontSize } from 'react-native-responsive-dimensions';
import { useTheme } from '../../themes';
import { PrimaryButton } from '../../components/common/AppButton/Button';

import {
  RecipeSvg as RecipeIcon,
  VideoSvg as VideoIcon,
  WorkoutSvg as WorkoutIcon,
  CheckCircleSvg as CheckIcon,
} from '../../assets/svgs/SvgImages.js';

const { width, height } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    Icon: RecipeIcon,
    title: 'Discover Recipes',
    subtitle:
      'Explore delicious recipes from around the world and add ingredients to your cart instantly.',
    features: [
      'Recipes from cuisines around the world',
      'Add all ingredients to your cart in one tap',
      'Save favourites to cook again later',
    ],
  },
  {
    id: '2',
    Icon: VideoIcon,
    title: 'Watch & Cook',
    subtitle:
      'Learn with step-by-step video tutorials and cook your favorite dishes with ease.',
    features: [
      'Step-by-step video guides',
      'Pause and cook at your own pace',
      'Handy tips for every skill level',
    ],
  },
  {
    id: '3',
    Icon: WorkoutIcon,
    title: 'Workout & Health',
    subtitle:
      'Follow guided workouts, track calories burned, and monitor your health progress.',
    features: [
      'Guided workouts for every level',
      'Track calories burned each day',
      'See your health progress over time',
    ],
  },
];

const LandingScreen = () => {
  const navigation = useNavigation();
  const flatListRef = useRef(null);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const { colors, fonts } = useTheme();
  const styles = createStyles(colors, fonts);

  const updateCurrentSlideIndex = e => {
    const contentOffsetX = e.nativeEvent.contentOffset.x;
    const currentIndex = Math.round(contentOffsetX / width);
    setCurrentSlideIndex(currentIndex);
  };

  const goNextSlide = () => {
    const nextSlideIndex = currentSlideIndex + 1;
    if (nextSlideIndex !== SLIDES.length) {
      const offset = nextSlideIndex * width;
      flatListRef?.current?.scrollToOffset({ offset });
      setCurrentSlideIndex(nextSlideIndex);
    } else {
      navigation.replace('ProfileOnboarding');
    }
  };

  const skip = () => {
    const lastSlideIndex = SLIDES.length - 1;
    const offset = lastSlideIndex * width;
    flatListRef?.current?.scrollToOffset({ offset });
    setCurrentSlideIndex(lastSlideIndex);
  };

  const Slide = ({ item }) => {
    const { Icon } = item;
    return (
      <View style={[styles.slideContainer, { height: listHeight }]}>
        {/* Icon badge */}
        <View style={styles.iconBadge}>
          <View style={styles.iconBadgeTint} />
          <Icon width={64} height={64} color={colors.buttonPrimary} />
        </View>

        {/* Title + subtitle */}
        <View style={styles.textBlock}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>
        </View>

        {/* Feature list */}
        <View style={styles.featureCard}>
          {item.features.map((feature, index) => (
            <View
              key={feature}
              style={[
                styles.featureRow,
                index === item.features.length - 1 && styles.featureRowLast,
              ]}
            >
              <CheckIcon width={20} height={20} color={colors.buttonPrimary} />
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor={colors.white} barStyle="dark-content" />

      {/* Header with Skip Button */}
      <View style={styles.header}>
        {currentSlideIndex < SLIDES.length - 1 && (
          <TouchableOpacity onPress={skip}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Slider List */}
      <FlatList
        ref={flatListRef}
        style={styles.list}
        onLayout={e => setListHeight(e.nativeEvent.layout.height)}
        onMomentumScrollEnd={updateCurrentSlideIndex}
        showsHorizontalScrollIndicator={false}
        horizontal
        data={SLIDES}
        pagingEnabled
        bounces={false}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <Slide item={item} />}
      />

      {/* Footer (Indicators + Button) */}
      <View style={styles.footer}>
        {/* Indicators */}
        <View style={styles.indicatorContainer}>
          {SLIDES.map((_, index) => (
            <View
              key={index}
              style={[
                styles.indicator,
                currentSlideIndex === index && styles.activeIndicator,
              ]}
            />
          ))}
        </View>

        {/* Action Button */}
        <View style={styles.buttonContainer}>
          <PrimaryButton
            onPress={goNextSlide}
            title={
              currentSlideIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'
            }
            backgroundColor={colors.buttonPrimary}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default LandingScreen;

const createStyles = (colors, fonts) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.white,
    },
    header: {
      height: 50,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: 20,
    },
    skipText: {
      color: colors.buttonPrimary,
      fontFamily: fonts?.medium || 'Poppins-Medium',
      fontSize: 15,
    },
    list: {
      flex: 1,
    },
    slideContainer: {
      width: width,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    iconBadge: {
      width: 140,
      height: 140,
      borderRadius: 70,
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    iconBadgeTint: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.buttonPrimary,
      opacity: 0.1,
    },
    textBlock: {
      marginTop: 32,
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    title: {
      fontSize: responsiveFontSize(3),
      fontFamily: fonts?.semiBold || 'Poppins-SemiBold',
      color: colors.black,
      textAlign: 'center',
      marginBottom: 12,
      letterSpacing: 0.3,
    },
    subtitle: {
      fontSize: responsiveFontSize(1.8),
      fontFamily: fonts?.regular || 'Poppins-Regular',
      color: colors.grey || '#888888',
      textAlign: 'center',
      lineHeight: 22,
      maxWidth: '90%',
      letterSpacing: 0.2,
    },
    featureCard: {
      width: '90%',
      marginTop: 28,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 16,
      backgroundColor: colors.imageBackground || '#F8F8F8',
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.lightGrey || '#E0E0E0',
    },
    featureRowLast: {
      borderBottomWidth: 0,
    },
    featureText: {
      flex: 1,
      marginLeft: 12,
      fontSize: responsiveFontSize(1.7),
      fontFamily: fonts?.medium || 'Poppins-Medium',
      color: colors.black,
    },
    footer: {
      height: height * 0.2,
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingBottom: 30,
    },
    indicatorContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: 10,
    },
    indicator: {
      height: 8,
      width: 8,
      backgroundColor: colors.lightGrey || '#E0E0E0',
      marginHorizontal: 4,
      borderRadius: 4,
    },
    activeIndicator: {
      backgroundColor: colors.buttonPrimary,
      width: 25,
    },
    buttonContainer: {
      marginBottom: 10,
    },
  });
