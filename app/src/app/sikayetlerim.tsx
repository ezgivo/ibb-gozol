import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { myComplaints } from '../lib/answers';
import { focusFirst, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import type { MyComplaint } from '../lib/api';
import { NO_COMPLAINTS, statusSentence, statusSummary } from '../lib/complaint-status';
import { errorMessage } from '../lib/intent';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const LOADING = 'Şikayetlerine bakılıyor…';

export default function Sikayetlerim() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [complaints, setComplaints] = useState<MyComplaint[]>([]);
  const [message, setMessage] = useState<string | null>(LOADING);

  const againRef = useRef<ViewRef>(null);
  // Bumped on every new request and on leaving; answers to older ones are dropped.
  const runRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++runRef.current;
    stopSpeaking();
    setMessage(LOADING);
    try {
      const found = await myComplaints();
      if (id !== runRef.current) return;
      setComplaints(found);
      setMessage(found.length ? null : NO_COMPLAINTS);
      say(statusSummary(found));
    } catch (error) {
      if (id !== runRef.current) return;
      setMessage(errorMessage(error));
      say(errorMessage(error));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        runRef.current++;
        stopSpeaking();
      };
    }, [load]),
  );

  useEffect(() => focusFirst(againRef), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, INSET) }]} onAccessibilityEscape={goBack}>
      <ScreenHeader title="Şikayetlerim" backHint="Keşfet ekranına döner." onBack={goBack} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {message ? (
          <Text maxFontSizeMultiplier={1.8} style={styles.message}>
            {message}
          </Text>
        ) : null}

        {complaints.map((complaint) => (
          <View
            key={complaint.id}
            accessible
            accessibilityLabel={`${statusSentence(complaint)} Konu: ${complaint.baslik}`}
            style={styles.card}
          >
            <Text maxFontSizeMultiplier={1.8} style={styles.status}>
              {statusSentence(complaint)}
            </Text>
            <Text maxFontSizeMultiplier={1.8} style={styles.subject}>
              {complaint.baslik}
            </Text>
          </View>
        ))}
      </ScrollView>

      <BigButton
        ref={againRef}
        title="TEKRAR OKU"
        accessibilityLabel="Tekrar oku"
        accessibilityHint="Şikayetlerinin durumunu yeniden okur."
        variant="yellow"
        titleSize={34}
        radii={{ top: 24, bottom: BUTTON_RADIUS }}
        onPress={load}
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
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 8 },
  status: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 22 },
  subject: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 19 },
  again: { minHeight: 110 },
});
