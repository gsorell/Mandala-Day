import React, { useCallback, useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, Platform, Image, TouchableOpacity, BackHandler } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';

import { AppProvider, useApp } from './src/context/AppContext';
import { TodayScreen } from './src/screens/TodayScreen';
import { SessionPlayerScreen } from './src/screens/SessionPlayerScreen';
import { SilentSitScreen } from './src/screens/SilentSitScreen';
import { SessionCompleteScreen } from './src/screens/SessionCompleteScreen';
import { MandalaCompleteScreen } from './src/screens/MandalaCompleteScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ScheduleSettingsScreen } from './src/screens/ScheduleSettingsScreen';
import { DailyTeachingScreen } from './src/screens/DailyTeachingScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SimpleTimerScreen } from './src/screens/SimpleTimerScreen';
import { JournalScreen } from './src/screens/JournalScreen';
import { TheViewScreen } from './src/screens/TheViewScreen';
import { FirekeeperScreen } from './src/screens/FirekeeperScreen';
import { VipassanaScreen } from './src/screens/VipassanaScreen';
import { ChildrensSleepScreen } from './src/screens/ChildrensSleepScreen';
import { BodySeaVoyageScreen } from './src/screens/BodySeaVoyageScreen';
import { StarryNightScreen } from './src/screens/StarryNightScreen';
import { MarshCreekScreen } from './src/screens/MarshCreekScreen';
import { QuietCoveScreen } from './src/screens/QuietCoveScreen';
import { PrairieWindScreen } from './src/screens/PrairieWindScreen';
import { WhereTheStarsTurnScreen } from './src/screens/WhereTheStarsTurnScreen';
import { TheFirstSnowScreen } from './src/screens/TheFirstSnowScreen';
import { PlayFortScreen } from './src/screens/PlayFortScreen';
import { FireflyMeadowScreen } from './src/screens/FireflyMeadowScreen';
import { SleepyZooScreen } from './src/screens/SleepyZooScreen';
import { CityOfLightsScreen } from './src/screens/CityOfLightsScreen';
import { RainOnTheRoofScreen } from './src/screens/RainOnTheRoofScreen';
import { TheQuietHallScreen } from './src/screens/TheQuietHallScreen';
import { WhenTheParkSleepsScreen } from './src/screens/WhenTheParkSleepsScreen';
import { ThePaperBirdScreen } from './src/screens/ThePaperBirdScreen';
import { PranayamaScreen } from './src/screens/PranayamaScreen';
import { SquareBreathingScreen } from './src/screens/SquareBreathingScreen';
import { SittingWalkingScreen } from './src/screens/SittingWalkingScreen';
import { VipassanaTimerScreen } from './src/screens/VipassanaTimerScreen';
import { VisionScreen } from './src/screens/VisionScreen';
import { DirectInquiryScreen } from './src/screens/DirectInquiryScreen';
import { ChakraCentersScreen } from './src/screens/ChakraCentersScreen';
import { GeometryOfAttentionScreen } from './src/screens/GeometryOfAttentionScreen';
import { CrownToSoleScreen } from './src/screens/CrownToSoleScreen';
import { RecognizingThoughtScreen } from './src/screens/RecognizingThoughtScreen';
import { WebAppPromptModal } from './src/components/WebAppPromptModal';
import { RootStackParamList, MainTabParamList } from './src/types';
import { colors, typography, spacing } from './src/utils/theme';
import { getSessionById } from './src/data/sessions';
import {
  areNotificationsAvailable,
  scheduleAllSessionNotifications,
  scheduleTeachingNotifications,
  addNotificationResponseListener,
  removeNotificationSubscription,
  setActivePractice,
  isPracticeRoute,
} from './src/services/notifications';

// Global font-scale clamp. Without this, the device's system text-size /
// accessibility "Larger Text" setting multiplies every <Text> at full strength
// (up to ~3.5x), overflowing our fixed layouts (breathing-pattern rows wrap to
// many lines, header badges collide, etc.). We still honor the setting so
// low-vision users get larger text — just capped so layouts stay intact.
const MAX_FONT_SCALE = 1.2;
// @ts-expect-error defaultProps is untyped on these host components but valid at runtime.
Text.defaultProps = Text.defaultProps || {};
// @ts-expect-error see above.
Text.defaultProps.allowFontScaling = true;
// @ts-expect-error see above.
Text.defaultProps.maxFontSizeMultiplier = MAX_FONT_SCALE;
// @ts-expect-error see above.
TextInput.defaultProps = TextInput.defaultProps || {};
// @ts-expect-error see above.
TextInput.defaultProps.allowFontScaling = true;
// @ts-expect-error see above.
TextInput.defaultProps.maxFontSizeMultiplier = MAX_FONT_SCALE;

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createMaterialTopTabNavigator<MainTabParamList>();

const BeginPracticeButton: React.FC<{ onPress: () => void; sessionTitle?: string }> = ({ onPress, sessionTitle }) => {
  return (
    <View style={styles.beginButtonPressable}>
      <TouchableOpacity style={styles.beginButtonPill} onPress={onPress} activeOpacity={0.8}>
        <Text style={styles.beginButtonText}>{sessionTitle ?? 'Begin Practice'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const CustomTabBar: React.FC<any> = ({ state, descriptors, navigation, navigationRef }) => {
  const { getNextDueSession } = useApp();
  const nextSession = getNextDueSession();
  const sessionTemplate = nextSession ? getSessionById(nextSession.templateId) : undefined;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (navigationRef) {
      navigationRef.current = navigation;
    }
  }, [navigation, navigationRef]);

  return (
    <View style={[styles.tabBarContainer, { paddingBottom: insets.bottom }]}>
      {nextSession && (
        <BeginPracticeButton
          onPress={() => navigation.navigate('SessionPlayer', { instanceId: nextSession.id })}
          sessionTitle={sessionTemplate?.title}
        />
      )}
      <View style={styles.tabBar}>
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const label = route.name === 'Settings' ? 'Extras' : route.name;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarTestID}
              onPress={onPress}
              style={styles.tabBarItemCustom}
            >
              <TabIcon label={label} focused={isFocused} />
              <Text style={[styles.tabLabel, { color: isFocused ? colors.primary : colors.textTertiary }]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const TabIcon: React.FC<{ label: string; focused: boolean }> = ({ label, focused }) => {
  const iconSize = 24;
  const color = focused ? colors.primary : colors.textTertiary;
  
  // Use Ionicons instead of Unicode characters for consistent sizing
  let iconName: keyof typeof Ionicons.glyphMap = 'radio-button-on';
  if (label === 'History') {
    iconName = 'calendar-outline';
  } else if (label === 'Settings' || label === 'Extras') {
    iconName = 'settings-sharp';
  }
  
  return (
    <Ionicons 
      name={iconName} 
      size={iconSize} 
      color={color}
    />
  );
};

const MainTabs: React.FC = () => {
  const navigationRef = useRef<any>(null);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigationRef.current) {
        const state = navigationRef.current.getState();
        const currentRoute = state.routes[state.index].name;
        
        if (currentRoute === 'History' || currentRoute === 'Settings') {
          navigationRef.current.navigate('Today');
          return true;
        }
        // On Today (root tab), consume the event so the app stays open
        if (currentRoute === 'Today') {
          return true;
        }
      }
      return false;
    });

    return () => backHandler.remove();
  }, []);

  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} navigationRef={navigationRef} />}
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: true,
      }}
      tabBarPosition="bottom"
      initialRouteName="Today"
    >
      <Tab.Screen
        name="Today"
        component={TodayScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon label="Today" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon label="History" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon label="Settings" focused={focused} />,
        }}
      />
    </Tab.Navigator>
  );
};

const AppNavigator: React.FC = () => {
  const { appSettings, isLoading, todayInstances, userSchedule } = useApp();
  const navigationRef = useRef<any>(null);
  const notificationListener = useRef<Notifications.Subscription | null>(null);

  // Notification scheduling state to prevent race conditions and duplicates
  const schedulingLock = useRef<boolean>(false);
  const schedulingVersion = useRef<number>(0);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScheduledHash = useRef<string>('');

  // Set up notifications (only on native platforms)
  useEffect(() => {
    if (Platform.OS === 'web') return; // Skip notifications on web

    // Clear any pending debounce timer
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    // Debounce scheduling to batch rapid state changes (e.g., during app startup)
    debounceTimer.current = setTimeout(async () => {
      // Increment version to track this scheduling attempt
      const currentVersion = ++schedulingVersion.current;

      console.log(`[Notifications v${currentVersion}] Setting up notifications...`);
      console.log(`[Notifications v${currentVersion}] appSettings.notificationsEnabled:`, appSettings?.notificationsEnabled);
      console.log(`[Notifications v${currentVersion}] todayInstances.length:`, todayInstances.length);
      console.log(`[Notifications v${currentVersion}] userSchedule exists:`, !!userSchedule);

      // Check if all conditions are met
      if (!appSettings?.notificationsEnabled || !userSchedule || todayInstances.length === 0) {
        console.log(`[Notifications v${currentVersion}] Conditions not met, skipping`);
        return;
      }

      // Create a hash of the notification-relevant data to detect actual changes
      // Only include scheduledAt times and enabled status - ignore status changes like COMPLETED
      const instancesHash = todayInstances
        .filter(i => userSchedule.enabledSessions[i.templateId] !== false)
        .map(i => `${i.templateId}:${i.scheduledAt}`)
        .sort()
        .join('|');
      const scheduleHash = `${instancesHash}::${JSON.stringify(userSchedule.quietHours)}`;

      // Skip if nothing has actually changed
      if (scheduleHash === lastScheduledHash.current) {
        console.log(`[Notifications v${currentVersion}] Schedule unchanged, skipping re-schedule`);
        return;
      }

      // Check if another scheduling operation is in progress
      if (schedulingLock.current) {
        console.log(`[Notifications v${currentVersion}] Scheduling already in progress, will retry`);
        // Schedule a retry after a short delay
        debounceTimer.current = setTimeout(() => {
          // Force a re-trigger by invalidating the hash
          lastScheduledHash.current = '';
        }, 500);
        return;
      }

      const available = await areNotificationsAvailable();
      console.log(`[Notifications v${currentVersion}] Notifications available:`, available);

      if (!available) {
        console.log(`[Notifications v${currentVersion}] Notifications not available`);
        return;
      }

      // Check if this version is still current (no newer scheduling attempt started)
      if (currentVersion !== schedulingVersion.current) {
        console.log(`[Notifications v${currentVersion}] Outdated version, aborting (current: ${schedulingVersion.current})`);
        return;
      }

      // Acquire lock
      schedulingLock.current = true;

      try {
        console.log(`[Notifications v${currentVersion}] All conditions met, scheduling notifications...`);
        await scheduleAllSessionNotifications(todayInstances, userSchedule);

        // Update the hash only after successful scheduling
        lastScheduledHash.current = scheduleHash;

        // Log pending notifications for debugging
        const pending = await Notifications.getAllScheduledNotificationsAsync();
        console.log(`[Notifications v${currentVersion}] Pending notifications count:`, pending.length);
      } catch (error) {
        console.error(`[Notifications v${currentVersion}] Error scheduling:`, error);
      } finally {
        // Release lock
        schedulingLock.current = false;
      }
    }, 300); // 300ms debounce to batch rapid changes

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [appSettings?.notificationsEnabled, todayInstances, userSchedule]);

  // Top up the daily-teaching queue. Kept separate from session scheduling: it does
  // not depend on today's instances, only on the teaching settings, and the two
  // cancel independently (see cancelNotificationsByKind).
  useEffect(() => {
    if (Platform.OS === 'web') return; // web teachings ride along with scheduleAllWebNotifications
    if (!userSchedule) return;
    if (!appSettings?.notificationsEnabled) return;

    void (async () => {
      if (!(await areNotificationsAvailable())) return;
      await scheduleTeachingNotifications(userSchedule);
    })();
  }, [
    appSettings?.notificationsEnabled,
    userSchedule?.dailyTeaching.enabled,
    userSchedule?.dailyTeaching.time,
    userSchedule?.quietHours.enabled,
    userSchedule?.quietHours.start,
    userSchedule?.quietHours.end,
  ]);

  // Track whether the visible screen is a practice, so a reminder to sit never
  // lands on top of someone already sitting. One wiring point covers every
  // practice screen, and anything newly added is protected by default —
  // isPracticeRoute works off a list of the screens that are *not* practices.
  const handleRouteChange = useCallback(() => {
    const route = navigationRef.current?.getCurrentRoute();
    if (!route || !isPracticeRoute(route.name)) {
      setActivePractice(null);
      return;
    }

    const params = route.params as { instanceId?: string } | undefined;
    setActivePractice({ route: route.name, instanceId: params?.instanceId });
  }, []);

  // Handle notification responses (only on native platforms)
  useEffect(() => {
    if (Platform.OS === 'web') return; // Skip notifications on web

    notificationListener.current = addNotificationResponseListener((response) => {
      const data = response.notification.request.content.data as {
        kind?: string;
        instanceId?: string;
        index?: number;
      };
      if (!navigationRef.current) return;

      if (data.kind === 'teaching') {
        navigationRef.current.navigate('DailyTeaching', { index: data.index });
      } else if (data.instanceId) {
        navigationRef.current.navigate('SessionPlayer', { instanceId: data.instanceId });
      }
    });

    return () => {
      if (notificationListener.current) {
        removeNotificationSubscription(notificationListener.current);
      }
    };
  }, []);

  // Handle hardware back button for stack screens
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigationRef.current) return false;

      const state = navigationRef.current.getRootState();
      if (!state) return false;

      const currentRoute = state.routes[state.index];

      // First-run onboarding is the root route (index 0) and must not be
      // backed out of. A revisit from Extras is pushed on top of Main, so
      // index > 0 — there it behaves like any other stack screen.
      const isFirstRunOnboarding =
        currentRoute.name === 'Onboarding' && state.index === 0;

      // If we're on a stack screen (not Main), go back
      if (currentRoute.name !== 'Main' && !isFirstRunOnboarding) {
        navigationRef.current.goBack();
        return true;
      }

      return false; // Let the tab navigator handle it
    });

    return () => backHandler.remove();
  }, []);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Preparing your mandala...</Text>
      </View>
    );
  }

  const showOnboarding = !appSettings?.hasCompletedOnboarding;

  return (
    // The key on the container is load-bearing. Completing first-run setup
    // flips hasCompletedOnboarding and swaps the screen list below, and the
    // stack router *keeps* every existing route whose name is still registered
    // in the new list — it only falls through to the new list's first screen
    // when nothing survives. 1c70f70 closed that for the onboarding route by
    // renaming the post-setup copy to "Orientation", but TheView is still
    // registered under the same name in both branches: reach it from the
    // invitation card's "Explore the philosophy" link and it survives the swap,
    // so Main never mounts and both exits on that card ("Begin Direct Inquiry",
    // "Explore on my own") are dead taps.
    //
    // Keying the *container* — not the navigator, which still rehydrates from
    // the container's root state — throws that state away on the swap, so no
    // route can carry over and Main always mounts. This also stops a screen
    // shared by both branches from being a trap for the next one added.
    <NavigationContainer
      key={showOnboarding ? 'onboarding' : 'main'}
      ref={navigationRef}
      onStateChange={handleRouteChange}
      // Dev-only: the teaching screen is otherwise reachable only from a native
      // notification tap, so `?teaching` opens it in the browser for testing.
      onReady={() => {
        if (
          __DEV__ &&
          Platform.OS === 'web' &&
          !showOnboarding &&
          new URLSearchParams(window.location.search).has('teaching')
        ) {
          navigationRef.current?.navigate('DailyTeaching');
        }
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {showOnboarding ? (
          <>
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen
              name="TheView"
              component={TheViewScreen}
              options={{ presentation: 'card' }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            {/* Orientation is also reachable after setup (Extras -> Data ->
                Revisit Orientation). It mounts the same component under a
                *different route name* than first-run "Onboarding", and that
                difference is load-bearing: React Navigation preserves the
                current route across a screen-list change whenever the name
                still exists in the new list. When both branches called it
                "Onboarding", completing first-run setup swapped the tree but
                kept Onboarding as the only route at index 0 — Main never
                mounted, and every exit (Done, close, hardware back) was a
                no-op against an empty stack. The screen reads this name to
                decide revisit mode. */}
            <Stack.Screen
              name="Orientation"
              component={OnboardingScreen}
              options={{ presentation: 'card' }}
            />
            <Stack.Screen
              name="SessionPlayer"
              component={SessionPlayerScreen}
              options={{
                presentation: 'fullScreenModal',
                animation: 'none',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="SilentSit"
              component={SilentSitScreen}
              options={{
                presentation: 'fullScreenModal',
                animation: 'none',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="ScheduleSettings"
              component={ScheduleSettingsScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="DailyTeaching"
              component={DailyTeachingScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="SimpleTimer"
              component={SimpleTimerScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="Journal"
              component={JournalScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="TheView"
              component={TheViewScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="Firekeeper"
              component={FirekeeperScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="Vipassana"
              component={VipassanaScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="ChildrensSleep"
              component={ChildrensSleepScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="BodySeaVoyage"
              component={BodySeaVoyageScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="StarryNight"
              component={StarryNightScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="MarshCreek"
              component={MarshCreekScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="QuietCove"
              component={QuietCoveScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="PrairieWind"
              component={PrairieWindScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="WhereTheStarsTurn"
              component={WhereTheStarsTurnScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="TheFirstSnow"
              component={TheFirstSnowScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="PlayFort"
              component={PlayFortScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="FireflyMeadow"
              component={FireflyMeadowScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="SleepyZoo"
              component={SleepyZooScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="CityOfLights"
              component={CityOfLightsScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="RainOnTheRoof"
              component={RainOnTheRoofScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="TheQuietHall"
              component={TheQuietHallScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="WhenTheParkSleeps"
              component={WhenTheParkSleepsScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="ThePaperBird"
              component={ThePaperBirdScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="Pranayama"
              component={PranayamaScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="SquareBreathing"
              component={SquareBreathingScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="SittingWalking"
              component={SittingWalkingScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="VipassanaTimer"
              component={VipassanaTimerScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="Vision"
              component={VisionScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="DirectInquiry"
              component={DirectInquiryScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="ChakraCenters"
              component={ChakraCentersScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="GeometryOfAttention"
              component={GeometryOfAttentionScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="CrownToSole"
              component={CrownToSoleScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="RecognizingThought"
              component={RecognizingThoughtScreen}
              options={{
                presentation: 'card',
              }}
            />
            <Stack.Screen
              name="SessionComplete"
              component={SessionCompleteScreen}
              options={{
                presentation: 'fullScreenModal',
                animation: 'none',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="MandalaComplete"
              component={MandalaCompleteScreen}
              options={{
                presentation: 'fullScreenModal',
                animation: 'fade',
                gestureEnabled: false,
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <AppNavigator />
        <WebAppPromptModal />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.md,
    marginTop: spacing.md,
  },
  tabBarContainer: {
    backgroundColor: colors.ritualSurface,
    borderTopColor: colors.charcoal,
    borderTopWidth: 1,
  },
  beginButtonPressable: {
    alignSelf: 'center',
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 8,
  },
  beginButtonPill: {
    backgroundColor: colors.agedBrass,
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beginButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: typography.fontWeights.medium as any,
    letterSpacing: 0.5,
  },
  tabBar: {
    flexDirection: 'row',
    height: 78,
    paddingTop: 12,
    paddingBottom: 15,
    backgroundColor: colors.ritualSurface,
  },
  tabBarItemCustom: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 5,
  },
  tabLabel: {
    fontSize: typography.fontSizes.xs,
    marginTop: 2,
    marginBottom: 0,
  },
  tabIcon: {
    fontSize: 22,
  },
});
