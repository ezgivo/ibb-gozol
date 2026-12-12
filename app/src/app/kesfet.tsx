import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { focusFirst, useEscapeBack } from '../lib/a11y';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, INSET, type ButtonVariant } from '../theme';

type Entry = {
  title: string;
  /** Visible under the title and read as the hint. */
  subtitle: string;
  variant: ButtonVariant;
  /** Set when the feature works; an entry without it is hidden. */
  href?: Href;
};

const ENTRIES: Entry[] = [
  { title: 'İETT Canlı', subtitle: 'Yakındaki durağa kaç dakikada otobüs gelir', variant: 'yellow', href: '/iett' },
  { title: 'Neredeyim?', subtitle: 'Sokak, mahalle, en yakın durak', variant: 'white', href: '/nerede' },
  { title: 'Şikayetlerim', subtitle: 'Gönderdiğin şikayetlerin durumu', variant: 'white', href: '/sikayetlerim' },
  { title: 'Engelsiz rotalar', subtitle: 'Yakındaki örnek rotalar, Google Maps ile', variant: 'blue', href: '/rotalar?tur=engelsiz' },
  { title: 'Betimlemeli Şehir Turları', subtitle: 'Beyazıt, Sultanahmet, Galata, Üsküdar, Kadıköy', variant: 'blue', href: '/rotalar?tur=gezi' },
];

export default function Kesfet() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const firstRef = useRef<ViewRef>(null);
  const entries = ENTRIES.filter((entry) => entry.href);

  useEffect(() => focusFirst(firstRef), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title="Keşfet" backHint="Ana ekrana döner." onBack={goBack} />
      <ScrollView contentContainerStyle={styles.entries}>
        {entries.map(({ title, subtitle, variant, href }, index) => (
          <BigButton
            key={title}
            ref={index === 0 ? firstRef : undefined}
            title={title}
            subtitle={subtitle}
            accessibilityLabel={title}
            accessibilityHint={subtitle}
            variant={variant}
            titleSize={index === 0 ? 34 : 28}
            radii={{ top: 28, bottom: index === entries.length - 1 ? BUTTON_RADIUS : 28 }}
            onPress={() => router.push(href!)}
            style={index === 0 ? styles.first : styles.entry}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: INSET, gap: INSET },
  entries: { gap: INSET, paddingBottom: INSET },
  first: { minHeight: 170 },
  entry: { minHeight: 120 },
});
