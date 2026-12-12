import React, { useState, useCallback, useMemo, memo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Modal,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/core';
import { useTranslation } from 'react-i18next';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import Feather from 'react-native-vector-icons/Feather';
import { responsiveWidth } from 'react-native-responsive-dimensions';

import HomeScreenStyle from './RecipieScreenStyle';
import recipes from '../../assets/data/data';
import categories from '../../assets/data/categories';

import SearchClick from '../../components/molecules/SearchClick';
import DietPickerModal from '../../components/molecules/DietPickerModal';
import FoodCard from '../../components/molecules/FoodCard';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import Chip from '../../components/ui/Chip';
import {
  BannerAdComponent,
  AdLoadingOverlay,
} from '../../components/molecules/ads';
import RewardedUnlockModal from '../../components/molecules/ads/RewardedUnlockModal';
import { useInterstitialAd } from '../../common/hooks/useInterstitialAd';
import { useRewardedUnlock } from '../../common/hooks/useRewardedUnlock';
import { getBannerUnitId } from '../../utils/adUnits';
import {
  getRecipeLockKeys,
  isCategoryLocked,
  categoryUnlockKey,
} from '../../utils/recipeLocks';

// ── Constants ─────────────────────────────────────────────────────────────────
const ITEMS_PER_ROW = 2;
const ROWS_PER_AD = 3;

const DIET_INFO = {
  veg: { text: '🥬', borderColor: '#4CAF50' },
  'non-veg': { text: '🥩', borderColor: '#E53935' },
  all: { text: '🍽️', borderColor: '#EFEFEF' },
};

const activeRecipes = recipes.filter(r => r.isActive !== false);

// ── Helpers ───────────────────────────────────────────────────────────────────
// Builds: header, sticky categories, rows of 2 cards, an ad after every 3 rows
const buildFeed = (list, isUnlocked) => {
  const feed = [
    { type: 'header', id: 'header' },
    { type: 'categories', id: 'categories' },
  ];
  let rowIndex = 0;
  let adIndex = 0;

  for (let i = 0; i < list.length; i += ITEMS_PER_ROW) {
    const items = list.slice(i, i + ITEMS_PER_ROW);
    feed.push({
      type: 'row',
      id: `row-${items.map(f => f.id).join('-')}`,
      items,
      locked: items.map(f => getRecipeLockKeys(f, isUnlocked).length > 0),
    });
    rowIndex += 1;

    const isLastRow = i + ITEMS_PER_ROW >= list.length;
    if (rowIndex % ROWS_PER_AD === 0 && !isLastRow) {
      feed.push({ type: 'ad', id: `ad-${adIndex}`, adIndex });
      adIndex += 1;
    }
  }
  return feed;
};

// ── Row (memoised: only re-renders when its recipes or lock state change) ────
const FoodRow = memo(
  ({ items, locked, onPress }) => (
    <View style={HomeScreenStyle.foodRow}>
      {items.map((food, index) => (
        <View
          key={food.id}
          style={[
            HomeScreenStyle.foodCardWrapper,
            index === 0 && HomeScreenStyle.foodCardFirst,
            index === items.length - 1 && HomeScreenStyle.foodCardLast,
          ]}
        >
          <FoodCard food={food} onPress={onPress} locked={locked[index]} />
        </View>
      ))}
      {items.length < ITEMS_PER_ROW && (
        <View style={HomeScreenStyle.foodCardPlaceholder} />
      )}
    </View>
  ),
  (prev, next) =>
    prev.items === next.items &&
    prev.onPress === next.onPress &&
    prev.locked.join() === next.locked.join(),
);

const InFeedAd = memo(({ adIndex }) => (
  <View style={HomeScreenStyle.inFeedAdContainer}>
    <BannerAdComponent
      size={BannerAdSize.MEDIUM_RECTANGLE}
      containerStyle={HomeScreenStyle.inFeedAd}
      unitId={getBannerUnitId('recipes', adIndex)}
    />
  </View>
));

// ── Screen ────────────────────────────────────────────────────────────────────
const RecipieScreen = props => {
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language;

  const { isLoading: isAdLoading, showAdThenNavigate } = useInterstitialAd();
  const { isUnlocked, unlock, showRewardedAd } = useRewardedUnlock();

  const [selectedCategorySlug, setSelectedCategorySlug] = useState('all');
  const [dietFilter, setDietFilter] = useState('all');
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showDietModal, setShowDietModal] = useState(false);

  // Rewarded flow state: { kind: 'recipe' | 'category', keys, food?, slug?, name }
  const [pendingUnlock, setPendingUnlock] = useState(null);
  const [isRewardLoading, setIsRewardLoading] = useState(false);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('greeting.morning');
    if (hour >= 12 && hour < 17) return t('greeting.afternoon');
    if (hour >= 17 && hour < 21) return t('greeting.evening');
    return t('greeting.night');
  }, [t]);

  // Category labels are computed once per language, not on every render
  const categoryLabels = useMemo(() => {
    const labels = {};
    categories.forEach(({ category }) => {
      if (category === 'all') {
        labels[category] = t('filters.all');
        return;
      }
      const safe = (category || '').toLowerCase().replace(/\s+/g, '');
      const key = `categories.items.${safe}.name`;
      const translated = t(key, { defaultValue: '' });
      labels[category] =
        translated && translated !== key
          ? translated
          : category.charAt(0).toUpperCase() + category.slice(1);
    });
    return labels;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, currentLanguage]);

  const filteredRecipes = useMemo(() => {
    let result = activeRecipes;
    if (selectedCategorySlug !== 'all') {
      result = result.filter(item =>
        item.meta.categoryIds.includes(selectedCategorySlug),
      );
    }
    if (dietFilter !== 'all') {
      const isVegRequired = dietFilter === 'veg';
      result = result.filter(item => item.meta.isVeg === isVegRequired);
    }
    return result;
  }, [selectedCategorySlug, dietFilter]);

  const feed = useMemo(
    () => buildFeed(filteredRecipes, isUnlocked),
    [filteredRecipes, isUnlocked],
  );

  // ── Handlers ────────────────────────────────────────────────────────────
  const openDrawer = useCallback(() => {
    if (props?.props?.navigation?.openDrawer) {
      props.props.navigation.openDrawer();
    } else if (props?.navigation?.openDrawer) {
      props.navigation.openDrawer();
    }
  }, [props]);

  const handleCategoryPress = useCallback(
    slug => {
      if (isCategoryLocked(slug, isUnlocked)) {
        setPendingUnlock({
          kind: 'category',
          slug,
          keys: [categoryUnlockKey(slug)],
          name: categoryLabels[slug],
        });
        return;
      }
      setSelectedCategorySlug(slug);
    },
    [isUnlocked, categoryLabels],
  );

  const gotoDetail = useCallback(
    food => {
      const lockKeys = getRecipeLockKeys(food, isUnlocked);
      if (lockKeys.length > 0) {
        setPendingUnlock({
          kind: 'recipe',
          food,
          keys: lockKeys,
          name: food.content[currentLanguage]?.title || food.content.en.title,
        });
        return;
      }
      // Unchanged: interstitial logic for normal recipes
      showAdThenNavigate(() => {
        navigation.navigate('DetailsScreen', { food });
      });
    },
    [isUnlocked, currentLanguage, navigation, showAdThenNavigate],
  );

  const handleWatchRewarded = useCallback(async () => {
    if (!pendingUnlock) return;
    const { kind, keys, food, slug } = pendingUnlock;

    // Close the prompt first – a full-screen ad can't open over a Modal on iOS
    setPendingUnlock(null);
    setIsRewardLoading(true);

    const result = await showRewardedAd('recipes', {
      onLoaded: () => setIsRewardLoading(false),
    });
    setIsRewardLoading(false);

    const proceed = () => {
      if (kind === 'recipe') {
        navigation.navigate('DetailsScreen', { food });
      } else {
        setSelectedCategorySlug(slug);
      }
    };

    if (result === 'earned') {
      for (const key of keys) {
        // eslint-disable-next-line no-await-in-loop
        await unlock(key);
      }
      proceed();
    } else if (result === 'unavailable') {
      // No ad to show (no fill / offline) – don't block the user
      proceed();
    } else {
      Alert.alert(
        t('rewarded.notUnlockedTitle', { defaultValue: 'Not unlocked' }),
        t('rewarded.notUnlockedBody', {
          defaultValue: 'Watch the full ad to unlock it.',
        }),
      );
    }
  }, [pendingUnlock, showRewardedAd, unlock, navigation, t]);

  const dietInfo = DIET_INFO[dietFilter] || DIET_INFO.all;

  // ── Feed renderer ───────────────────────────────────────────────────────
  const renderItem = useCallback(
    ({ item }) => {
      switch (item.type) {
        case 'header':
          return (
            <View style={HomeScreenStyle.headerWrapper}>
              <View style={HomeScreenStyle.topBar}>
                <View style={HomeScreenStyle.topBarLeftContainer}>
                  <Pressable
                    style={HomeScreenStyle.drawerIconBtn}
                    onPress={openDrawer}
                    hitSlop={6}
                  >
                    <Feather name="menu" size={22} color="#1A1A1A" />
                  </Pressable>
                  <Text style={HomeScreenStyle.greetingText}>{greeting}</Text>
                </View>

                <View style={HomeScreenStyle.topBarRight}>
                  <TouchableOpacity
                    style={[
                      HomeScreenStyle.headerIconBtn,
                      { borderColor: dietInfo.borderColor },
                    ]}
                    onPress={() => setShowDietModal(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={localStyles.headerEmoji}>{dietInfo.text}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={HomeScreenStyle.headerIconBtn}
                    onPress={() => setShowLanguageModal(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={HomeScreenStyle.headerBtnText}>
                      {currentLanguage === 'en' ? '🇺🇸' : '🇮🇳'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={HomeScreenStyle.searchSection}>
                <View style={HomeScreenStyle.searchBoxWrapper}>
                  <SearchClick placeholder={t('search.placeholder')} />
                </View>
              </View>
            </View>
          );

        case 'categories':
          return (
            <View style={HomeScreenStyle.stickyCategorySection}>
              <View style={HomeScreenStyle.sectionHeader}>
                <Text style={HomeScreenStyle.sectionTitle}>
                  {t('home.topCategories')}
                </Text>
                <TouchableOpacity hitSlop={8}>
                  <Text style={HomeScreenStyle.seeAllText}>
                    {t('home.seeAll')}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={HomeScreenStyle.categoryChipRow}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={HomeScreenStyle.categoryListContainer}
                >
                  {categories.map(({ category }) => {
                    const locked = isCategoryLocked(category, isUnlocked);
                    return (
                      <Chip
                        key={category}
                        label={`${locked ? '🔒 ' : ''}${
                          categoryLabels[category]
                        }`}
                        selected={selectedCategorySlug === category}
                        onPress={() => handleCategoryPress(category)}
                        showBorder
                      />
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          );

        case 'ad':
          return (
            <View style={localStyles.rowPadding}>
              <InFeedAd adIndex={item.adIndex} />
            </View>
          );

        case 'row':
          return (
            <View style={localStyles.rowPadding}>
              <FoodRow
                items={item.items}
                locked={item.locked}
                onPress={gotoDetail}
              />
            </View>
          );

        default:
          return null;
      }
    },
    [
      openDrawer,
      greeting,
      dietInfo,
      currentLanguage,
      t,
      categoryLabels,
      selectedCategorySlug,
      isUnlocked,
      handleCategoryPress,
      gotoDetail,
    ],
  );

  const keyExtractor = useCallback(item => item.id, []);

  return (
    <SafeAreaView
      style={HomeScreenStyle.safeArea}
      edges={['top', 'left', 'right']}
    >
      <AdLoadingOverlay
        visible={isAdLoading}
        message={t('ads.loading') || 'Loading...'}
      />

      <FlatList
        data={feed}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={HomeScreenStyle.scrollContent}
        ListEmptyComponent={null}
        ListFooterComponent={
          filteredRecipes.length === 0 ? (
            <View style={HomeScreenStyle.emptyContainer}>
              <Text style={HomeScreenStyle.emptyText}>
                {t('home.noRecipes', { defaultValue: 'No recipes found' })}
              </Text>
              <TouchableOpacity
                style={HomeScreenStyle.resetButton}
                onPress={() => {
                  setSelectedCategorySlug('all');
                  setDietFilter('all');
                }}
              >
                <Text style={HomeScreenStyle.resetButtonText}>
                  {t('filters.reset', { defaultValue: 'Reset filters' })}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={localStyles.footerSpace} />
          )
        }
        // Virtualisation: only rows near the screen are rendered
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={9}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={false}
      />

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable
          style={HomeScreenStyle.modalOverlay}
          onPress={() => setShowLanguageModal(false)}
        >
          <Pressable
            style={HomeScreenStyle.modalContentBottom}
            onPress={() => {}}
          >
            <LanguageSwitcher onClose={() => setShowLanguageModal(false)} />
          </Pressable>
        </Pressable>
      </Modal>

      <DietPickerModal
        isVisible={showDietModal}
        onClose={() => setShowDietModal(false)}
        onSelect={setDietFilter}
        currentFilter={dietFilter}
        t={t}
      />

      <RewardedUnlockModal
        visible={!!pendingUnlock}
        itemName={pendingUnlock?.name}
        eyebrow={
          pendingUnlock?.kind === 'category'
            ? t('rewarded.premiumCategory', {
                defaultValue: 'Premium category',
              })
            : t('rewarded.premiumRecipe', { defaultValue: 'Premium recipe' })
        }
        description={
          pendingUnlock?.kind === 'category'
            ? t('rewarded.categoryBody', {
                defaultValue:
                  'Watch a short video ad to unlock all recipes in this category for 24 hours.',
              })
            : t('rewarded.recipeBody', {
                defaultValue:
                  'Watch a short video ad to unlock this recipe for 24 hours.',
              })
        }
        watchLabel={t('rewarded.watch', { defaultValue: 'Watch ad to unlock' })}
        cancelLabel={t('rewarded.notNow', { defaultValue: 'Not now' })}
        onWatch={handleWatchRewarded}
        onClose={() => setPendingUnlock(null)}
      />

      {/* Rewarded ad loader – a plain View (not a Modal) so the ad can open */}
      {isRewardLoading && (
        <View style={localStyles.rewardLoader}>
          <View style={localStyles.rewardLoaderCard}>
            <ActivityIndicator size="large" color="#0066FF" />
            <Text style={localStyles.rewardLoaderText}>
              {t('ads.loading') || 'Loading...'}
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

export default RecipieScreen;

const localStyles = StyleSheet.create({
  headerEmoji: {
    fontSize: 18,
  },
  rowPadding: {
    paddingHorizontal: responsiveWidth(4),
  },
  footerSpace: {
    height: 150,
  },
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
