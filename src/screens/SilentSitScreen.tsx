import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Alert,
  AppState,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Audio } from 'expo-av';
import { Asset } from 'expo-asset';
import { useApp } from '../context/AppContext';
import { getSessionById } from '../data/sessions';
import { colors, typography, spacing, borderRadius } from '../utils/theme';
import { RootStackParamList, SessionStatus, SessionTemplate } from '../types';
import { backgroundTimer } from '../services/backgroundTimer';
import {
  cancelSessionNotificationsFor,
  scheduleSessionNotification,
} from '../services/notifications';
import { trackMeditationStart, trackMeditationComplete, trackMeditationEndEarly } from '../services/analytics';
import { BreathingMandalaButton } from '../components/BreathingMandalaButton';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

// The wood block from Pranayama's hold phase marks each session boundary.
const WOOD_BLOCK = require('../../assets/audio/pranayama-muted.mp3');
const KEEP_AWAKE_TAG = 'silent-sit';

type Phase = 'ready' | 'countdown' | 'playing' | 'paused';

interface Segment {
  instanceId: string;
  session: SessionTemplate;
}

// Every session not yet completed today, in schedule order. One unbroken silent
// sitting covers them all; each crosses into COMPLETED the moment its own stretch
// of time has been sat, so ending early still credits what was finished.
export const SilentSitScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const { todayInstances, completeSession, appSettings, userSchedule } = useApp();

  // Snapshot once — the queue must not shift as segments complete underneath it.
  const [segments] = useState<Segment[]>(() =>
    todayInstances
      .filter((i) => i.status !== SessionStatus.COMPLETED)
      .map((i) => ({ instanceId: i.id, session: getSessionById(i.templateId) }))
      .filter((s): s is Segment => !!s.session)
  );
  const [boundaries] = useState<number[]>(() => {
    let sum = 0;
    return segments.map((s) => (sum += s.session.durationSec));
  });
  const totalSec = boundaries[boundaries.length - 1] ?? 0;

  const [phase, setPhase] = useState<Phase>('ready');
  const [countdown, setCountdown] = useState(5);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [credited, setCredited] = useState(0);

  const accumulatedMsRef = useRef(0); // time sat before the current run
  const runStartRef = useRef<number | null>(null);
  const creditedRef = useRef(0);
  const finishedRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const woodBlockRef = useRef<Audio.Sound | null>(null);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const startedOnceRef = useRef(false);

  // Latest context action, for callbacks that outlive their render.
  const completeRef = useRef(completeSession);
  completeRef.current = completeSession;

  const getElapsedMs = () =>
    accumulatedMsRef.current + (runStartRef.current !== null ? Date.now() - runStartRef.current : 0);

  const loadWoodBlock = async () => {
    if (woodBlockRef.current) return;
    try {
      if (Platform.OS !== 'web') {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: true,
          interruptionModeAndroid: 1,
          interruptionModeIOS: 0,
        });
      }
      let source: number | { uri: string } = WOOD_BLOCK;
      if (Platform.OS === 'web') {
        const asset = Asset.fromModule(WOOD_BLOCK);
        await asset.downloadAsync();
        source = { uri: asset.uri };
      }
      const { sound } = await Audio.Sound.createAsync(source, { shouldPlay: false });
      woodBlockRef.current = sound;
    } catch (e) {
      console.error('[SilentSit] wood block load error:', e);
    }
  };

  const playWoodBlock = async () => {
    try {
      if (woodBlockRef.current) {
        await woodBlockRef.current.setPositionAsync(0);
        await woodBlockRef.current.playAsync();
      }
    } catch (e) {
      console.error('[SilentSit] wood block play error:', e);
    }
  };

  const credit = (segment: Segment) => {
    trackMeditationComplete(segment.session.title, segment.session.practiceType, segment.session.durationSec);
    // Serialize the writes: a catch-up after the screen was off can cross several
    // boundaries in one tick.
    writeChainRef.current = writeChainRef.current
      .then(() => completeRef.current(segment.instanceId))
      .catch((error) => console.error('Failed to persist silent-sit completion:', error));
  };

  const stopRunning = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    backgroundTimer.stop();
    Promise.resolve()
      .then(() => deactivateKeepAwake(KEEP_AWAKE_TAG))
      .catch(() => {});
  };

  const finish = () => {
    finishedRef.current = true;
    stopRunning();
    const last = segments[segments.length - 1]?.session;
    navigation.replace('SessionComplete', {
      sessionTitle: 'Silent Sit',
      dedication: last?.dedication,
      shareMessage: 'Sat in silence tonight',
      duration: Math.round(totalSec / 60),
      playEndingGong: true,
    });
  };

  // Credit every boundary that wall-clock time has passed. Idempotent, so it is
  // safe to call from the JS interval, the Android service tick and AppState.
  const tick = () => {
    if (finishedRef.current) return;
    const elapsed = getElapsedMs() / 1000;
    let crossed = 0;
    while (creditedRef.current < segments.length && elapsed >= boundaries[creditedRef.current]) {
      credit(segments[creditedRef.current]);
      creditedRef.current++;
      crossed++;
    }
    if (crossed) setCredited(creditedRef.current);
    if (creditedRef.current >= segments.length) {
      finish();
      return;
    }
    // One knock, however many boundaries a catch-up crossed.
    if (crossed) void playWoodBlock();
    setElapsedSec(Math.min(totalSec, Math.floor(elapsed)));
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  const startRunning = async () => {
    runStartRef.current = Date.now();
    try {
      await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    } catch (_e) {}
    intervalRef.current = setInterval(() => tickRef.current(), 1000);
    if (Platform.OS === 'android') {
      // Foreground service keeps the sit alive with the screen off.
      const remaining = Math.max(1, Math.ceil(totalSec - getElapsedMs() / 1000));
      await backgroundTimer.start(
        remaining,
        () => tickRef.current(),
        () => tickRef.current()
      );
    }
  };

  const handleBegin = async () => {
    await loadWoodBlock(); // inside the tap gesture, for Safari autoplay
    setCountdown(5);
    setPhase('countdown');
  };

  // Countdown into the sit
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
    setPhase('playing');
    if (!startedOnceRef.current) {
      startedOnceRef.current = true;
      trackMeditationStart('Silent Sit', 'SILENT_SIT');
      // These sessions are being sat now — their reminders have nothing to say.
      void cancelSessionNotificationsFor(segments.map((s) => s.instanceId));
    }
    void startRunning();
  }, [phase, countdown]);

  // Catch up the moment the app returns to the foreground (iOS suspends JS while
  // the screen is locked).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') tickRef.current();
    });
    return () => sub.remove();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      backgroundTimer.stop();
      Promise.resolve()
        .then(() => deactivateKeepAwake(KEEP_AWAKE_TAG))
        .catch(() => {});
      woodBlockRef.current?.unloadAsync().catch(() => {});
      woodBlockRef.current = null;
    };
  }, []);

  const handlePause = () => {
    tick();
    if (finishedRef.current) return;
    if (runStartRef.current !== null) {
      accumulatedMsRef.current += Date.now() - runStartRef.current;
      runStartRef.current = null;
    }
    stopRunning();
    setPhase('paused');
  };

  const handleResume = () => {
    setPhase('playing');
    void startRunning();
  };

  const handleEnd = () => {
    const endSit = async () => {
      tick(); // credit anything that just finished
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopRunning();
      if (startedOnceRef.current) {
        trackMeditationEndEarly('Silent Sit', 'SILENT_SIT', Math.floor(getElapsedMs() / 1000));
        // Put back the reminders cancelled at the start, for sessions still ahead.
        if (appSettings?.notificationsEnabled && userSchedule) {
          const unsat = new Set(segments.slice(creditedRef.current).map((s) => s.instanceId));
          for (const instance of todayInstances) {
            if (unsat.has(instance.id)) {
              void scheduleSessionNotification(instance, userSchedule);
            }
          }
        }
      }
      navigation.goBack();
    };

    if (phase !== 'playing') {
      void endSit();
    } else if (Platform.OS === 'web') {
      if (window.confirm('End the sit? Sessions you have finished will still count.')) {
        void endSit();
      }
    } else {
      Alert.alert('End Sit', 'Sessions you have finished will still count.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'End', style: 'destructive', onPress: () => void endSit() },
      ]);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (segments.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.meditationView}>
          <Text style={styles.meditationPrompt}>Nothing left to sit today.</Text>
          <TouchableOpacity style={[styles.resumeButton, { marginTop: spacing.lg }]} onPress={() => navigation.goBack()}>
            <Text style={styles.resumeButtonText}>Return</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const totalMin = Math.round(totalSec / 60);
  const current = segments[Math.min(credited, segments.length - 1)].session;
  const dots = (
    <View style={styles.dots}>
      {segments.map((s, i) => (
        <View key={s.instanceId} style={[styles.dot, i < credited && styles.dotFilled]} />
      ))}
    </View>
  );

  if (phase === 'playing' || phase === 'paused') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.meditationView}>
          <TouchableOpacity
            style={[styles.endButtonFloating, { top: insets.top + spacing.sm }]}
            onPress={handleEnd}
          >
            <Text style={styles.endButtonText}>End</Text>
          </TouchableOpacity>

          <View style={styles.meditationContent}>
            <Text style={styles.meditationTitle}>{current.title}</Text>
            <Text style={styles.meditationTimer}>{formatTime(totalSec - elapsedSec)}</Text>
            {dots}
            <Text style={styles.meditationPrompt}>
              {phase === 'paused' ? 'Paused' : current.shortPrompt}
            </Text>
          </View>

          <View style={styles.meditationControls}>
            {phase === 'paused' ? (
              <TouchableOpacity style={styles.resumeButton} onPress={handleResume}>
                <Text style={styles.resumeButtonText}>Resume</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.pauseButton} onPress={handlePause}>
                <Text style={styles.pauseButtonText}>Pause</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeButton} onPress={handleEnd}>
          <Text style={styles.closeButtonText}>End</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.sessionTitle}>Silent Sit</Text>
          <Text style={styles.timer}>{formatTime(totalSec)}</Text>
        </View>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.preSessionView}>
        {phase === 'countdown' ? (
          <>
            <Text style={styles.countdownNumber}>{countdown}</Text>
            <Text style={styles.countdownText}>
              {countdown === 0 ? 'Begin...' : 'Prepare yourself...'}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.preSessionPrompt}>
              The remaining {segments.length === 1 ? 'session' : `${segments.length} sessions`}, in silence.
            </Text>
            <Text style={styles.preSessionInstruction}>
              {totalMin} minutes. A wood block marks each session; a gong closes the sit.
            </Text>
            {segments.map((s) => (
              <Text key={s.instanceId} style={styles.segmentTitle}>{s.session.title}</Text>
            ))}
          </>
        )}
      </View>

      <View style={styles.controls}>
        {phase === 'ready' && <BreathingMandalaButton onPress={handleBegin} />}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.charcoal,
  },
  closeButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  closeButtonText: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.md,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerRight: {
    width: 50,
  },
  sessionTitle: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.semibold,
  },
  timer: {
    color: colors.accent,
    fontSize: typography.fontSizes.xxl,
    fontWeight: typography.fontWeights.bold,
    marginTop: spacing.xs,
  },
  preSessionView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  preSessionPrompt: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.xxl,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: typography.fontSizes.xxl * typography.lineHeights.relaxed,
  },
  preSessionInstruction: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.md,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  segmentTitle: {
    color: colors.textMuted,
    fontSize: typography.fontSizes.sm,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  countdownNumber: {
    color: colors.accent,
    fontSize: 120,
    fontWeight: typography.fontWeights.light,
    marginBottom: spacing.lg,
    letterSpacing: 4,
  },
  countdownText: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.lg,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  controls: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  meditationView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  endButtonFloating: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  endButtonText: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.md,
  },
  meditationContent: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  meditationTitle: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.lg,
    marginBottom: spacing.md,
  },
  meditationTimer: {
    color: colors.accent,
    fontSize: 72,
    fontWeight: typography.fontWeights.light,
    marginBottom: spacing.lg,
    letterSpacing: 4,
  },
  meditationPrompt: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.md,
    fontStyle: 'italic',
    textAlign: 'center',
    maxWidth: 300,
  },
  meditationControls: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pauseButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.ritualSurface,
  },
  pauseButtonText: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
  },
  resumeButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary,
  },
  resumeButtonText: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.medium,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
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
});
