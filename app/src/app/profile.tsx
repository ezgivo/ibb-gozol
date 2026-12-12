import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { focusFirst, useEscapeBack } from '../lib/a11y';
import { PROFILE_OPTIONS, toggleProfile, type ProfileId } from '../lib/profile';
import { getProfile, setOnboarded, setProfile } from '../lib/storage';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET, MIN_TOUCH } from '../theme';

/** Vision profile: the second onboarding page (`from=onboarding`), and editable later from /assist. */
export default function Profile() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const onboarding = useLocalSearchParams<{ from?: string }>().from === 'onboarding';
  const [selected, setSelected] = useState<ProfileId[] | null>(null);
  const firstRef = useRef<ViewRef>(null);
  const loaded = selected !== null;

  useEffect(() => {
    getProfile().then(setSelected);
  }, []);

  useEffect(() => {
    if (loaded) return focusFirst(firstRef);
  }, [loaded]);

  // Every change is saved at once, so leaving with any gesture keeps it.
  const toggle = (id: ProfileId) => {
    const next = toggleProfile(selected ?? [], id);
    setSelected(next);
    setProfile(next);
  };

  const done = async () => {
    if (!onboarding) return goBack();
    await setOnboarded();
    router.replace('/');
  };

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, INSET) }]}
      onAccessibilityEscape={onboarding ? () => router.replace('/onboarding') : goBack}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Görme durumun
        </Text>
        <Text style={styles.intro}>
          Sana daha iyi yardım edebilmem için. Birden çok seçebilirsin, sonra değiştirebilirsin.
        </Text>
        {selected
          ? PROFILE_OPTIONS.map(({ id, label }, index) => {
              const checked = selected.includes(id);
              const color = checked ? colors.black : colors.white;
              return (
                <Pressable
                  key={id}
                  ref={index === 0 ? firstRef : undefined}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  accessibilityLabel={label}
                  accessibilityHint={checked ? 'Seçimi kaldırır.' : 'Seçer.'}
                  onPress={() => toggle(id)}
                  style={[styles.row, checked && styles.rowChecked]}
                >
                  <View style={[styles.box, { borderColor: color }]}>
                    <Text allowFontScaling={false} style={[styles.mark, { color }]}>
                      {checked ? '✓' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.label, { color }]}>{label}</Text>
                </Pressable>
              );
            })
          : null}
      </ScrollView>

      <BigButton
        title="DEVAM"
        accessibilityLabel="Devam"
        accessibilityHint={onboarding ? 'Seçimleri kaydeder ve ana ekrana geçer.' : 'Seçimleri kaydeder ve geri döner.'}
        variant="yellow"
        radii={{ top: 24, bottom: BUTTON_RADIUS }}
        onPress={done}
        style={styles.done}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: INSET, gap: INSET },
  scroll: { flex: 1 },
  content: { gap: 8, paddingHorizontal: 8, paddingBottom: 8 },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 32 },
  intro: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 19, marginBottom: 4 },
  row: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.textMuted,
    backgroundColor: colors.surface,
  },
  rowChecked: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  box: { width: 28, height: 28, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: fonts.extraBold, fontSize: 18 },
  label: { flex: 1, fontFamily: fonts.semiBold, fontSize: 19 },
  done: { minHeight: 100 },
});
