import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { focusFirst, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import {
  deniedMessage,
  getStatuses,
  openSettings,
  PERMISSIONS,
  requestAll,
  type PermissionStatus,
  type Statuses,
} from '../lib/permissions';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const STATUS_TEXT: Record<PermissionStatus, string> = {
  granted: 'İzin verildi',
  denied: 'İzin verilmedi',
  undetermined: '',
};

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [statuses, setStatuses] = useState<Statuses | null>(null);
  const [asked, setAsked] = useState(false);
  const busy = useRef(false);
  const continueRef = useRef<ViewRef>(null);

  useEffect(() => focusFirst(continueRef), []);

  const message = statuses ? deniedMessage(statuses) : null;

  useEffect(() => {
    getStatuses().then(setStatuses);
    // Statuses can change while the user is in Settings.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !busy.current) getStatuses().then(setStatuses);
    });
    return () => subscription.remove();
  }, []);

  // The vision profile page comes next; it marks onboarding as done.
  const goNext = () => {
    stopSpeaking();
    router.replace({ pathname: '/profile', params: { from: 'onboarding' } });
  };

  const onContinue = async () => {
    if (asked) return goNext();
    if (busy.current) return;
    busy.current = true;
    const result = await requestAll();
    busy.current = false;
    setStatuses(result);
    setAsked(true);
    const explanation = deniedMessage(result);
    if (explanation) say(explanation);
    else goNext();
  };

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, INSET) }]}
      onAccessibilityEscape={goBack}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          GözOl&apos;a hoş geldin
        </Text>
        <Text style={styles.intro}>
          Çalışabilmem için dört izne ihtiyacım var. Her birini iPhone ayrıca soracak.
        </Text>
        {PERMISSIONS.map(({ key, title, reason }) => {
          const status = statuses ? STATUS_TEXT[statuses[key]] : '';
          return (
            <View
              key={key}
              accessible
              accessibilityRole="text"
              accessibilityLabel={`${title}, ${reason}. ${status}`}
              style={styles.row}
            >
              <Text style={styles.rowText}>
                <Text style={styles.rowTitle}>{title}</Text> · {reason}
              </Text>
              {status ? <Text style={styles.rowStatus}>{status}</Text> : null}
            </View>
          );
        })}
        {message ? <Text style={styles.warning}>{message}</Text> : null}
      </ScrollView>

      {message ? (
        <BigButton
          title="AYARLARI AÇ"
          accessibilityLabel="Ayarları aç"
          accessibilityHint="iPhone ayarlarında GözOl izinlerini açar."
          variant="white"
          titleSize={30}
          radii={{ top: 24, bottom: 24 }}
          onPress={openSettings}
          style={styles.settings}
        />
      ) : null}
      <BigButton
        ref={continueRef}
        title="DEVAM"
        accessibilityLabel="Devam"
        accessibilityHint={asked ? 'Sonraki adıma geçer.' : 'İzinleri sırayla sorar.'}
        variant="yellow"
        radii={{ top: 24, bottom: BUTTON_RADIUS }}
        onPress={onContinue}
        style={message ? styles.continueSmall : styles.continue}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: INSET, gap: INSET },
  scroll: { flex: 1 },
  content: { gap: 16, paddingHorizontal: 12, paddingBottom: 8 },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 38 },
  intro: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 21 },
  row: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 6 },
  rowText: { color: colors.white, fontFamily: fonts.regular, fontSize: 21 },
  rowTitle: { fontFamily: fonts.extraBold },
  rowStatus: { color: colors.textMuted, fontFamily: fonts.semiBold, fontSize: 18 },
  warning: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 21 },
  settings: { minHeight: 80 },
  continue: { minHeight: 150 },
  continueSmall: { minHeight: 100 },
});
