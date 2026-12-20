import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { focusFirst, isScreenReaderOn, say, stopSpeaking } from '../lib/a11y';
import type { AccessibleRoute } from '../lib/api';
import { locationForSummary, readPosition } from '../lib/location';
import { walkingUrl } from '../lib/maps';
import { routeSummary } from '../lib/routes';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';
import { BigButton } from './BigButton';
import { ScreenHeader } from './ScreenHeader';

const LOCATING = 'Konumun aranıyor…';
const NO_MAPS = 'Google Maps açılamadı.';

/** An accessible route (G40): spoken summary and hand-off to Google Maps. */
export function AccessibleRouteView({ route, onBack }: { route: AccessibleRoute; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [summary, setSummary] = useState<string | null>(null);
  const cardRef = useRef<ViewRef>(null);
  const focused = useRef(true);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        stopSpeaking();
      };
    }, []),
  );

  useEffect(() => {
    let gone = false;
    // Stays "Konumun aranıyor" while the reading is on its way.
    locationForSummary().then((konum) => {
      if (!gone) setSummary(routeSummary(route, konum, konum?.adres ?? null));
    });
    return () => {
      gone = true;
    };
  }, [route]);

  // With VoiceOver the focused card reads the summary; a second announcement would overlap it.
  useEffect(() => {
    if (!summary || !focused.current) return;
    let cancel = () => {};
    let gone = false;
    isScreenReaderOn().then((on) => {
      if (gone) return;
      if (on) cancel = focusFirst(cardRef);
      else say(summary);
    });
    return () => {
      gone = true;
      cancel();
    };
  }, [summary]);

  const open = (url: string) => {
    stopSpeaking();
    Linking.openURL(url).catch(() => say(NO_MAPS));
  };

  // Read again at the press: the user may have walked to the start since the screen opened.
  const openWalking = async () => {
    stopSpeaking();
    const here = await readPosition();
    if (focused.current) open(walkingUrl(here, route.baslangic, route.varis));
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={onBack}>
      <ScreenHeader title={route.ad} backHint="Rota listesine döner." onBack={onBack} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, INSET) }]}
      >
        <View ref={cardRef} accessible style={styles.card}>
          <Text maxFontSizeMultiplier={1.8} style={styles.text}>
            {summary ?? LOCATING}
          </Text>
        </View>

        <View style={styles.actions}>
          {summary ? (
            <BigButton
              title="ÖZETİ DİNLE"
              accessibilityLabel="Özeti dinle"
              accessibilityHint="Rota özetini yeniden okur."
              variant="dark"
              titleSize={22}
              radii={{ top: 24, bottom: 24 }}
              onPress={() => say(summary, { cut: true })}
            />
          ) : null}
          <BigButton
            title="GOOGLE MAPS'TE AÇ"
            accessibilityLabel="Google Maps'te aç"
            accessibilityHint="Yürüyüş tarifi açar: bulunduğun yerden başlangıca, oradan hedefe."
            variant="yellow"
            titleSize={30}
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={openWalking}
            style={styles.main}
          />
        </View>
      </ScrollView>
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
  content: { flexGrow: 1, gap: INSET },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18 },
  text: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 22 },
  actions: { gap: INSET, marginTop: 'auto' },
  main: { minHeight: 100 },
});
