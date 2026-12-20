import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { whereAnswer } from '../lib/answers';
import { focusFirst, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import { openSettings } from '../lib/permissions';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const SEARCHING = 'Yerin aranıyor…';

export default function Nerede() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [message, setMessage] = useState(SEARCHING);
  const [denied, setDenied] = useState(false);

  const againRef = useRef<ViewRef>(null);
  // Bumped on every new request and on leaving; answers to older ones are dropped.
  const runRef = useRef(0);
  const deniedRef = useRef(false);

  const locate = useCallback(async () => {
    const id = ++runRef.current;
    stopSpeaking();
    setMessage(SEARCHING);
    say(SEARCHING);
    const answer = await whereAnswer();
    if (id !== runRef.current) return;
    deniedRef.current = answer.denied;
    setDenied(answer.denied);
    setMessage(answer.text);
    say(answer.text);
  }, []);

  useFocusEffect(
    useCallback(() => {
      locate();
      // Back from Settings, where the permission may have been granted.
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active' && deniedRef.current) locate();
      });
      return () => {
        subscription.remove();
        runRef.current++;
        stopSpeaking();
      };
    }, [locate]),
  );

  useEffect(() => focusFirst(againRef), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, INSET) }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title="Neredeyim?" backHint="Keşfet ekranına döner." onBack={goBack} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text maxFontSizeMultiplier={1.8} style={styles.message}>
          {message}
        </Text>
        {denied ? (
          <BigButton
            title="AYARLARI AÇ"
            accessibilityLabel="Ayarları aç"
            accessibilityHint="iPhone ayarlarında konum iznini açar."
            variant="white"
            titleSize={24}
            radii={{ top: 24, bottom: 24 }}
            onPress={openSettings}
          />
        ) : null}
      </ScrollView>

      <BigButton
        ref={againRef}
        title="TEKRAR OKU"
        accessibilityLabel="Tekrar oku"
        accessibilityHint="Yerini yeniden bulup okur."
        variant="yellow"
        titleSize={34}
        radii={{ top: 24, bottom: BUTTON_RADIUS }}
        onPress={locate}
        style={styles.again}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: INSET,
    gap: INSET,
  },
  scroll: { flex: 1 },
  content: { gap: INSET },
  message: {
    color: colors.white,
    backgroundColor: colors.surface,
    fontFamily: fonts.extraBold,
    fontSize: 28,
    padding: 20,
    borderRadius: 24,
    overflow: 'hidden',
  },
  again: { minHeight: 110 },
});
