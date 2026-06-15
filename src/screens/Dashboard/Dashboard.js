import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Animated,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { responsiveFontSize } from 'react-native-responsive-dimensions';
import { Colors } from '../../assets/colors';

// Screens
import RecipieScreen from '../RecipieScreen/RecipieScreen';
import Comingsoon from '../../components/molecules/Comingsoon';
import WorkoutHomeScreen from '../WorkoutScreens/WorkoutHomeScreen';
import CartScreen from '../CartScreen/CartScreen';
import SettingsScreen from '../SettingsScreen/SettingsScreen';

// Icons
import HomeIcon from '../../assets/images/tabbar/newlogos/HomeIcon';
import WorkoutIconSvg from '../../assets/images/tabbar/newlogos/WorkoutIconSvg';
import CartIcon from '../../assets/images/tabbar/newlogos/CartIcon';
import SettingsIcon from '../../assets/images/tabbar/newlogos/SettingsIcon';

const Tab = createBottomTabNavigator();
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const Theme = {
  background: '#FAFAFA',
  white: '#FFFFFF',
  textMain: '#1A1A1A',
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

const TAB_COUNT = TAB_CONFIG.length;
const TAB_WIDTH = SCREEN_WIDTH / TAB_COUNT;
const INDICATOR_WIDTH = 64;
const INDICATOR_HEIGHT = 34;
const ICON_SIZE = 28;

const CustomTabBar = ({ state, navigation }) => {
  const slideAnim = useRef(
    new Animated.Value(
      state.index * TAB_WIDTH + (TAB_WIDTH - INDICATOR_WIDTH) / 2,
    ),
  ).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: state.index * TAB_WIDTH + (TAB_WIDTH - INDICATOR_WIDTH) / 2,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }, [state.index, slideAnim]);

  return (
    <View style={styles.tabBarContainer}>
      <View style={styles.tabBar}>
        <Animated.View
          style={[
            styles.slidingIndicator,
            {
              transform: [{ translateX: slideAnim }],
            },
          ]}
        />

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const currentTab = TAB_CONFIG[index];
          const IconComponent = currentTab.Icon;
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
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.8}
              style={styles.tabItem}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
            >
              <View style={styles.tabItemContent}>
                <IconComponent
                  width={ICON_SIZE}
                  height={ICON_SIZE}
                  fill={tintColor}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    focused ? styles.tabLabelActive : styles.tabLabelInactive,
                  ]}
                >
                  {currentTab.label}
                </Text>
              </View>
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
      screenOptions={{
        headerShown: false,
      }}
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
    backgroundColor: 'transparent',
  },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.white,
    borderTopWidth: 1,
    borderTopColor: Theme.divider,
    height: Platform.OS === 'ios' ? 88 : 66,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
    shadowColor: Theme.shadow,
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 12,
    position: 'relative',
  },

  slidingIndicator: {
    position: 'absolute',
    top: 6,
    left: 0,
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    borderRadius: 16,
    backgroundColor: 'rgba(116, 82, 214, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(116, 82, 214, 0.18)',
  },

  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabItemContent: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
    paddingTop: 2,
  },

  tabLabel: {
    fontSize: responsiveFontSize(1.3),
    textAlign: 'center',
    includeFontPadding: false,
    marginTop: 8,
  },

  tabLabelActive: {
    color: Theme.primary,
    fontFamily: 'Poppins-Medium',
    fontWeight: '500',
  },

  tabLabelInactive: {
    color: Theme.textSecondary,
    fontFamily: 'Poppins-Medium',
    fontWeight: '500',
  },
});

export default DashBoard;
