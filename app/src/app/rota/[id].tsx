import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../../components/BigButton';
import { ScreenHeader } from '../../components/ScreenHeader';
import { focusFirst, say, settleFocus, stopSpeaking, useEscapeBack } from '../../lib/a11y';
import { routes, type Route } from '../../lib/api';
import { errorMessage } from '../../lib/intent';
import { openSettings } from '../../lib/permissions';
import {
  ARRIVE_M,
  routePoints,
  sighting,
  sightingText,
  worthSaying,
  type RoutePoint,
  type Sighting,
} from '../../lib/routes';
import type { ViewRef } from '../../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../../theme';

const TICK_MS = 5000;
const AWAKE_TAG = 'rota';
const LOADING = 'Rota yükleniyor…';
const LOCATING = 'Konumun aranıyor…';
const LOCATION_DENIED = 'Konum izni kapalı. Yürürken yol göstermem için ayarlardan konum iznini aç.';
const NO_LOCATION = 'Konumunu alamıyorum. Açık alanda bekle, yeniden deniyorum.';

type Mode = 'dur' | 'dinle' | 'yuru';

export default function Rota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [route, setRoute] = useState<Route | null>(null);
  const [mode, setMode] = useState<Mode>('dur');
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<string | null>(LOADING);
  const [denied, setDenied] = useState(false);

  const firstRef = useRef<ViewRef>(null);
  // Bumped whenever listening or walking starts, stops or jumps; older loops see it and end.
  const runRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const headingRef = useRef<{ remove: () => void }>(undefined);

  const points = route ? routePoints(route) : [];
  const warning = route?.tur === 'engelsiz' ? route.uyari : null;
  // Historical tour narration is read at 1.0 (G38); directions at the normal chat speed.
  const use = route?.tur === 'gezi' ? 'tur' : 'sohbet';

  const halt = useCallback(() => {
    runRef.current++;
    clearInterval(timerRef.current);
    headingRef.current?.remove();
    headingRef.current = undefined;
    deactivateKeepAwake(AWAKE_TAG).catch(() => {});
    stopSpeaking();
  }, []);

  const stop = () => {
    halt();
    setMode('dur');
    setStatus(null);
  };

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

  useFocusEffect(
    useCallback(
      () => () => {
        halt();
        setMode('dur');
      },
      [halt],
    ),
  );

  const loaded = route !== null;
  useEffect(() => (loaded ? focusFirst(firstRef) : undefined), [loaded]);

  /** Reads every stop from `from` to the end. */
  const listen = async (from: number, withWarning: boolean) => {
    // From a standstill the pressed button is replaced by DURDUR.
    const swapped = mode === 'dur';
    halt();
    const run = runRef.current;
    setMode('dinle');
    setStatus(null);
    if (swapped) {
      await settleFocus();
      if (run !== runRef.current) return;
    }
    if (withWarning && warning) {
      await say(warning, { use });
      if (run !== runRef.current) return;
    }
    for (let i = from; i < points.length; i++) {
      setIndex(i);
      await say(`${points[i].ad}. ${points[i].metin}`, { use });
      if (run !== runRef.current) return;
    }
    setMode('dur');
  };

  /** Guides to the points from `from` on: direction every 5 s, the text of a stop once on arrival. */
  const walk = async (from: number, withWarning: boolean) => {
    const swapped = mode === 'dur';
    halt();
    const run = runRef.current;
    const stale = () => run !== runRef.current;
    let target = from;
    let heading: number | null = null;
    let last: (Sighting & { at: number }) | null = null;
    let locating = false;
    let speaking = 0;
    let lost = false;

    const talk = async (text: string, options?: { systemVoice?: boolean }) => {
      speaking++;
      await say(text, { use, ...options });
      speaking--;
    };

    const head = async (point: RoutePoint, before: string[]) => {
      const text = [...before, point.yolda].filter(Boolean).join(' ');
      if (text) await talk(text);
    };

    const tick = async () => {
      // A new direction never cuts off a text that is being read.
      if (locating || speaking > 0) return;
      locating = true;
      try {
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (stale() || speaking > 0) return;
        lost = false;
        const here = { lat: position.coords.latitude, lng: position.coords.longitude };
        const point = points[target];
        const next = sighting(here, point, heading);
        if (next.metres <= ARRIVE_M) {
          setStatus(`${point.ad}: vardın.`);
          await talk(point.varinca);
          if (stale()) return;
          last = null;
          if (++target >= points.length) {
            halt();
            setMode('dur');
            return;
          }
          setIndex(target);
          await head(points[target], []);
          return;
        }
        const text = sightingText(point.ad, next);
        setStatus(text);
        if (worthSaying(last, next, Date.now())) {
          last = { ...next, at: Date.now() };
          // The iOS voice: quick, and a new sentence every few seconds costs no voice credit.
          talk(text, { systemVoice: true });
        }
      } catch {
        if (stale()) return;
        setStatus(NO_LOCATION);
        if (!lost) talk(NO_LOCATION);
        lost = true;
      } finally {
        locating = false;
      }
    };

    setMode('yuru');
    setIndex(from);
    setDenied(false);
    setStatus(LOCATING);
    const permission = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (stale()) return;
    if (!permission?.granted) {
      setMode('dur');
      setDenied(true);
      setStatus(LOCATION_DENIED);
      say(LOCATION_DENIED);
      return;
    }
    activateKeepAwakeAsync(AWAKE_TAG).catch(() => {});
    try {
      const subscription = await Location.watchHeadingAsync(({ trueHeading, magHeading }) => {
        heading = trueHeading >= 0 ? trueHeading : magHeading;
      });
      if (stale()) return subscription.remove();
      headingRef.current = subscription;
    } catch {
      // No compass: distance only.
    }
    if (swapped) {
      await settleFocus();
      if (stale()) return;
    }
    await head(points[from], withWarning && warning ? [warning] : []);
    if (stale()) return;
    timerRef.current = setInterval(tick, TICK_MS);
    tick();
  };

  const jump = (to: number) => {
    if (mode === 'dinle') listen(to, false);
    else if (mode === 'yuru') walk(to, false);
    else {
      stopSpeaking();
      setIndex(to);
      say(`${points[to].ad}. ${points[to].metin}`, { use });
    }
  };

  const point = points[index];
  const noun = route?.tur === 'engelsiz' ? 'adım' : 'durak';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title={route?.ad ?? 'Rota'} backHint="Rota listesine döner." onBack={goBack} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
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

        {point ? (
          <View accessible style={styles.card}>
            <Text maxFontSizeMultiplier={1.8} style={styles.count}>
              {index + 1} / {points.length} {noun}
            </Text>
            <Text maxFontSizeMultiplier={1.6} style={styles.name}>
              {point.ad}
            </Text>
            <Text maxFontSizeMultiplier={1.8} style={styles.text}>
              {point.metin}
            </Text>
          </View>
        ) : null}

        {warning ? (
          <Text maxFontSizeMultiplier={1.8} style={styles.warning}>
            {warning}
          </Text>
        ) : null}
      </ScrollView>

      {point ? (
        <View style={styles.actions}>
          <View style={styles.row}>
            <BigButton
              title="ÖNCEKİ"
              accessibilityLabel={`Önceki ${noun}`}
              accessibilityHint={index > 0 ? `${points[index - 1].ad} okunur.` : `İlk ${noun}tasın.`}
              variant="dark"
              titleSize={22}
              radii={{ top: 24, bottom: 24 }}
              onPress={() => jump(Math.max(0, index - 1))}
              style={styles.half}
            />
            <BigButton
              title="SONRAKİ"
              accessibilityLabel={`Sonraki ${noun}`}
              accessibilityHint={index < points.length - 1 ? `${points[index + 1].ad} okunur.` : `Son ${noun}tasın.`}
              variant="dark"
              titleSize={22}
              radii={{ top: 24, bottom: 24 }}
              onPress={() => jump(Math.min(points.length - 1, index + 1))}
              style={styles.half}
            />
          </View>
          {mode === 'dur' ? (
            <>
              <BigButton
                ref={firstRef}
                title="ROTAYI DİNLE"
                accessibilityLabel="Rotayı dinle"
                accessibilityHint={`Bu ${noun}tan sona kadar sırayla okur.`}
                variant="white"
                titleSize={28}
                radii={{ top: 24, bottom: 24 }}
                onPress={() => listen(index, index === 0)}
              />
              <BigButton
                title="YÜRÜYEREK"
                accessibilityLabel="Yürüyerek"
                accessibilityHint="Konumuna göre mesafeyi ve saat yönünü söyler."
                variant="yellow"
                titleSize={34}
                radii={{ top: 24, bottom: BUTTON_RADIUS }}
                onPress={() => walk(index, index === 0)}
                style={styles.main}
              />
            </>
          ) : (
            <BigButton
              ref={firstRef}
              title="DURDUR"
              accessibilityLabel="Durdur"
              accessibilityHint={mode === 'yuru' ? 'Yol tarifini durdurur.' : 'Okumayı durdurur.'}
              variant="yellow"
              titleSize={34}
              radii={{ top: 24, bottom: BUTTON_RADIUS }}
              onPress={stop}
              style={styles.main}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: INSET,
    paddingBottom: INSET,
    gap: INSET,
  },
  scroll: { flex: 1 },
  content: { gap: INSET },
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
  warning: {
    color: colors.white,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 20,
    padding: 14,
    fontFamily: fonts.regular,
    fontSize: 18,
  },
  actions: { gap: INSET },
  row: { flexDirection: 'row', gap: INSET },
  half: { flex: 1 },
  main: { minHeight: 100 },
});
