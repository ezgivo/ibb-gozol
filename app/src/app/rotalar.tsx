import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { announce, focusFirst, useEscapeBack } from '../lib/a11y';
import { routes, type Route } from '../lib/api';
import { errorMessage } from '../lib/intent';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const LOADING = 'Rotalar yükleniyor…';

export default function Rotalar() {
  const { tur } = useLocalSearchParams<{ tur?: string }>();
  const accessible = tur === 'engelsiz';
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [list, setList] = useState<Route[]>([]);
  const [message, setMessage] = useState<string | null>(LOADING);
  const firstRef = useRef<ViewRef>(null);

  const load = useCallback(async () => {
    setMessage(LOADING);
    try {
      const all = await routes();
      setList(all.filter((route) => route.tur === (accessible ? 'engelsiz' : 'gezi')));
      setMessage(null);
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
        title={accessible ? 'Engelsiz rotalar' : 'Gezi rotaları'}
        backHint="Keşfet ekranına döner."
        onBack={goBack}
      />
      <ScrollView contentContainerStyle={styles.content}>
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
            accessibilityHint={`${route.ozet}. Rotayı açar.`}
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
  content: { gap: INSET, paddingBottom: INSET },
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
