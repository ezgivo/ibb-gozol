import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { registerGlobals } from '@livekit/react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { announce, useReduceMotion } from '../lib/a11y';
import { primeLocation } from '../lib/location';
import { colors, fonts } from '../theme';

// WebRTC globals must exist before any LiveKit code runs.
registerGlobals();
SplashScreen.preventAutoHideAsync();

const INTRO_MS = 1200;

/** Shown once after the native splash. Hidden from VoiceOver focus so the announcement is heard only once. */
function Intro() {
  const { width } = useWindowDimensions();
  const size = width * 0.4;
  return (
    <View style={styles.intro} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image
        source={require('../../assets/splash-amblem.png')}
        style={{ width: size, height: size * (705 / 520) }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <Text maxFontSizeMultiplier={1.6} style={styles.title}>
        İBB GözOl
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_800ExtraBold,
  });
  const reduceMotion = useReduceMotion();
  // null until Reduce Motion is known; with it on, the intro is skipped.
  const [intro, setIntro] = useState<boolean | null>(null);
  // A font that fails to load must not leave the app stuck on the splash screen.
  const ready = (loaded || error !== null) && intro !== null;

  useEffect(() => {
    primeLocation();
  }, []);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => setIntro(!reduce));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // The screens mount after the intro, so their own speech and focus do not cut it off.
  useEffect(() => {
    if (!ready || !intro) return;
    announce('İBB GözOl açılıyor');
    const timer = setTimeout(() => setIntro(false), INTRO_MS);
    return () => clearTimeout(timer);
  }, [ready, intro]);

  if (!ready) return null;
  if (intro) {
    return (
      <>
        <StatusBar style="light" />
        <Intro />
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? 'none' : 'default',
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  intro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, backgroundColor: colors.brand },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 34, textAlign: 'center' },
});
