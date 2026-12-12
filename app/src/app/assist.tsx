import { CameraView } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import { complaintsAnswer, whereAnswer } from '../lib/answers';
import {
  announce,
  focusFirst,
  isScreenReaderOn,
  prefetchSpeech,
  say,
  stopSpeaking,
  useEscapeBack,
} from '../lib/a11y';
import { ApiError, assistAsk, assistStart, type AssistResponse, type Konum, type Oneri } from '../lib/api';
import { discard, takePicture, toUpload } from '../lib/camera';
import { busData, busSentence, iett, lineCode, pickDirection, signStop, type ChatStop, type IettData } from '../lib/iett';
import { errorMessage, planTurn, yesNo, type TurnPlan } from '../lib/intent';
import { useListen } from '../lib/listen';
import { recentLocation } from '../lib/location';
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
import { createWaitNotice, turnSummary, WAIT_MESSAGE, type TurnTimes } from '../lib/timing';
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

// Stage times of each spoken turn in the console; EXPO_PUBLIC_TIMING=1 keeps them in Release builds.
const TIMING_LOG = __DEV__ || process.env.EXPO_PUBLIC_TIMING === '1';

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
  const [notice] = useState(() => createWaitNotice(() => say(WAIT_MESSAGE, { use: 'sohbet' })));
  const signRef = useRef<{ durak: ChatStop; at: number } | null>(null);
  // "Hangi yön?" waiting for its answer.
  const directionRef = useRef<{ soru: string; hat: string | null; options: ChatStop[] } | null>(null);
  // The assistant's last question: "evet" may accept its bus offer.
  const questionRef = useRef('');

  /** `quiet`: no "Düşünüyorum" for VoiceOver, the wait notice speaks if it takes long. */
  const dispatch = (event: PhaseEvent, quiet = false): Phase => {
    const next = nextPhase(phaseRef.current, event);
    if (next !== phaseRef.current) {
      phaseRef.current = next;
      setPhase(next);
      // "Dinliyorum" is spoken in listenNow, before the microphone opens.
      if ((next === 'thinking' && !quiet) || next === 'speaking') announce(STATUS[next]);
    }
    return next;
  };

  const add = (...added: Entry[]) => setEntries((list) => [...list, ...added]);

  /** `times`: the answer to a spoken turn, measured until it is heard. `cut`: the wait notice may be playing. */
  const speak = async (
    id: number,
    lines: string[],
    { times, cut }: { times?: TurnTimes; cut?: boolean } = {},
  ): Promise<boolean> => {
    dispatch('speak');
    // The follow-up question is prepared while the first sentence is spoken.
    for (const line of lines.slice(1)) prefetchSpeech(line, 'sohbet');
    for (const [i, line] of lines.entries()) {
      if (id !== runRef.current) return false;
      const onStart =
        i === 0 && times && TIMING_LOG
          ? () => console.log(turnSummary({ ...times, audio: Date.now() }))
          : undefined;
      await say(line, { use: 'sohbet', cut: i === 0 && cut, onStart });
    }
    if (id !== runRef.current) return false;
    dispatch('spoken');
    return true;
  };

  const listener = useListen({
    onText: (text, speechEndedAt) => {
      const times = { speechEnd: speechEndedAt, textReady: Date.now() };
      dispatch('heard');
      add({ from: 'user', text });
      const waiting = directionRef.current;
      directionRef.current = null;
      const chosen = waiting && pickDirection(text, waiting.options);
      if (waiting && chosen) {
        turn(`${waiting.soru} (${chosen.yon} yönü)`, { bus: { hat: waiting.hat, durak: chosen }, times });
        return;
      }
      const plan = planTurn(text, {
        oneri: oneriRef.current,
        question: questionRef.current,
        hasSession: sessionRef.current !== null,
        isLine: iett.hasLine,
      });
      // Known commands are answered on the phone: no photo, no model.
      if (plan.kind === 'reply') reply(plan.intent, times);
      else if (plan.kind === 'act') act(plan.intent);
      else {
        const bus = plan.bus ? { hat: plan.bus.hat && lineCode(plan.bus.hat) } : undefined;
        turn(text, { bus, position: plan.position, times });
      }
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
    // While the user talks: the location is read and the wait notice is made ready.
    recentLocation.refresh();
    prefetchSpeech(WAIT_MESSAGE, 'sohbet');
  };

  /** Stops speaking and listening. */
  const interrupt = (event: 'interrupt' | 'reset' = 'interrupt') => {
    runRef.current++;
    notice.end();
    listener.cancel();
    stopSpeaking();
    dispatch(event);
  };

  /** A sentence made on the phone, without the AI; then the conversation goes on. */
  const tellLocal = async (
    id: number,
    from: Entry['from'],
    text: string,
    options: { times?: TurnTimes; cut?: boolean } = {},
  ) => {
    // A later "evet" must not answer the older suggestion.
    oneriRef.current = null;
    questionRef.current = '';
    add({ from, text });
    if (await speak(id, [text], options)) await listenNow(id);
  };

  /** New photo, then either the first description or the answer to `soru`; `bus` adds İETT data. */
  const turn = async (
    soru?: string,
    { bus, position = !!bus, times }: { bus?: Bus; position?: boolean; times?: TurnTimes } = {},
  ) => {
    const id = ++runRef.current;
    dispatch('request', !!times);
    if (times) notice.start(times.speechEnd);
    let uri: string | undefined;
    let reply: AssistResponse | undefined;
    let local: { from: Entry['from']; text: string } | null = null;
    try {
      // Only a question about the position waits for GPS; it is read while the photo is taken.
      const locating = position ? recentLocation.locate(true) : undefined;
      uri = await withTimeout(takePicture(camera.current), PHOTO_MS, PHOTO_MESSAGE, discard);
      const konum = locating ? await locating : await recentLocation.locate(false);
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
        if (times) {
          times.answer = Date.now();
          times.uploaded = Math.max(times.textReady, times.answer - reply.sure_ms);
        }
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
      await speak(id, [message], { cut: notice.end() });
      return;
    } finally {
      discard(uri);
    }
    if (id !== runRef.current) return;
    const cut = notice.end();
    if (local) {
      if (times) times.answer ??= Date.now();
      await tellLocal(id, local.from, local.text, { times, cut });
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
    if (await speak(id, lines, { times, cut })) await listenNow(id);
  };

  /** "Neredeyim?" and "Şikayetim ne oldu?": spoken here, then the conversation goes on. */
  const reply = async (intent: 'where' | 'status', times: TurnTimes) => {
    const id = ++runRef.current;
    dispatch('request', true);
    notice.start(times.speechEnd);
    const text = intent === 'where' ? (await whereAnswer({ ask: false })).text : await complaintsAnswer();
    if (id !== runRef.current) return;
    times.answer = Date.now();
    await tellLocal(id, 'ai', text, { times, cut: notice.end() });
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

  const open = (href: '/kesfet' | '/iett' | '/rotalar?tur=engelsiz' | '/rotalar?tur=gezi') => {
    interrupt('reset');
    router.push(href);
  };

  const openProfile = () => {
    interrupt('reset');
    router.push('/profile');
  };

  const close = () => {
    interrupt('reset');
    goBack();
  };

  const act = (intent: Extract<TurnPlan, { kind: 'act' }>['intent']) => {
    if (intent === 'complaint') openComplaint();
    else if (intent === 'call') openCall();
    else if (intent === 'explore') open('/kesfet');
    else if (intent === 'iett') open('/iett');
    else if (intent === 'routes') open('/rotalar?tur=engelsiz');
    else if (intent === 'tours') open('/rotalar?tur=gezi');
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
      recentLocation.refresh();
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

      <View style={[styles.buttons, { paddingBottom: Math.max(insets.bottom, INSET) }]}>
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
