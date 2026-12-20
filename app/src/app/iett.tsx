import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { focusFirst, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import type { Arrivals, Durak } from '../lib/api';
import {
  changes,
  iett,
  NO_BUS_MESSAGE,
  NO_STOP_MESSAGE,
  rowLabel,
  rowText,
  stopLabel,
  stopText,
  UNREACHABLE,
} from '../lib/iett';
import { errorMessage } from '../lib/intent';
import { readLocation } from '../lib/location';
import { openSettings } from '../lib/permissions';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET, MIN_TOUCH } from '../theme';

const REFRESH_MS = 30_000;
const SEARCHING = 'Yakındaki duraklar aranıyor…';
const ASKING = 'Otobüsler soruluyor…';
const LOCATION_DENIED = 'Konum izni kapalı. Durakları bulmam için ayarlardan konum iznini aç.';
const NO_LOCATION = "Konumunu alamadım. Tekrar oku'ya dokun.";
// The İBB open data licence asks for the source and no impression of official approval.
const SOURCE = 'Veri kaynağı: İBB Açık Veri, İETT web servisi. Süreler tahminidir, resmî İETT tahmini değildir.';

export default function Iett() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [stops, setStops] = useState<Durak[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [arrivals, setArrivals] = useState<Arrivals | null>(null);
  const [message, setMessage] = useState<string | null>(SEARCHING);
  const [denied, setDenied] = useState(false);

  const againRef = useRef<ViewRef>(null);
  // Bumped on every new request and on leaving; answers to older ones are dropped.
  const runRef = useRef(0);
  const selectedRef = useRef<string | null>(null);
  const deniedRef = useRef(false);
  // The arrivals the user last heard: a refresh only says what differs.
  const heardRef = useRef<Arrivals | null>(null);
  const busyRef = useRef(false);
  const speakingRef = useRef(0);

  const talk = async (text: string) => {
    speakingRef.current++;
    await say(text);
    speakingRef.current--;
  };

  const tell = (text: string) => {
    setMessage(text);
    talk(text);
  };

  /** Arrivals of a stop. `aloud` speaks the whole answer; otherwise only what changed. */
  const load = async (id: number, kod: string, aloud: boolean) => {
    busyRef.current = true;
    try {
      const next = await iett.arrivals(kod);
      if (id !== runRef.current) return;
      if (!next) {
        tell(UNREACHABLE);
        return;
      }
      setArrivals(next);
      setMessage(null);
      // A refresh never cuts off speech: the change is told at the next one.
      if (!aloud && speakingRef.current > 0) return;
      const news = aloud ? next.cumle : changes(heardRef.current, next);
      heardRef.current = next;
      if (news) talk(news);
    } catch (error) {
      if (id !== runRef.current) return;
      if (aloud) tell(errorMessage(error));
      else setMessage(errorMessage(error));
    } finally {
      busyRef.current = false;
    }
  };

  const choose = (kod: string | null) => {
    selectedRef.current = kod;
    setSelected(kod);
    setArrivals(null);
    heardRef.current = null;
  };

  /** Location, the stops around it, then the arrivals of the nearest one. */
  const start = async () => {
    const id = ++runRef.current;
    busyRef.current = true;
    choose(null);
    setStops([]);
    setDenied(false);
    deniedRef.current = false;
    tell(SEARCHING);
    const location = await readLocation({ geocodeMs: 0 });
    if (id !== runRef.current) return;
    if (!location.konum) {
      busyRef.current = false;
      setDenied(location.denied);
      deniedRef.current = location.denied;
      tell(location.denied ? LOCATION_DENIED : NO_LOCATION);
      return;
    }
    const found = iett.nearby(location.konum.lat, location.konum.lng);
    if (!found.length) {
      busyRef.current = false;
      tell(NO_STOP_MESSAGE);
      return;
    }
    setStops(found);
    choose(found[0].kod);
    setMessage(ASKING);
    await load(id, found[0].kod, true);
  };

  const pick = (kod: string) => {
    stopSpeaking();
    const id = ++runRef.current;
    choose(kod);
    setMessage(ASKING);
    load(id, kod, true);
  };

  const again = () => {
    stopSpeaking();
    const kod = selectedRef.current;
    if (kod) load(++runRef.current, kod, true);
    else start();
  };

  const actions = useRef({ start: () => {}, refresh: () => {}, resume: () => {} });
  useEffect(() => {
    actions.current = {
      start: () => void start(),
      refresh: () => {
        const kod = selectedRef.current;
        if (kod && !busyRef.current && AppState.currentState === 'active') load(runRef.current, kod, false);
      },
      // Back from Settings, where the permission may have been granted.
      resume: () => {
        if (deniedRef.current) start();
      },
    };
  });

  // Refreshes and speaks only while this screen is in front.
  useFocusEffect(
    useCallback(() => {
      actions.current.start();
      const timer = setInterval(() => actions.current.refresh(), REFRESH_MS);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') actions.current.resume();
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
        runRef.current++;
        stopSpeaking();
      };
    }, []),
  );

  useEffect(() => focusFirst(againRef), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, INSET) }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title="İETT Canlı" backHint="Keşfet ekranına döner." onBack={goBack} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {message ? (
          <Text maxFontSizeMultiplier={1.8} style={styles.message}>
            {message}
          </Text>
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

        {stops.map((stop) => {
          const active = stop.kod === selected;
          return (
            <Pressable
              key={stop.kod}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={stopLabel(stop)}
              accessibilityHint="Bu durağa gelen otobüsleri okur."
              onPress={() => pick(stop.kod)}
              style={[styles.stop, active && styles.stopActive]}
            >
              <Text maxFontSizeMultiplier={1.8} style={[styles.stopText, active && styles.stopTextActive]}>
                {stopText(stop)}
              </Text>
            </Pressable>
          );
        })}

        {arrivals ? (
          <View style={styles.list}>
            {arrivals.varislar.length ? (
              arrivals.varislar.map((arrival, index) => (
                <Text
                  key={index}
                  accessibilityLabel={rowLabel(arrival)}
                  maxFontSizeMultiplier={1.8}
                  style={[styles.row, index > 0 && styles.rowLine]}
                >
                  {rowText(arrival)}
                </Text>
              ))
            ) : (
              <Text maxFontSizeMultiplier={1.8} style={styles.row}>
                {NO_BUS_MESSAGE}
              </Text>
            )}
          </View>
        ) : null}

        {arrivals?.uyarilar.length ? (
          <View accessible accessibilityRole="alert" style={styles.alert}>
            <Text maxFontSizeMultiplier={1.8} style={styles.alertTitle}>
              Uyarı
            </Text>
            {arrivals.uyarilar.map((warning) => (
              <Text key={warning} maxFontSizeMultiplier={1.8} style={styles.alertText}>
                {warning}
              </Text>
            ))}
          </View>
        ) : null}

        <Text maxFontSizeMultiplier={1.8} style={styles.source}>
          {SOURCE}
        </Text>
      </ScrollView>

      <BigButton
        ref={againRef}
        title="TEKRAR OKU"
        accessibilityLabel="Tekrar oku"
        accessibilityHint="Otobüs sürelerini yeniden okur."
        variant="yellow"
        titleSize={34}
        radii={{ top: 24, bottom: BUTTON_RADIUS }}
        onPress={again}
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
    color: colors.textMuted,
    backgroundColor: colors.surface,
    fontFamily: fonts.semiBold,
    fontSize: 20,
    padding: 16,
    borderRadius: 22,
    overflow: 'hidden',
  },
  stop: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  stopActive: { backgroundColor: colors.yellow },
  stopText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 20 },
  stopTextActive: { color: colors.black, fontFamily: fonts.extraBold },
  list: { backgroundColor: colors.surface, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 4 },
  row: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 26, paddingVertical: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.textMuted },
  alert: {
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  alertTitle: { color: colors.yellow, fontFamily: fonts.extraBold, fontSize: 20 },
  alertText: { color: colors.white, fontFamily: fonts.regular, fontSize: 19 },
  source: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 16, paddingHorizontal: 4 },
  again: { minHeight: 110 },
});
