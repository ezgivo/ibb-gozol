import {
  AudioSession,
  isTrackReference,
  LiveKitRoom,
  useConnectionState,
  useLocalParticipant,
  useRemoteParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/react-native';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ConnectionState, Track } from 'livekit-client';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigButton } from '../components/BigButton';
import {
  focusFirst,
  isScreenReaderOn,
  playCallAnnouncement,
  say,
  stopSpeaking,
  useEscapeBack,
} from '../lib/a11y';
import { ApiError, callCreate, callEnd, callLocation, callStatus, type CallCreated } from '../lib/api';
import { createCallFeedback, type CallFeedbackDeps } from '../lib/call-feedback';
import { errorMessage } from '../lib/intent';
import { readLocation } from '../lib/location';
import { getStatuses, openSettings, requestPermission } from '../lib/permissions';
import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, colors, fonts, INSET } from '../theme';

const POLL_MS = 2000;
const LOCATION_MS = 15_000;
const WAIT_LIMIT_MS = 10 * 60 * 1000;

const STARTING = 'Arama başlatılıyor…';
const CONNECTED = 'İBB destek masasına bağlandın.';
const NOT_READY = 'Görüntülü arama servisi henüz hazır değil.';
const CAMERA_DENIED = 'Kamera izni kapalı. Görüntülü arama için ayarlardan kamera iznini aç.';
const MIC_DENIED = 'Mikrofon izni kapalı: görevli seni duyamaz.';
const NO_LOCATION = 'Konumun paylaşılamadı.';
const FAILED = 'Görüşme bağlantısı kurulamadı.';
const LOST = 'Görüşme bağlantısı koptu. Arama sona erdi.';
const STAFF_LEFT = 'Görevli görüşmeden ayrıldı. Arama sona erdi.';
const OVER = 'Arama sona erdi.';
const NO_ANSWER = 'Görevli yanıt vermedi. Lütfen daha sonra tekrar dene.';

/** 'blocked' means there is no call: only the message and a way back. */
type Phase = 'starting' | 'waiting' | 'connected' | 'blocked';

const feedbackDeps: CallFeedbackDeps = {
  screenReaderOn: isScreenReaderOn,
  playAnnouncement: playCallAnnouncement,
  // During a call LiveKit owns the audio session, so the iOS voice is used.
  say: (text) => say(text, { systemVoice: true }),
  stopSpeaking,
  haptic: (kind) => {
    const { Success, Warning } = Haptics.NotificationFeedbackType;
    const play = () => Haptics.notificationAsync(kind === 'join' ? Success : Warning).catch(() => {});
    // iOS mutes haptics while the mic records: at the end, wait for the room to let go of it.
    if (kind === 'join') play();
    else setTimeout(play, 500);
  },
};

const clock = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');

type StageProps = {
  withMic: boolean;
  /** The room's audio is set up: playback is not cut off by it any more. */
  onAudioReady: () => void;
  onStaffJoined: () => void;
  onStaffLeft: () => void;
  onReconnecting: (reconnecting: boolean) => void;
};

/** Own camera full screen; reports the staff member joining and leaving, and a lost connection. */
function Stage({ withMic, onAudioReady, onStaffJoined, onStaffLeft, onReconnecting }: StageProps) {
  const tracks = useTracks([Track.Source.Camera]);
  const own = tracks.filter(isTrackReference).find((track) => track.participant.isLocal);
  const remotes = useRemoteParticipants().length;
  const connection = useConnectionState();
  const reconnecting =
    connection === ConnectionState.Reconnecting || connection === ConnectionState.SignalReconnecting;
  const joined = useRef(false);
  const { microphoneTrack } = useLocalParticipant();
  // Publishing the microphone switches iOS to the call's audio session.
  const audioReady = connection === ConnectionState.Connected && (!withMic || !!microphoneTrack);

  useEffect(() => {
    if (audioReady) onAudioReady();
  }, [audioReady]);

  useEffect(() => {
    if (remotes > 0) {
      if (!joined.current) onStaffJoined();
      joined.current = true;
      // A full reconnect empties the room for a moment: that is not the staff leaving.
    } else if (joined.current && connection === ConnectionState.Connected) onStaffLeft();
  }, [remotes, connection]);

  useEffect(() => onReconnecting(reconnecting), [reconnecting]);

  // The video mounts anew when the track changes: VideoTrack keeps its first track id.
  return own ? <VideoTrack key={own.publication.trackSid} trackRef={own} style={StyleSheet.absoluteFill} /> : null;
}

export default function Call() {
  const { session_id } = useLocalSearchParams<{ session_id?: string }>();
  const insets = useSafeAreaInsets();
  const goBack = useEscapeBack();
  const [phase, setPhase] = useState<Phase>('starting');
  const [join, setJoin] = useState<(CallCreated & { audio: boolean }) | null>(null);
  const [message, setMessage] = useState('');
  const [cameraDenied, setCameraDenied] = useState(false);
  const [shared, setShared] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const buttonRef = useRef<ViewRef>(null);
  const callId = useRef<string | null>(null);
  const audioStarted = useRef(false);
  const closed = useRef(false);
  const asking = useRef(false);
  const feedback = useRef<ReturnType<typeof createCallFeedback>>(null);
  const warnings = useRef('');

  /** Ends the call on the server and stops the audio session, only once. */
  const release = (): boolean => {
    if (closed.current) return false;
    closed.current = true;
    feedback.current?.('ended');
    if (callId.current) callEnd(callId.current).catch(() => {});
    if (audioStarted.current) AudioSession.stopAudioSession().catch(() => {});
    return true;
  };

  const finish = (text: string) => {
    if (!release()) return;
    goBack();
    say(text);
  };

  const block = (text: string) => {
    release();
    setJoin(null);
    setMessage(text);
    setPhase('blocked');
    say(text);
  };

  const start = async () => {
    let camera = (await getStatuses()).camera;
    if (camera === 'undetermined') camera = await requestPermission('camera');
    if (closed.current) return;
    if (camera !== 'granted') {
      setCameraDenied(true);
      block(CAMERA_DENIED);
      return;
    }
    let microphone = (await getStatuses()).microphone;
    if (microphone === 'undetermined') microphone = await requestPermission('microphone');
    const { konum } = await readLocation();
    if (closed.current) return;

    try {
      const created = await callCreate(konum, session_id ?? null);
      // The screen was left while the request was on its way.
      if (closed.current) {
        callEnd(created.id).catch(() => {});
        return;
      }
      callId.current = created.id;
      if (created.mock) {
        block(NOT_READY);
        return;
      }
      audioStarted.current = true;
      await AudioSession.startAudioSession();
      if (closed.current) {
        AudioSession.stopAudioSession().catch(() => {});
        return;
      }
      setShared(konum !== null);
      setJoin({ ...created, audio: microphone === 'granted' });
      warnings.current = [microphone === 'granted' ? '' : MIC_DENIED, konum ? '' : NO_LOCATION]
        .filter(Boolean)
        .join(' ');
      setPhase('waiting');
    } catch (error) {
      if (!closed.current) block(callId.current ? FAILED : errorMessage(error));
    }
  };

  const confirmEnd = () => {
    if (closed.current) {
      goBack();
      return;
    }
    // Still starting: there is nothing to lose yet.
    if (!join) {
      finish('Arama iptal edildi.');
      return;
    }
    if (asking.current) return;
    asking.current = true;
    const answered = () => {
      asking.current = false;
    };
    Alert.alert('Aramayı bitirmek istiyor musunuz?', undefined, [
      { text: 'Devam et', style: 'cancel', onPress: answered },
      {
        text: 'Bitir',
        style: 'destructive',
        onPress: () => {
          answered();
          finish('Arama bitti.');
        },
      },
    ]);
  };

  useEffect(() => {
    closed.current = false;
    feedback.current = createCallFeedback(feedbackDeps);
    start();
    return () => {
      release();
    };
    // Once per visit.
  }, []);

  useEffect(() => focusFirst(buttonRef), [phase === 'blocked']);

  // The poll and location timers live as long as the call; they call the latest functions.
  const latest = useRef({ finish, phase });
  useEffect(() => {
    latest.current = { finish, phase };
  });

  // Stable: LiveKitRoom reconnects when onError changes.
  const [room] = useState(() => ({
    onError: () => latest.current.finish(FAILED),
    onDisconnected: () => latest.current.finish(LOST),
    onStaffLeft: () => latest.current.finish(STAFF_LEFT),
    // Said once: repeats are ignored.
    onAudioReady: () => feedback.current?.('waiting', warnings.current),
    onStaffJoined: () => {
      if (closed.current) return;
      feedback.current?.('joined');
      setPhase('connected');
      say(CONNECTED, { systemVoice: true });
    },
    onReconnecting: (reconnecting: boolean) => feedback.current?.(reconnecting ? 'reconnecting' : 'reconnected'),
  }));

  useEffect(() => {
    if (!join) return;
    const { id } = join;
    const deadline = Date.now() + WAIT_LIMIT_MS;
    let connected = false;
    let busy = false;

    const poll = setInterval(async () => {
      if (closed.current) return;
      if (!connected && Date.now() > deadline) {
        latest.current.finish(NO_ANSWER);
        return;
      }
      if (busy) return;
      busy = true;
      try {
        const { durum } = await callStatus(id);
        if (closed.current) return;
        if (durum === 'bitti') latest.current.finish(connected || Date.now() < deadline ? OVER : NO_ANSWER);
        // The screen changes when the staff member is really in the room (Stage).
        else if (durum === 'baglandi') connected = true;
      } catch (error) {
        // A short network gap is retried; a forgotten call is over.
        if (error instanceof ApiError && error.status === 404) latest.current.finish(OVER);
      } finally {
        busy = false;
      }
    }, POLL_MS);

    const locate = setInterval(async () => {
      const { konum } = await readLocation();
      if (!konum || closed.current) return;
      callLocation(id, konum).then(
        () => setShared(true),
        () => {},
      );
    }, LOCATION_MS);

    return () => {
      clearInterval(poll);
      clearInterval(locate);
    };
  }, [join]);

  useEffect(() => {
    if (phase !== 'connected') return;
    const since = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const status =
    phase === 'connected' ? `Bağlandı · ${clock(seconds)}` : phase === 'waiting' ? 'Görevli bekleniyor…' : STARTING;
  const info =
    phase === 'connected'
      ? `Görevli kameranı görüyor${shared ? ', konumun paylaşıldı' : ''}.`
      : 'Görevli bağlanınca sana haber vereceğim.';
  const inCall = phase === 'waiting' || phase === 'connected';

  return (
    <View style={styles.screen} onMagicTap={confirmEnd} onAccessibilityEscape={confirmEnd}>
      {/* A swipe back would end the call without asking (K11). */}
      <Stack.Screen options={{ gestureEnabled: !inCall }} />
      {join ? (
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          accessibilityIgnoresInvertColors
        >
          <LiveKitRoom
            serverUrl={join.livekit_url}
            token={join.token}
            connect
            audio={join.audio}
            video={{ facingMode: 'environment' }}
            onError={room.onError}
            onDisconnected={room.onDisconnected}
          >
            <Stage
              withMic={join.audio}
              onAudioReady={room.onAudioReady}
              onStaffJoined={room.onStaffJoined}
              onStaffLeft={room.onStaffLeft}
              onReconnecting={room.onReconnecting}
            />
          </LiveKitRoom>
        </View>
      ) : null}

      <ScrollView style={styles.top} contentContainerStyle={[styles.cards, { paddingTop: insets.top + 8 }]}>
        {phase === 'blocked' ? (
          <Text style={styles.message}>{message}</Text>
        ) : (
          <>
            <View style={styles.card} accessible>
              <View style={styles.avatar}>
                <Text allowFontScaling={false} style={styles.avatarText}>
                  İBB
                </Text>
              </View>
              <View style={styles.cardText}>
                <Text maxFontSizeMultiplier={1.6} style={styles.name}>
                  İBB Destek Masası
                </Text>
                <Text maxFontSizeMultiplier={1.6} style={[styles.status, phase === 'connected' && styles.live]}>
                  {status}
                </Text>
              </View>
            </View>
            {inCall ? (
              <Text maxFontSizeMultiplier={1.6} style={styles.info}>
                {info}
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[styles.buttons, { paddingBottom: Math.max(insets.bottom, INSET) }]}>
        {cameraDenied ? (
          <BigButton
            title="AYARLARI AÇ"
            accessibilityLabel="Ayarları aç"
            accessibilityHint="iPhone ayarlarında kamera iznini açar."
            variant="white"
            titleSize={24}
            radii={{ top: 24, bottom: 24 }}
            onPress={openSettings}
          />
        ) : null}
        {phase === 'blocked' ? (
          <BigButton
            ref={buttonRef}
            title="Geri dön"
            accessibilityLabel="Geri dön"
            accessibilityHint="Arama ekranını kapatır."
            variant="white"
            titleSize={32}
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={goBack}
            style={styles.end}
          />
        ) : (
          <BigButton
            ref={buttonRef}
            title="ARAMAYI BİTİR"
            accessibilityLabel="Aramayı bitir"
            accessibilityHint="Onay sorulur."
            variant="red"
            radii={{ top: 24, bottom: BUTTON_RADIUS }}
            onPress={confirmEnd}
            style={styles.end}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { flex: 1 },
  cards: { paddingHorizontal: 20, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.black,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 18 },
  cardText: { flex: 1 },
  name: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 22 },
  status: { color: colors.textMuted, fontFamily: fonts.semiBold, fontSize: 18 },
  live: { color: colors.green },
  info: {
    color: colors.textMuted,
    backgroundColor: colors.black,
    fontFamily: fonts.regular,
    fontSize: 17,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    overflow: 'hidden',
  },
  message: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 26 },
  buttons: { padding: INSET, gap: INSET },
  end: { minHeight: 170 },
});
