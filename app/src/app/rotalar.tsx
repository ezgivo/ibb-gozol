import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { announce, focusFirst, useEscapeBack } from '../lib/a11y';
import { routes, type TourRoute } from '../lib/api';
import { errorMessage } from '../lib/intent';
import { readPosition } from '../lib/location';
import { distanceText, sortByDistance } from '../lib/routes';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const LOADING = 'Rotalar yükleniyor…';
const EMPTY = 'Şu an rota bulunamadı.';

type Row = { id: string; ad: string; ozet: string };

export default function Rotalar() {
  const { tur } = useLocalSearchParams<{ tur?: string }>();
  const accessible = tur === 'engelsiz';
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [list, setList] = useState<Row[]>([]);
  const [message, setMessage] = useState<string | null>(LOADING);
  const firstRef = useRef<ViewRef>(null);

  const load = useCallback(async () => {
    setMessage(LOADING);
    try {
      // The position is read alongside, so the order does not change under VoiceOver's focus.
      const [all, here] = await Promise.all([routes(), accessible ? readPosition() : null]);
      const rows: Row[] =
        accessible
          ? sortByDistance(all, here).map(({ route, metres }) => ({
              id: route.id,
              ad: route.ad,
              ozet: metres === null ? route.ozet : `${route.ozet}. Başlangıca ${distanceText(metres)}`,
            }))
          : // An older server sends tours without a meeting point: they cannot be opened.
            all.filter((route): route is TourRoute => route.tur === 'gezi' && !!route.bulusma);
      setList(rows);
      setMessage(rows.length ? null : EMPTY);
      if (!rows.length) announce(EMPTY);
    } catch (error) {
      const text = errorMessage(error);
      setMessage(text);
      announce(text);
    }
  }, [accessible]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => focusFirst(firstRef), [list]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={goBack}>
      <ScreenHeader
        title={accessible ? 'Engelsiz rotalar' : 'Betimlemeli Şehir Turları'}
        backHint="Keşfet ekranına döner."
        onBack={goBack}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, INSET) }]}>
        {message ? (
          <Text maxFontSizeMultiplier={1.8} style={styles.message}>
            {message}
          </Text>
        ) : null}
        {message && message !== LOADING ? (
          <BigButton
            title="TEKRAR DENE"
            accessibilityLabel="Tekrar dene"
            accessibilityHint="Rotaları yeniden yükler."
            variant="white"
            titleSize={24}
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={load}
          />
        ) : null}
        {list.map((route, index) => (
          <BigButton
            key={route.id}
            ref={index === 0 ? firstRef : undefined}
            title={route.ad}
            subtitle={route.ozet}
            accessibilityLabel={route.ad}
            accessibilityHint={`${route.ozet}. ${accessible ? 'Rotayı' : 'Turu'} açar.`}
            variant="blue"
            titleSize={28}
            radii={{ top: 28, bottom: index === list.length - 1 ? BUTTON_RADIUS : 28 }}
            onPress={() => router.push({ pathname: '/rota/[id]', params: { id: route.id } })}
            style={styles.entry}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: INSET, gap: INSET },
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
  entry: { minHeight: 150 },
});
