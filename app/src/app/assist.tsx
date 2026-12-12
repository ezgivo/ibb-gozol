import { CameraView } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { complaintsAnswer, whereAnswer } from '../lib/answers';
import { announce, focusFirst, isScreenReaderOn, say, stopSpeaking, useEscapeBack } from '../lib/a11y';
import { ApiError, assistAsk, assistStart, type AssistResponse, type Konum, type Oneri } from '../lib/api';
import { discard, takePicture, toUpload } from '../lib/camera';
import { busData, busSentence, iett, lineCode, pickDirection, signStop, type ChatStop, type IettData } from '../lib/iett';
import { busQuestion, errorMessage, localIntent, yesNo, type Intent } from '../lib/intent';
import { useListen } from '../lib/listen';
import { fullPlaceLabel } from '../lib/complaint-text';
import { readLocation } from '../lib/location';
import {
  CAMERA_DENIED_MESSAGE,
  canDescribe,
  canListen,
  deniedMessage,
  getStatuses,
  listenDenied,
  openSettings,
} from '../lib/permissions';
import { nextPhase, type Phase, type PhaseEvent } from '../lib/phase';
import { getProfile } from '../lib/storage';
import { TimeoutError, withTimeout } from '../lib/timeout';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET, MIN_TOUCH } from '../theme';

const STATUS: Record<Phase, string> = {
  idle: '',
  thinking: 'Düşünüyorum…',
  speaking: 'Konuşuyorum…',
  listening: 'Dinliyorum…',
};
const MOCK_MESSAGE = 'Deneme modu açık: yanıtlar örnektir, gerçek görüntüye bakılmıyor.';

// The camera can hang without an error; without a limit the screen would stay in "thinking".
const PHOTO_MS = 8000;
const PHOTO_MESSAGE = "Fotoğraf çekemedim. Konuş'a dokunup tekrar dene.";

const NO_LISTEN_MESSAGE = 'Sesli dinleme kapalı: mikrofon ve konuşma tanıma iznini ayarlardan aç.';

// A location reading is reused for this long, so each question does not wait for GPS.
const LOCATION_MAX_AGE_MS = 30_000;
// When a new reading fails, an older one is still sent up to this age; after that: no location.
const LOCATION_STALE_MS = 120_000;

// A stop code read from a sign is used while the user is likely still at that stop.
const SIGN_STOP_MS = 120_000;

// Mock mode is announced once per app run.
let mockAnnounced = false;

type Entry = { from: 'ai' | 'question' | 'user'; text: string };
type Bus = { hat: string | null; durak?: ChatStop };

export default function Assist() {
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [mock, setMock] = useState(false);
  const [focused, setFocused] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  // A new key remounts a camera that stopped answering.
  const [cameraKey, setCameraKey] = useState(0);
  const [voiceDenied, setVoiceDenied] = useState(false);

  const camera = useRef<CameraView>(null);
  const talkRef = useRef<ViewRef>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const phaseRef = useRef<Phase>('idle');
  // Bumped on every interruption; async work from an older run stops.
  const runRef = useRef(0);
  const sessionRef = useRef<string | null>(null);
  const oneriRef = useRef<Oneri | null>(null);
  const opened = useRef(false);
  const micTold = useRef(false);
  const locationRef = useRef<{ konum: Konum | null; at: number }>({ konum: null, at: 0 });
  const signRef = useRef<{ durak: ChatStop; at: number } | null>(null);
  // "Hangi yön?" waiting for its answer.
  const directionRef = useRef<{ soru: string; hat: string | null; options: ChatStop[] } | null>(null);
  // The assistant's last question: "evet" may accept its bus offer.
  const questionRef = useRef('');

  /** The latest location, read again when old. Never throws; readLocation has its own time limits. */
  const currentLocation = async (): Promise<Konum | null> => {
    const cached = locationRef.current;
    if (cached.konum && Date.now() - cached.at < LOCATION_MAX_AGE_MS) return cached.konum;
    // Short limits: the answer must not wait for GPS. No permission prompt in the middle of a turn.
    const { konum } = await readLocation({ ask: false, fixMs: 2000, geocodeMs: 800, label: fullPlaceLabel });
    if (konum) {
      locationRef.current = { konum, at: Date.now() };
      return konum;
    }
    return Date.now() - cached.at < LOCATION_STALE_MS ? cached.konum : null;
  };

  const dispatch = (event: PhaseEvent): Phase => {
    const next = nextPhase(phaseRef.current, event);
    if (next !== phaseRef.current) {
      phaseRef.current = next;
      setPhase(next);
      // "Dinliyorum" is spoken in listenNow, before the microphone opens.
      if (next === 'thinking' || next === 'speaking') announce(STATUS[next]);
    }
    return next;
  };

  const add = (...added: Entry[]) => setEntries((list) => [...list, ...added]);

  const speak = async (id: number, lines: string[]): Promise<boolean> => {
    dispatch('speak');
    for (const line of lines) {
      if (id !== runRef.current) return false;
      await say(line);
    }
    if (id !== runRef.current) return false;
    dispatch('spoken');
    return true;
  };

  const listener = useListen({
    onText: (text) => {
      dispatch('heard');
      add({ from: 'user', text });
      const waiting = directionRef.current;
      directionRef.current = null;
      const chosen = waiting && pickDirection(text, waiting.options);
      if (waiting && chosen) {
        turn(`${waiting.soru} (${chosen.yon} yönü)`, { hat: waiting.hat, durak: chosen });
        return;
      }
      const bus = busQuestion(text, iett.hasLine, questionRef.current);
      // "Evet" to the bus offer must not open the complaint or the call suggested with it.
      const intent = bus && yesNo(text) === 'yes' ? null : localIntent(text, oneriRef.current);
      // Answered without the AI. Keşfet needs no session; the others wait for the first description.
      if (intent === 'where' || intent === 'status') reply(intent);
      else if (intent && (sessionRef.current || intent === 'explore')) act(intent);
      else turn(text, bus ? { hat: bus.hat && lineCode(bus.hat) } : undefined);
    },
    onSilence: () => {
      dispatch('heard');
      announce("Dinlemeyi bıraktım. Konuşmak için Konuş'a dokun.");
    },
    onError: () => {
      dispatch('heard');
      speak(++runRef.current, ["Seni duyamadım. Konuş'a dokunup tekrar dene."]);
    },
  });

  /** `cut`: the user cut in while the assistant was speaking. */
  const listenNow = async (id: number, cut = false) => {
    const statuses = await getStatuses();
    if (id !== runRef.current) return;
    if (!canListen(statuses)) {
      // Say once why it is not listening; KONUŞ repeats it.
      if (!micTold.current) speak(id, [NO_LISTEN_MESSAGE]);
      micTold.current = true;
      return;
    }
    if (dispatch('listen') !== 'listening') return;
    // The announcement must end first, or the microphone would hear it.
    if (await isScreenReaderOn()) await say(STATUS.listening, { cut });
    if (id !== runRef.current) return;
    // Before the recording starts: iOS mutes haptics while the microphone is on.
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    listener.start();
  };

  /** Stops speaking and listening. */
  const interrupt = (event: 'interrupt' | 'reset' = 'interrupt') => {
    runRef.current++;
    listener.cancel();
    stopSpeaking();
    dispatch(event);
  };

  /** A sentence made on the phone, without the AI; then the conversation goes on. */
  const tellLocal = async (id: number, from: Entry['from'], text: string) => {
    // A later "evet" must not answer the older suggestion.
    oneriRef.current = null;
    questionRef.current = '';
    add({ from, text });
    if (await speak(id, [text])) await listenNow(id);
  };

  /** New photo, then either the first description or the answer to `soru`; `bus` adds İETT data. */
  const turn = async (soru?: string, bus?: Bus) => {
    const id = ++runRef.current;
    dispatch('request');
    let uri: string | undefined;
    let reply: AssistResponse | undefined;
    let local: { from: Entry['from']; text: string } | null = null;
    try {
      // The location is read while the photo is taken.
      const locating = currentLocation();
      uri = await withTimeout(takePicture(camera.current), PHOTO_MS, PHOTO_MESSAGE, discard);
      const konum = await locating;
      // Read for every turn: the user may have just changed it.
      const profil = await getProfile();
      if (id !== runRef.current) return;

      let data: IettData | undefined;
      if (bus && soru) {
        const signed = signRef.current;
        const known = signed && Date.now() - signed.at < SIGN_STOP_MS ? signed.durak : undefined;
        const result = await busData(iett, { konum, hat: bus.hat, said: soru, durak: bus.durak ?? known });
        if (id !== runRef.current) return;
        if ('ask' in result) {
          directionRef.current = { soru, hat: bus.hat, options: result.options };
          local = { from: 'question', text: result.ask };
        } else {
          data = result.data;
          // No description yet, so there is no session to ask in.
          if (!sessionRef.current) local = { from: 'ai', text: busSentence(data) };
        }
      }

      // A local sentence is spoken below, after the photo is deleted.
      if (!local) {
        reply =
          sessionRef.current && soru
            ? await assistAsk(sessionRef.current, toUpload(uri), soru, konum, profil, data)
            : await assistStart(toUpload(uri), konum, profil);
        const sign = signStop(iett, reply.durak_kodu);
        if (sign) signRef.current = { durak: sign, at: Date.now() };
        // The sign shows another stop than the nearest one: answer for the stop on the sign.
        if (soru && bus && sign && sign.kod !== data?.durak?.kod && !reply.kritik_mi) {
          const result = await busData(iett, { konum, hat: bus.hat, said: soru, durak: sign });
          if ('data' in result) reply = { ...reply, metin: busSentence(result.data), devam_sorusu: '' };
        }
      }
    } catch (error) {
      if (error instanceof TimeoutError) {
        setCameraReady(false);
        setCameraKey((key) => key + 1);
      }
      if (id !== runRef.current) return;
      // The server forgot the session: the next KONUŞ starts a new one.
      if (error instanceof ApiError && error.status === 404) sessionRef.current = null;
      const message = error instanceof TimeoutError ? error.message : errorMessage(error);
      add({ from: 'ai', text: message });
      await speak(id, [message]);
      return;
    } finally {
      discard(uri);
    }
    if (id !== runRef.current) return;
    if (local) {
      await tellLocal(id, local.from, local.text);
      return;
    }
    if (!reply) return;

    sessionRef.current = reply.session_id;
    oneriRef.current = reply.oneri;
    questionRef.current = reply.devam_sorusu;
    const lines = [reply.metin, reply.devam_sorusu].filter(Boolean);
    add({ from: 'ai', text: reply.metin });
    if (reply.devam_sorusu) add({ from: 'question', text: reply.devam_sorusu });
    if (reply.mock) {
      setMock(true);
      if (!mockAnnounced) lines.unshift(MOCK_MESSAGE);
      mockAnnounced = true;
    }
    if (await speak(id, lines)) await listenNow(id);
  };

  /** "Neredeyim?" and "Şikayetim ne oldu?": spoken here, then the conversation goes on. */
  const reply = async (intent: 'where' | 'status') => {
    const id = ++runRef.current;
    dispatch('request');
    const text = intent === 'where' ? (await whereAnswer({ ask: false })).text : await complaintsAnswer();
    if (id !== runRef.current) return;
    await tellLocal(id, 'ai', text);
  };

  const openComplaint = () => {
    const session_id = sessionRef.current;
    if (!session_id) {
      say('Şikayet için önce gördüğümü anlatmam gerekiyor.');
      return;
    }
    interrupt('reset');
    router.push({ pathname: '/complaint', params: { session_id } });
  };

  const openCall = () => {
    interrupt('reset');
    const session_id = sessionRef.current;
    router.push({ pathname: '/call', params: session_id ? { session_id } : {} });
  };

  const openExplore = () => {
    interrupt('reset');
    router.push('/kesfet');
  };

  const openProfile = () => {
    interrupt('reset');
    router.push('/profile');
  };

  const close = () => {
    interrupt('reset');
    goBack();
  };

  const act = (intent: Exclude<Intent, 'where' | 'status'>) => {
    if (intent === 'complaint') openComplaint();
    else if (intent === 'call') openCall();
    else if (intent === 'explore') openExplore();
    else close();
  };

  const talk = async () => {
    // While thinking the answer is on its way. While listening, KONUŞ starts listening afresh,
    // so a recognizer that hangs can never lock the conversation.
    if (phaseRef.current === 'thinking') return;
    const cut = phaseRef.current === 'speaking';
    interrupt();
    if (!sessionRef.current) {
      if (cameraReady) turn();
      return;
    }
    const id = runRef.current;
    const statuses = await getStatuses();
    if (canListen(statuses)) listenNow(id, cut);
    else speak(id, [deniedMessage(statuses) ?? 'Sesini duyamıyorum: mikrofon izni gerekli.']);
  };

  // The camera and the conversation run only while this screen is in front (K9).
  const leave = useRef(() => {});
  useEffect(() => {
    leave.current = () => interrupt('reset');
  });
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'background') leave.current();
        else if (state === 'active') getStatuses().then((next) => setVoiceDenied(listenDenied(next)));
      });
      getStatuses().then((statuses) => {
        if (!canDescribe(statuses)) say(CAMERA_DENIED_MESSAGE);
        setVoiceDenied(listenDenied(statuses));
      });
      return () => {
        subscription.remove();
        leave.current();
        setFocused(false);
        setCameraReady(false);
      };
    }, []),
  );

  useEffect(() => focusFirst(talkRef), []);

  useEffect(() => {
    if (!cameraReady || opened.current) return;
    opened.current = true;
    turn();
    // Only the first time the camera is ready.
  }, [cameraReady]);

  return (
    <View style={styles.screen} onAccessibilityEscape={close}>
      {focused ? (
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          accessibilityIgnoresInvertColors
        >
          <CameraView
            key={cameraKey}
            ref={camera}
            style={StyleSheet.absoluteFill}
            facing="back"
            animateShutter={false}
            onCameraReady={() => setCameraReady(true)}
            onMountError={() => say('Kamera açılamadı. Kapatıp tekrar dene.')}
          />
        </View>
      ) : null}

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          accessibilityHint="Ana ekrana döner."
          onPress={close}
          style={styles.close}
        >
          <Text allowFontScaling={false} style={styles.closeIcon}>
            ✕
          </Text>
        </Pressable>
        <View style={styles.pills}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Görme durumum"
            accessibilityHint="Görme durumu seçimini değiştirirsin."
            onPress={openProfile}
            style={styles.profile}
          >
            <Text maxFontSizeMultiplier={1.6} style={styles.profileText}>
              Görme durumum
            </Text>
          </Pressable>
          {phase !== 'idle' ? (
            <Text maxFontSizeMultiplier={1.6} style={styles.status}>
              {STATUS[phase]}
            </Text>
          ) : null}
          {mock ? (
            <Text maxFontSizeMultiplier={1.6} style={styles.mock}>
              Deneme modu
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView
        ref={scroll}
        style={styles.transcript}
        contentContainerStyle={styles.entries}
        onContentSizeChange={() => scroll.current?.scrollToEnd()}
      >
        {entries.map(({ from, text }, index) =>
          from === 'user' ? (
            <Text key={index} style={[styles.bubble, styles.user]}>
              Sen: “{text}”
            </Text>
          ) : (
            <Text key={index} style={[styles.bubble, styles.ai, from === 'question' && styles.question]}>
              {text}
            </Text>
          ),
        )}
      </ScrollView>

      <View style={styles.buttons}>
        {voiceDenied ? (
          <BigButton
            title="AYARLARI AÇ"
            accessibilityLabel="Ayarları aç"
            accessibilityHint="iPhone ayarlarında mikrofon ve konuşma tanıma iznini açar."
            variant="dark"
            titleSize={22}
            radii={{ top: 24, bottom: 24 }}
            onPress={() => {
              interrupt();
              openSettings();
            }}
          />
        ) : null}
        <BigButton
          ref={talkRef}
          title="KONUŞ"
          accessibilityLabel="Konuş"
          accessibilityHint="Sorunu sesli sor; kameranın yeni görüntüsü de gönderilir."
          variant="yellow"
          onPress={talk}
          style={styles.talk}
        />
        <View style={styles.row}>
          <BigButton
            title={'ŞİKAYET\nOLUŞTUR'}
            accessibilityLabel="Şikayet oluştur"
            accessibilityHint="Gördüklerimden İBB'ye şikayet hazırlar."
            variant="white"
            titleSize={24}
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={openComplaint}
            style={styles.action}
          />
          <BigButton
            title="İBB ARA"
            accessibilityLabel="İBB ara"
            accessibilityHint="İBB destek masasına görüntülü bağlanır."
            variant="blue"
            titleSize={24}
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={openCall}
            style={styles.action}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    gap: 12,
  },
  close: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 28 },
  pills: { flexShrink: 1, alignItems: 'flex-end', gap: 8 },
  profile: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.background,
  },
  profileText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 18 },
  status: {
    color: colors.black,
    backgroundColor: colors.yellow,
    fontFamily: fonts.extraBold,
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    overflow: 'hidden',
  },
  mock: {
    color: colors.white,
    backgroundColor: colors.background,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  transcript: { flex: 1, marginTop: 16 },
  entries: { paddingHorizontal: 20, paddingBottom: 8, gap: 10 },
  bubble: { borderRadius: 24, paddingHorizontal: 20, paddingVertical: 16, overflow: 'hidden' },
  ai: { color: colors.white, backgroundColor: colors.background, fontFamily: fonts.regular, fontSize: 22 },
  question: { borderWidth: 2, borderColor: colors.yellow },
  user: {
    alignSelf: 'flex-end',
    color: colors.black,
    backgroundColor: colors.yellow,
    fontFamily: fonts.semiBold,
    fontSize: 20,
  },
  buttons: { padding: INSET, gap: INSET },
  talk: { minHeight: 150 },
  row: { flexDirection: 'row', gap: INSET },
  action: { flex: 1, minHeight: 130 },
});
