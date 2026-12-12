import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { focusFirst, useEscapeBack } from '../lib/a11y';
import type { ViewRef } from '../lib/view-ref';
import { colors, fonts, INSET } from '../theme';
import { BigButton } from './BigButton';

/** Placeholder for screens built in later steps. */
export function StubScreen({ title }: { title: string }) {
  const goBack = useEscapeBack();
  const insets = useSafeAreaInsets();
  const backRef = useRef<ViewRef>(null);

  useEffect(() => focusFirst(backRef), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24 }]} onAccessibilityEscape={goBack}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.body}>Bu ekran hazırlanıyor.</Text>
      </View>
      <BigButton
        ref={backRef}
        title="GERİ"
        accessibilityLabel="Geri"
        accessibilityHint="Önceki ekrana döner."
        variant="white"
        onPress={goBack}
        style={styles.back}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: INSET },
  content: { flex: 1, gap: 16, paddingHorizontal: 12 },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 34 },
  body: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 21 },
  back: { minHeight: 120 },
});
