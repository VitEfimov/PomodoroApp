import React, { useMemo } from 'react';
import { View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../styles/ThemeContext';
import { triggerHaptic } from '../utils/pomodoroManager';
import PomodoroScreen from '../screens/PomodoroScreen';
import RoutineScreen from '../screens/RoutineScreen';
import TaskBoardScreen from '../screens/TaskBoardScreen';
import TaskDetailScreen from '../screens/TaskDetailScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ORDER = ['Focus', 'Routine', 'Tasks', 'Settings'];

function SwipeableTabWrapper({ tabName, navigation, children }) {
  const hapticsEnabled = useSelector((s) => s.themeReducer?.hapticsEnabled !== false);

  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-28, 28])
      .failOffsetY([-18, 18])
      .onEnd((e) => {
        const dx = e.translationX;
        const dy = e.translationY;
        const vx = e.velocityX;
        const isHorizontalSwipe =
          (Math.abs(dx) > 48 || Math.abs(vx) > 450) &&
          Math.abs(dx) > Math.abs(dy) * 1.2;
        if (!isHorizontalSwipe) return;

        const currentIdx = TAB_ORDER.indexOf(tabName);
        if (currentIdx === -1) return;

        // Swipe left (dx < 0) -> next tab; Swipe right (dx > 0) -> previous tab
        const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
        if (nextIdx >= 0 && nextIdx < TAB_ORDER.length) {
          triggerHaptic('light', hapticsEnabled);
          navigation.navigate(TAB_ORDER[nextIdx]);
        }
      });
  }, [tabName, navigation, hapticsEnabled]);

  return (
    <GestureDetector gesture={panGesture}>
      <View style={{ flex: 1 }}>{children}</View>
    </GestureDetector>
  );
}

function makeSwipeScreen(Component, tabName) {
  return function SwipeTabScreen(props) {
    return (
      <SwipeableTabWrapper tabName={tabName} navigation={props.navigation}>
        <Component {...props} />
      </SwipeableTabWrapper>
    );
  };
}

const SwipePomodoroScreen = makeSwipeScreen(PomodoroScreen, 'Focus');
const SwipeRoutineScreen = makeSwipeScreen(RoutineScreen, 'Routine');
const SwipeTaskBoardScreen = makeSwipeScreen(TaskBoardScreen, 'Tasks');
const SwipeSettingsScreen = makeSwipeScreen(SettingsScreen, 'Settings');

const TabIcon = ({ name, color }) => {
  if (name === 'Focus') {
    return (
      <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1">
        <Circle cx="12" cy="13" r="8" />
        <Path d="M12 9v4l2.5 2.5" strokeLinecap="round" />
        <Path d="M9 2h6" strokeLinecap="round" />
      </Svg>
    );
  }
  if (name === 'Routine') {
    return (
      <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1">
        <Rect x="3" y="4" width="18" height="4" rx="1.5" />
        <Rect x="3" y="10.5" width="18" height="4" rx="1.5" />
        <Rect x="3" y="17" width="12" height="4" rx="1.5" />
      </Svg>
    );
  }
  if (name === 'Tasks') {
    return (
      <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1">
        <Path d="M9 11l3 3L22 4" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1">
      <Circle cx="12" cy="12" r="3" />
      <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  );
};

function MainTabs() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.bgCard,
          borderTopColor: colors.borderColor,
          height: 58 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color }) => <TabIcon name={route.name} color={color} />,
      })}
    >
      <Tab.Screen name="Focus" component={SwipePomodoroScreen} options={{ title: t('Focus') }} />
      <Tab.Screen name="Routine" component={SwipeRoutineScreen} options={{ title: t('Routine') }} />
      <Tab.Screen name="Tasks" component={SwipeTaskBoardScreen} options={{ title: t('Tasks') }} />
      <Tab.Screen name="Settings" component={SwipeSettingsScreen} options={{ title: t('Settings') }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.bgMain,
      card: colors.bgCard,
      text: colors.textPrimary,
      border: colors.borderColor,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="TaskDetail" component={TaskDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
