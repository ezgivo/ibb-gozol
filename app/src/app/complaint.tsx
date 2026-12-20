import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { announce, focusFirst, isScreenReaderOn, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import { ApiError, complaintCreate, complaintDraft, type ComplaintDraft } from '../lib/api';
import { confirmSentence, NO_LOCATION_MESSAGE } from '../lib/complaint-text';
import { errorMessage, yesNo } from '../lib/intent';
import { useListen } from '../lib/listen';
import { readLocation, type LocationResult } from '../lib/location';
import { canListen, getStatuses, openSettings } from '../lib/permissions';
import { getDeviceId } from '../lib/storage';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET, MIN_TOUCH } from '../theme';

type Phase = 'loading' | 'ready' | 'sending' | 'sent' | 'error';

const PREPARING = 'Şikayet özeti hazırlanıyor.';
const SENDING = 'Gönderiliyor…';
const NO_SESSION = 'Şikayet için önce Yardım iste ekranında gördüğümü anlatmam gerekiyor.';

const goHome = () => router.dismissTo('/');

export default function Complaint() {
  const { session_id } = useLocalSearchParams<{ session_id?: string }>();
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [phase, setPhase] = useState<Phase>('loading');
  const [draft, setDraft] = useState<ComplaintDraft | null>(null);
  const [location, setLocation] = useState<LocationResult>({ konum: null, denied: false });
  const [message, setMessage] = useState('');
  const [retryable, setRetryable] = useState(true);
  const [listening, setListening] = useState(false);

  const backRef = useRef<ViewRef>(null);
  const phaseRef = useRef<Phase>('loading');
  const locationRef = useRef(location);
  const alive = useRef(true);
  // Bumped on every interruption; older speech and listening stop there.
  const speech = useRef(0);
  // Set when leaving with a last sentence that must still be heard.
  const keepSpeaking = useRef(false);

  const go = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const updateLocation = (next: LocationResult) => {
    locationRef.current = next;
    setLocation(next);
  };

  const listener = useListen({
    onText: (text) => {
      setListening(false);
      const answer = yesNo(text);
      if (answer === 'yes') send();
      else if (answer === 'no') cancel();
      else ask(['Anlayamadım. Göndermek için evet, vazgeçmek için hayır de.']);
    },
    onSilence: () => {
      setListening(false);
      announce("Dinlemeyi bıraktım. Göndermek için Gönder'e dokun.");
    },
    onError: () => {
      setListening(false);
      say("Seni duyamadım. Göndermek için Gönder'e dokun.");
    },
  });

  const interrupt = () => {
    speech.current++;
    listener.cancel();
    setListening(false);
    stopSpeaking();
  };

  /** Speaks the lines; false when something interrupted them. */
  const speak = async (lines: string[]): Promise<boolean> => {
    const id = ++speech.current;
    for (const line of lines) {
      if (id !== speech.current) return false;
      await say(line, { use: 'sikayet' });
    }
    return id === speech.current;
  };

  /** Speaks, then waits for yes or no. */
  const ask = async (lines: string[]) => {
    if (!(await speak(lines))) return;
    const id = speech.current;
    const statuses = await getStatuses();
    if (id !== speech.current) return;
    if (!canListen(statuses)) {
      await say("Sesle yanıt kapalı. Göndermek için Gönder'e dokun.");
      return;
    }
    // The announcement must end first, or the microphone would hear it.
    if (await isScreenReaderOn()) await say('Dinliyorum…');
    if (id !== speech.current || AppState.currentState !== 'active') return;
    // Before the recording starts: iOS mutes haptics while the microphone is on.
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setListening(true);
    listener.start();
  };

  const fail = (error: unknown) => {
    const text = errorMessage(error);
    // A forgotten session cannot be retried.
    setRetryable(!(error instanceof ApiError && error.status === 404));
    setMessage(text);
    go('error');
    speak([text]);
  };

  const prepare = async () => {
    if (!session_id) {
      setRetryable(false);
      setMessage(NO_SESSION);
      go('error');
      speak([NO_SESSION]);
      return;
    }
    go('loading');
    speak([PREPARING]);
    try {
      const [next, found] = await Promise.all([complaintDraft(session_id), readLocation()]);
      if (!alive.current) return;
      setDraft(next);
      updateLocation(found);
      go('ready');
      const sentence = confirmSentence(next.ozet, found.konum !== null);
      ask(found.denied ? [NO_LOCATION_MESSAGE, sentence] : [sentence]);
    } catch (error) {
      if (alive.current) fail(error);
    }
  };

  const send = async () => {
    // Voice and button can both answer: only the first one counts.
    if (!session_id || !draft || phaseRef.current === 'sending' || phaseRef.current === 'sent') return;
    interrupt();
    go('sending');
    announce(SENDING);
    try {
      const cihazId = await getDeviceId();
      const created = await complaintCreate(session_id, draft, locationRef.current.konum, cihazId);
      if (!alive.current) return;
      setMessage(created.mesaj);
      go('sent');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (await speak([created.mesaj])) goHome();
    } catch (error) {
      if (alive.current) fail(error);
    }
  };

  const cancel = () => {
    if (phaseRef.current === 'sending') return;
    interrupt();
    if (phaseRef.current === 'sent') {
      goHome();
      return;
    }
    keepSpeaking.current = true;
    goBack();
    say('Şikayet gönderilmedi.');
  };

  const settings = () => {
    interrupt();
    openSettings();
  };

  // Coming back from Settings, the location may be allowed now.
  const onState = useRef((_state: string) => {});
  useEffect(() => {
    onState.current = async (state) => {
      if (state === 'background') interrupt();
      if (state !== 'active' || !locationRef.current.denied) return;
      if ((await getStatuses()).location !== 'granted') return;
      const found = await readLocation();
      if (!alive.current || phaseRef.current === 'sent') return;
      updateLocation(found);
      if (found.konum) announce('Konum eklendi.');
    };
  });

  useEffect(() => {
    alive.current = true;
    const unfocus = focusFirst(backRef);
    const subscription = AppState.addEventListener('change', (state) => onState.current(state));
    prepare();
    return () => {
      alive.current = false;
      speech.current++;
      subscription.remove();
      unfocus();
      if (!keepSpeaking.current) stopSpeaking();
    };
    // Once per visit.
  }, []);

  const photos = draft?.kare_idleri.length ?? 0;
  const place = location.konum
    ? ['Konum eklendi', location.konum.adres].filter(Boolean).join(' · ')
    : location.denied
      ? 'Konum izni kapalı'
      : 'Konum alınamadı';
  const locked = phase === 'sending' || phase === 'sent';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]} onAccessibilityEscape={cancel}>
      {/* A swipe back would leave while the request is on its way, or allow sending twice. */}
      <Stack.Screen options={{ gestureEnabled: !locked }} />
      <View style={styles.header}>
        <Pressable
          ref={backRef}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          accessibilityHint={phase === 'sent' ? 'Ana ekrana döner.' : 'Şikayeti göndermeden yardım ekranına döner.'}
          accessibilityState={{ disabled: phase === 'sending' }}
          onPress={cancel}
          style={styles.back}
        >
          <Text allowFontScaling={false} style={styles.backIcon}>
            ‹
          </Text>
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={styles.title}>
          Şikayet özeti
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {phase === 'loading' ? <Text style={styles.lead}>{PREPARING}</Text> : null}
        {phase === 'ready' ? (
          <Text style={styles.lead}>{listening ? 'Dinliyorum: evet ya da hayır de.' : 'Doğruysa gönder.'}</Text>
        ) : null}
        {phase === 'sending' ? <Text style={styles.lead}>{SENDING}</Text> : null}
        {phase === 'sent' || phase === 'error' ? <Text style={styles.message}>{message}</Text> : null}

        {draft && phase !== 'sent' ? (
          <View style={styles.card}>
            <Text style={styles.chip}>{draft.kategori}</Text>
            <Text style={styles.summary}>{draft.ozet}</Text>
            <Text style={styles.detail}>{photos} fotoğraf eklenecek</Text>
            <Text style={styles.detail}>{place}</Text>
          </View>
        ) : null}

        {location.denied && phase !== 'sent' ? (
          <>
            <Text style={styles.lead}>{NO_LOCATION_MESSAGE}</Text>
            <BigButton
              title="Ayarları aç"
              accessibilityLabel="Ayarları aç"
              accessibilityHint="Konum izni vermek için telefon ayarlarını açar."
              variant="dark"
              titleSize={22}
              onPress={settings}
              style={styles.secondary}
            />
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.buttons, { paddingBottom: Math.max(insets.bottom, INSET) }]}>
        {phase === 'ready' ? (
          <BigButton
            title="GÖNDER"
            accessibilityLabel="Gönder"
            accessibilityHint="Şikayeti İBB destek masasına iletir."
            variant="yellow"
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={send}
            style={styles.primary}
          />
        ) : null}
        {phase === 'error' && retryable ? (
          <BigButton
            title="TEKRAR DENE"
            accessibilityLabel="Tekrar dene"
            accessibilityHint={draft ? 'Şikayeti yeniden gönderir.' : 'Özeti yeniden hazırlar.'}
            variant="yellow"
            titleSize={32}
            onPress={draft ? send : prepare}
            style={styles.primary}
          />
        ) : null}
        {phase === 'sent' ? (
          <BigButton
            title="Ana ekrana dön"
            accessibilityLabel="Ana ekrana dön"
            accessibilityHint="Şikayet ekranını kapatır."
            variant="white"
            titleSize={32}
            onPress={cancel}
            style={styles.primary}
          />
        ) : null}
        {!locked ? (
          <BigButton
            title="Vazgeç"
            accessibilityLabel="Vazgeç"
            accessibilityHint="Şikayeti göndermez."
            variant="dark"
            titleSize={22}
            onPress={cancel}
            style={styles.secondary}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 46 },
  title: { flex: 1, color: colors.white, fontFamily: fonts.extraBold, fontSize: 32 },
  content: { padding: 20, gap: 14 },
  lead: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 20 },
  message: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 26 },
  card: { backgroundColor: colors.surface, borderRadius: 28, padding: 18, gap: 12 },
  chip: {
    alignSelf: 'flex-start',
    color: colors.black,
    backgroundColor: colors.yellow,
    fontFamily: fonts.extraBold,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  summary: { color: colors.white, fontFamily: fonts.regular, fontSize: 22 },
  detail: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 18 },
  buttons: { padding: INSET, gap: INSET },
  primary: { minHeight: 150 },
  secondary: { minHeight: 72 },
});
