import React, { useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import { SessionCard } from '../components/SessionCard';
import { MandalaComplete } from '../components/MandalaComplete';
import { SpecialDayCard } from '../components/SpecialDayCard';
import { specialDayFor } from '../data/specialDays';
import { getSessionById } from '../data/sessions';
import { consumePendingPractice } from '../services/pendingPractice';
import { colors, typography, spacing, borderRadius } from '../utils/theme';
import { RootStackParamList, SessionStatus } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export const TodayScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const {
    todayInstances,
    refreshTodayInstances,
    skipSession,
  } = useApp();

  useFocusEffect(
    useCallback(() => {
      refreshTodayInstances();
    }, [refreshTodayInstances])
  );

  // If onboarding handed off a practice to start (e.g. the closing Direct
  // Inquiry invitation), launch it now that the main tree has mounted.
  useEffect(() => {
    const pending = consumePendingPractice();
    if (pending) {
      navigation.navigate(pending);
    }
  }, [navigation]);

  const handleStart = useCallback((instanceId: string) => {
    navigation.navigate('SessionPlayer', { instanceId });
  }, [navigation]);

  const handleSkip = useCallback(async (instanceId: string) => {
    await skipSession(instanceId);
  }, [skipSession]);

  const handleShare = useCallback((instanceId: string, templateId: string, endedAt?: string) => {
    const session = getSessionById(templateId);
    if (session) {
      navigation.navigate('SessionComplete', {
        instanceId,
        sessionTitle: session.title,
        dedication: session.dedication,
        shareMessage: session.shareMessage,
        completedAt: endedAt,
      });
    }
  }, [navigation]);

  const today = format(new Date(), 'EEEE, MMMM d');
  const specialDay = specialDayFor();

  // Check if all sessions are completed for today
  const allSessionsComplete =
    todayInstances.length > 0 &&
    todayInstances.every((instance) => instance.status === SessionStatus.COMPLETED);

  // Find the next scheduled session (first DUE or UPCOMING session)
  const nextSessionId = todayInstances.find(
    (instance) =>
      instance.status === SessionStatus.DUE ||
      instance.status === SessionStatus.UPCOMING
  )?.id;

  // Evening catch-up: sit everything not yet completed in one silent stretch.
  const remaining = todayInstances.filter((i) => i.status !== SessionStatus.COMPLETED);
  const remainingMin = Math.round(
    remaining.reduce((sum, i) => sum + (getSessionById(i.templateId)?.durationSec ?? 0), 0) / 60
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        pinchGestureEnabled={false}
        maximumZoomScale={1}
        minimumZoomScale={1}
      >
        <Image
          source={require('../../assets/mandala-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        
        {allSessionsComplete && (
          <MandalaComplete
            onPress={() => navigation.navigate('MandalaComplete', { date: format(new Date(), 'yyyy-MM-dd') })}
          />
        )}

        <View style={styles.dotsContainer}>
          {todayInstances.map((instance) => (
            <View
              key={instance.id}
              style={[
                styles.dot,
                instance.status === SessionStatus.COMPLETED && styles.dotFilled,
                allSessionsComplete && styles.dotComplete,
              ]}
            />
          ))}
        </View>

        <View style={styles.header}>
          <Text style={styles.greeting}>Today</Text>
          <Text style={styles.date}>{today}</Text>
        </View>

        {specialDay && <SpecialDayCard day={specialDay} />}

        <View style={styles.sessionsContainer}>
          <Text style={styles.sectionTitle}>Your Mandala</Text>
          {todayInstances.map((instance) => (
            <SessionCard
              key={instance.id}
              instance={instance}
              isNextSession={instance.id === nextSessionId}
              onStart={() => handleStart(instance.id)}
              onSkip={() => handleSkip(instance.id)}
              onShare={() => handleShare(instance.id, instance.templateId, instance.endedAt)}
            />
          ))}
        </View>

        {remaining.length >= 2 && (
          <TouchableOpacity
            style={styles.silentSitLink}
            onPress={() => navigation.navigate('SilentSit')}
          >
            <Text style={styles.silentSitText}>
              Sit the remaining {remaining.length} in silence · {remainingMin} min
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.gentleReminder}>
          <Text style={styles.reminderText}>
            Practice without edges.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  logo: {
    // The old asset carried its own whitespace inside the PNG: in a 240 box its
    // transparent padding rendered as 36.5px above the artwork and 16px below —
    // asymmetric, and invisible from here. Trimming the asset removed it, and
    // since `contain` centers what's left, matching the mark's *size* alone
    // still sat it 10.4px high with a correspondingly larger gap underneath.
    //
    // So the box is now the artwork's own size (213x188 renders the mark at
    // 213x187.7, matching the previous 212.7x187.4) and that whitespace is
    // explicit margin instead of baked-in transparency. Same geometry as
    // before, within a pixel — but now it's visible in code and adjustable.
    width: 213,
    height: 188,
    marginTop: 37,
    marginBottom: spacing.md + spacing.xs,
    alignSelf: 'center',
    opacity: 0.9,
  },
  header: {
    marginBottom: spacing.lg,
  },
  greeting: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
  },
  date: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    marginTop: spacing.xs,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.textTertiary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dotComplete: {
    backgroundColor: colors.completeMandala,
    borderColor: colors.completeMandala,
  },
  nextSessionButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  nextSessionLabel: {
    color: colors.white,
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.semibold,
  },
  sessionsContainer: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.medium,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.md,
  },
  silentSitLink: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  silentSitText: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.sm,
    textDecorationLine: 'underline',
    textDecorationColor: colors.textMuted,
  },
  gentleReminder: {
    alignItems: 'center',
    padding: spacing.lg,
  },
  reminderText: {
    color: colors.textMuted,
    fontSize: typography.fontSizes.sm,
    fontStyle: 'italic',
  },
});
