import { CameraView } from 'expo-camera';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, PanResponder, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { focusFirst, isScreenReaderOn, onScreenReaderChange, say } from '../lib/a11y';
import {
  CAMERA_DENIED_MESSAGE,
  canDescribe,
  getStatuses,
  openSettings,
  requestPermission,
  type Statuses,
} from '../lib/permissions';
import { isOnboarded } from '../lib/storage';
import { swipeHandlers } from '../lib/swipe';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

export default function Index() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [statuses, setStatuses] = useState<Statuses | null>(null);
  // The camera is mounted only while this screen is focused, so other screens (and LiveKit) can use it (K9).
  const [focused, setFocused] = useState(false);
  const helpRef = useRef<ViewRef>(null);
  // Treated as on until known, so the swipe never competes with VoiceOver.
  const [screenReader, setScreenReader] = useState(true);
  // For sighted users; VoiceOver users have the KEŞFET button (G29).
  const swipe = useMemo(
    () => PanResponder.create(swipeHandlers(screenReader, () => router.push('/kesfet'))),
    [screenReader],
  );

  useEffect(() => {
    isScreenReaderOn().then(setScreenReader);
    return onScreenReaderChange(setScreenReader);
  }, []);

  useEffect(() => {
    isOnboarded().then(setOnboarded);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      getStatuses().then(setStatuses);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') getStatuses().then(setStatuses);
      });
      return () => {
        setFocused(false);
        subscription.remove();
      };
    }, []),
  );

  useEffect(() => {
    if (focused && onboarded) return focusFirst(helpRef);
  }, [focused, onboarded]);

  if (onboarded === null) return <View style={styles.screen} />;
  if (!onboarded) return <Redirect href="/onboarding" />;

  const cameraOn = statuses !== null && canDescribe(statuses);
  const cameraDenied = statuses?.camera === 'denied';

  const askForHelp = async () => {
    let camera = (await getStatuses()).camera;
    if (camera === 'undetermined') {
      camera = await requestPermission('camera');
      setStatuses(await getStatuses());
    }
    if (camera === 'granted') router.push('/assist');
    else say(CAMERA_DENIED_MESSAGE);
  };

  return (
    <View style={styles.screen}>
      {focused && cameraOn ? (
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          accessibilityIgnoresInvertColors
        >
          <CameraView style={StyleSheet.absoluteFill} facing="back" />
        </View>
      ) : null}

      <View
        {...swipe.panHandlers}
        style={[styles.top, !cameraDenied && { height: height * 0.2 - INSET }, { paddingTop: insets.top }]}
      >
        {cameraOn ? (
          <Text maxFontSizeMultiplier={1.6} style={styles.badge}>
            Kamera açık
          </Text>
        ) : null}
        {cameraDenied ? (
          <>
            <Text maxFontSizeMultiplier={1.6} style={styles.notice}>
              {CAMERA_DENIED_MESSAGE}
            </Text>
            <BigButton
              title="AYARLARI AÇ"
              accessibilityLabel="Ayarları aç"
              accessibilityHint="iPhone ayarlarında kamera iznini açar."
              variant="white"
              titleSize={24}
              radii={{ top: 24, bottom: 24 }}
              onPress={openSettings}
              style={styles.settings}
            />
          </>
        ) : null}
      </View>

      {/* Scrolls only when large text does not fit. */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.buttons, { paddingBottom: Math.max(insets.bottom, INSET) }]}
      >
        <BigButton
          ref={helpRef}
          title="YARDIM İSTE"
          subtitle="Ne gördüğümü anlatayım"
          accessibilityLabel="Yardım iste"
          accessibilityHint="Kameranın gördüğünü anlatır ve sorularını yanıtlar."
          variant="yellow"
          titleSize={48}
          radii={{ top: BUTTON_RADIUS, bottom: 24 }}
          onPress={askForHelp}
          style={styles.button}
        />
        <BigButton
          title="İBB ARA"
          subtitle="Görüntülü destek masası"
          accessibilityLabel="İBB ara"
          accessibilityHint="İBB destek masasına görüntülü bağlanır."
          variant="blue"
          titleSize={48}
          radii={{ top: 24, bottom: 24 }}
          onPress={() => router.push('/call')}
          style={styles.button}
        />
        <BigButton
          title="KEŞFET"
          accessibilityLabel="Keşfet"
          accessibilityHint="İETT canlı otobüs saatleri ve diğer özellikler."
          variant="white"
          titleSize={34}
          radii={{ top: 24, bottom: BUTTON_RADIUS }}
          onPress={() => router.push('/kesfet')}
          style={styles.explore}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { paddingHorizontal: INSET, alignItems: 'stretch', gap: 8 },
  badge: {
    alignSelf: 'center',
    color: colors.white,
    backgroundColor: colors.background,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  notice: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 19, textAlign: 'center' },
  settings: { minHeight: 64, padding: 8 },
  scroll: { flex: 1 },
  buttons: { flexGrow: 1, padding: INSET, gap: INSET },
  button: { flexGrow: 1, minHeight: 150 },
  explore: { minHeight: 110 },
});
