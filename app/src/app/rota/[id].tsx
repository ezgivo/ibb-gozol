import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccessibleRouteView } from '../../components/AccessibleRouteView';
import { BigButton } from '../../components/BigButton';
import { ScreenHeader } from '../../components/ScreenHeader';
import { announce, focusFirst, prefetchSpeech, say, settleFocus, stopSpeaking, useEscapeBack } from '../../lib/a11y';
import { routes, type Route } from '../../lib/api';
import { errorMessage } from '../../lib/intent';
import { walkToUrl } from '../../lib/maps';
import { createTourPlayer, type TourState } from '../../lib/tour';
import type { ViewRef } from '../../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../../theme';

const AWAKE_TAG = 'tur';
const LOADING = 'Rota yükleniyor…';
const NO_MAPS = 'Google Maps açılamadı.';
const START: TourState = { phase: 'idle', index: 0 };

export default function Rota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [route, setRoute] = useState<Route | null>(null);
  const [state, setState] = useState<TourState>(START);
  const [status, setStatus] = useState<string | null>(LOADING);

  const firstRef = useRef<ViewRef>(null);
  const playerRef = useRef<ReturnType<typeof createTourPlayer>>(undefined);

  const tour = route?.tur === 'gezi' && route.bulusma ? route : null;
  const { phase, index } = state;

  const load = useCallback(async () => {
    setStatus(LOADING);
    try {
      const found = (await routes()).find((item) => item.id === id);
      setRoute(found ?? null);
      setStatus(found ? null : 'Bu rota bulunamadı.');
    } catch (error) {
      const text = errorMessage(error);
      setStatus(text);
      say(text);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (route?.tur !== 'gezi') return;
    const player = createTourPlayer(route.duraklar, {
      say,
      prefetch: prefetchSpeech,
      halt: stopSpeaking,
      settle: settleFocus,
      onChange: setState,
    });
    playerRef.current = player;
    return player.dispose;
  }, [route]);

  // Leaving the screen keeps the place in the tour.
  useFocusEffect(useCallback(() => () => playerRef.current?.pause(), []));

  // A locked screen would end the narration.
  useEffect(() => {
    if (phase !== 'playing') return;
    activateKeepAwakeAsync(AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(AWAKE_TAG).catch(() => {});
    };
  }, [phase]);

  const loaded = route !== null;
  useEffect(() => (loaded ? focusFirst(firstRef) : undefined), [loaded]);

  const pause = () => {
    playerRef.current?.pause();
    // Ends the VoiceOver announcement in progress; silent without VoiceOver.
    announce('Durduruldu.', { cut: true });
  };

  const openMaps = () => {
    if (!tour) return;
    playerRef.current?.pause();
    stopSpeaking();
    Linking.openURL(walkToUrl(tour.duraklar[index])).catch(() => say(NO_MAPS));
  };

  if (route?.tur === 'engelsiz' && route.varis) return <AccessibleRouteView route={route} onBack={goBack} />;

  const stops = tour?.duraklar ?? [];
  const stop = stops[index];
  const playing = phase === 'playing';
  const main =
    phase === 'idle'
      ? { title: 'SESLİ DİNLE', label: 'Sesli dinle', hint: 'Seçili duraktan başlayarak okur.' }
      : playing
        ? { title: 'DURDUR', label: 'Durdur', hint: 'Okumayı durdurur.' }
        : { title: 'DEVAM', label: 'Devam', hint: 'Kaldığı yerden okur.' };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title={route?.ad ?? 'Rota'} backHint="Rota listesine döner." onBack={goBack} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, INSET) }]}
      >
        {status ? (
          <Text maxFontSizeMultiplier={1.8} style={styles.status}>
            {status}
          </Text>
        ) : null}

        {!route && status !== LOADING ? (
          <BigButton
            title="TEKRAR DENE"
            accessibilityLabel="Tekrar dene"
            accessibilityHint="Rotayı yeniden yükler."
            variant="white"
            titleSize={24}
            radii={{ top: 24, bottom: 24 }}
            onPress={load}
          />
        ) : null}

        {stop ? (
          <View accessible style={styles.card}>
            <Text maxFontSizeMultiplier={1.8} style={styles.count}>
              {index + 1} / {stops.length} durak
            </Text>
            <Text maxFontSizeMultiplier={1.6} style={styles.name}>
              {stop.ad}
            </Text>
            <Text maxFontSizeMultiplier={1.8} style={styles.text}>
              {stop.betimleme}
            </Text>
            <Text maxFontSizeMultiplier={1.8} style={styles.text}>
              {stop.bilgi}
            </Text>
          </View>
        ) : null}

        {stop ? (
          <View style={styles.actions}>
            <View style={styles.row}>
              <BigButton
                title="ÖNCEKİ"
                accessibilityLabel="Önceki durak"
                accessibilityHint={index > 0 ? `${stops[index - 1].ad} seçilir.` : 'İlk duraktasın.'}
                variant="dark"
                titleSize={22}
                radii={{ top: 24, bottom: 24 }}
                onPress={() => playerRef.current?.previous()}
                style={styles.half}
              />
              <BigButton
                title="SONRAKİ"
                accessibilityLabel="Sonraki durak"
                accessibilityHint={index < stops.length - 1 ? `${stops[index + 1].ad} seçilir.` : 'Son duraktasın.'}
                variant="dark"
                titleSize={22}
                radii={{ top: 24, bottom: 24 }}
                onPress={() => playerRef.current?.next()}
                style={styles.half}
              />
            </View>
            {phase !== 'idle' ? (
              <BigButton
                title="TEKRAR DİNLE"
                accessibilityLabel="Tekrar dinle"
                accessibilityHint={`${stop.ad} baştan okunur.`}
                variant="dark"
                titleSize={22}
                radii={{ top: 24, bottom: 24 }}
                onPress={() => playerRef.current?.repeat()}
              />
            ) : null}
            {!playing ? (
              <BigButton
                title="GOOGLE MAPS İLE GİT"
                accessibilityLabel="Google Maps ile git"
                accessibilityHint={`Google Maps'te ${stop.ad} için yürüyüş tarifi açar.`}
                variant="yellow"
                titleSize={26}
                radii={{ top: 24, bottom: 24 }}
                onPress={openMaps}
              />
            ) : null}
            <BigButton
              ref={firstRef}
              title={main.title}
              accessibilityLabel={main.label}
              accessibilityHint={main.hint}
              variant={playing ? 'yellow' : 'white'}
              titleSize={32}
              radii={{ top: 24, bottom: BUTTON_RADIUS }}
              onPress={() => (playing ? pause() : playerRef.current?.play())}
              style={styles.main}
            />
          </View>
        ) : null}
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
  status: {
    color: colors.black,
    backgroundColor: colors.yellow,
    fontFamily: fonts.extraBold,
    fontSize: 24,
    padding: 16,
    borderRadius: 22,
    overflow: 'hidden',
  },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 8 },
  count: { color: colors.textMuted, fontFamily: fonts.semiBold, fontSize: 18 },
  name: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 28 },
  text: { color: colors.white, fontFamily: fonts.regular, fontSize: 21 },
  actions: { gap: INSET, marginTop: 'auto' },
  row: { flexDirection: 'row', gap: INSET },
  half: { flex: 1 },
  main: { minHeight: 100 },
});
