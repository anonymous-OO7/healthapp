import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../assets/colors';

// Screens
import RecipieScreen from '../RecipieScreen/RecipieScreen';
import WorkoutHomeScreen from '../WorkoutScreens/WorkoutHomeScreen';
import CartScreen from '../CartScreen/CartScreen';
import SettingsScreen from '../SettingsScreen/SettingsScreen';

// Icons
import HomeIcon from '../../assets/images/tabbar/newlogos/HomeIcon';
import WorkoutIconSvg from '../../assets/images/tabbar/newlogos/WorkoutIconSvg';
import CartIcon from '../../assets/images/tabbar/newlogos/CartIcon';
import SettingsIcon from '../../assets/images/tabbar/newlogos/SettingsIcon';

const Tab = createBottomTabNavigator();

const Theme = {
  white: '#FFFFFF',
  textSecondary: '#8E8E93',
  primary: Colors?.primary || '#7452D6',
  divider: '#EFEFEF',
  shadow: '#000000',
};

const TAB_CONFIG = [
  { name: 'Home', label: 'Home', Icon: HomeIcon },
  { name: 'Cook', label: 'Cook', Icon: WorkoutIconSvg },
  { name: 'CartScreen', label: 'Shop', Icon: CartIcon },
  { name: 'SettingsScreen', label: 'Settings', Icon: SettingsIcon },
];

// ── Sizes (8pt grid) ──────────────────────────────────────────────────────────
const ICON_SIZE = 24;
const INDICATOR_WIDTH = 56;
const INDICATOR_HEIGHT = 32;
const LABEL_GAP = 4;
const LABEL_SIZE = 11;
const PADDING_TOP = 8;
const MIN_PADDING_BOTTOM = 8;

const CustomTabBar = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [barWidth, setBarWidth] = useState(windowWidth);

  const tabWidth = barWidth / state.routes.length;
  const targetX = state.index * tabWidth + (tabWidth - INDICATOR_WIDTH) / 2;

  const slideAnim = useRef(new Animated.Value(targetX)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: targetX,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }, [targetX, slideAnim]);

  const paddingBottom = Math.max(insets.bottom, MIN_PADDING_BOTTOM);

  return (
    <View style={styles.tabBarContainer}>
      <View
        style={[styles.tabBar, { paddingBottom }]}
        onLayout={e => setBarWidth(e.nativeEvent.layout.width)}
      >
        {/* Sliding pill sits exactly behind the active icon */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingIndicator,
            { transform: [{ translateX: slideAnim }] },
          ]}
        >
          <View style={styles.indicatorTint} />
        </Animated.View>

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tab =
            TAB_CONFIG.find(t => t.name === route.name) || TAB_CONFIG[index];
          const IconComponent = tab.Icon;
          const tintColor = focused ? Theme.primary : Theme.textSecondary;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.7}
              style={styles.tabItem}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={focused ? { selected: true } : {}}
            >
              <View style={styles.iconSlot}>
                <IconComponent
                  size={ICON_SIZE}
                  color={tintColor}
                  focused={focused}
                />
              </View>
              <Text
                numberOfLines={1}
                allowFontScaling={false}
                style={[
                  styles.tabLabel,
                  focused ? styles.tabLabelActive : styles.tabLabelInactive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const DashBoard = props => {
  return (
    <Tab.Navigator
      tabBar={tabProps => <CustomTabBar {...tabProps} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen
        name="Home"
        children={screenProps => (
          <WorkoutHomeScreen {...screenProps} props={props} />
        )}
      />
      <Tab.Screen
        name="Cook"
        children={screenProps => (
          <RecipieScreen {...screenProps} props={props} />
        )}
      />
      <Tab.Screen
        name="CartScreen"
        children={screenProps => <CartScreen {...screenProps} props={props} />}
      />
      <Tab.Screen
        name="SettingsScreen"
        children={screenProps => (
          <SettingsScreen {...screenProps} props={props} />
        )}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.white,
    paddingTop: PADDING_TOP,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.divider,
    shadowColor: Theme.shadow,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },

  slidingIndicator: {
    position: 'absolute',
    top: PADDING_TOP,
    left: 0,
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    borderRadius: INDICATOR_HEIGHT / 2,
    overflow: 'hidden',
  },
  // Tint follows Theme.primary automatically
  indicatorTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Theme.primary,
    opacity: 0.12,
  },

  tabItem: {
    flex: 1,
    alignItems: 'center',
  },

  // Same box as the indicator → icon is always perfectly centred in the pill
  iconSlot: {
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabLabel: {
    marginTop: LABEL_GAP,
    fontSize: LABEL_SIZE,
    lineHeight: LABEL_SIZE + 5,
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelActive: {
    color: Theme.primary,
    fontFamily: 'Poppins-Medium',
  },
  tabLabelInactive: {
    color: Theme.textSecondary,
    fontFamily: 'Poppins-Regular',
  },
});

export default DashBoard;
