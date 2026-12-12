import {
  LiveKitRoom, RoomAudioRenderer, StartAudio, useLocalParticipant, useTracks, VideoTrack,
} from '@livekit/components-react'
import '@livekit/components-styles'
import { Track } from 'livekit-client'
import { useEffect, useRef, useState } from 'react'
import { api, beep, errorText, formatTime, usePoll, type CallToken, type Complaint, type DeskCall } from './api.ts'
import CallerMap from './CallerMap.tsx'
import ComplaintMap from './ComplaintMap.tsx'
import Confirm from './Confirm.tsx'

type Props = {
  complaints: Complaint[]
  onSelect: (id: number) => void
  onUnauthorized: () => void
  onWaiting: (count: number) => void
}
type Active = CallToken & { id: string; since: number }

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(since)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return <>{two(Math.floor(seconds / 60))}:{two(seconds % 60)}</>
}

function CallerVideo() {
  const track = useTracks([Track.Source.Camera]).find((t) => !t.participant.isLocal)
  if (!track) return <p>Arayanın görüntüsü bekleniyor…</p>
  return <VideoTrack trackRef={track} aria-label="Arayanın kamera görüntüsü" />
}

function MicButton() {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant()
  const [error, setError] = useState('')
  return (
    <>
      <button type="button" aria-pressed={isMicrophoneEnabled}
        onClick={() => {
          setError('')
          localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled).catch(() => setError('Mikrofon açılamadı.'))
        }}>
        {isMicrophoneEnabled ? 'Mikrofon açık' : 'Mikrofon kapalı'}
      </button>
      {error && <span className="error" role="alert">{error}</span>}
    </>
  )
}

export default function CallPanel({ complaints, onSelect, onUnauthorized, onWaiting }: Props) {
  const calls = usePoll<DeskCall[]>('/desk/calls', onUnauthorized)
  const [accepted, setAccepted] = useState<Active | null>(null)
  const [ended, setEnded] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<string | null>(null)
  const [view, setView] = useState<'arama' | 'sikayetler'>('sikayetler')
  const rang = useRef(new Set<string>())

  const list = (calls.data ?? []).filter((c) => !ended.includes(c.id))
  // Arayan kapatınca arama listeden düşer; görüşme de kapanır.
  const current = list.find((c) => c.id === accepted?.id)
  const active = current ? accepted : null
  const waiting = list.filter((c) => c.durum === 'bekliyor' && c.id !== active?.id)
  // Sayfa yenilendiyse bağlı kalan arama yalnızca bitirilebilir.
  const orphan = list.find((c) => c.durum === 'baglandi' && c.id !== active?.id)
  const waitingKey = waiting.map((c) => c.id).join()

  useEffect(() => {
    const ids = waitingKey ? waitingKey.split(',') : []
    onWaiting(ids.length)
    const fresh = ids.filter((id) => !rang.current.has(id))
    fresh.forEach((id) => rang.current.add(id))
    if (fresh.length) beep()
  }, [waitingKey, onWaiting])

  async function accept(id: string) {
    setBusy(true)
    setError('')
    try {
      const token = await api<CallToken>(`/desk/calls/${id}/accept`, 'POST')
      setAccepted({ ...token, id, since: Date.now() })
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
    calls.refresh()
  }

  async function end(id: string) {
    setAsking(null)
    setError('')
    try {
      await api(`/desk/calls/${id}/end`, 'POST')
      setEnded((old) => [...old, id])
      setAccepted(null)
    } catch (e) {
      setError(errorText(e))
    }
    calls.refresh()
  }

  const endButton = (id: string) => (
    <button type="button" className="danger" onClick={() => setAsking(id)}>Görüşmeyi bitir</button>
  )

  const side = current && (
    <div className="call-side">
      <CallerMap konum={current.konum} label="Arayanın konumu" />
      {current.konum && (
        <p className="muted">
          {current.konum.dogruluk_m != null && `±${Math.round(current.konum.dogruluk_m)} m`}
          {current.konum.zaman && ` · ${formatTime(current.konum.zaman)}`}
        </p>
      )}
    </div>
  )

  const viewButton = (value: typeof view, label: string) => (
    <button type="button" className={view === value ? 'primary' : undefined} aria-pressed={view === value}
      onClick={() => setView(value)}>
      {label}
    </button>
  )

  const aiText = current?.son_ai_metni && (
    <p><strong>Yapay zekânın son yanıtı:</strong> {current.son_ai_metni}</p>
  )

  return (
    <>
      <div role="alert">
        {waiting.length > 0 && (
          <div className="incoming">
            <strong>
              Gelen görüntülü arama · {formatTime(waiting[0].created_at)}
              {waiting.length > 1 && ` (${waiting.length} arama bekliyor)`}
            </strong>
            <button type="button" className="primary" disabled={busy || !!active || !!orphan}
              onClick={() => accept(waiting[0].id)}>
              Kabul et
            </button>
          </div>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {calls.error && <p className="error" role="alert">Aramalar alınamıyor: {calls.error}</p>}

      <section className="card" aria-label="Aktif görüşme">
        {active && current ? (
          active.mock ? (
            <>
              <div className="row spread">
                <h2>Görüntülü görüşme · <Elapsed since={active.since} /></h2>
                {endButton(active.id)}
              </div>
              <div className="call">
                <div className="video"><p>Deneme modu: görüntü ve ses yok.</p></div>
                {side}
              </div>
              {aiText}
            </>
          ) : (
            <LiveKitRoom key={active.id} serverUrl={active.livekit_url} token={active.token} connect audio video={false}
              onError={() => setError('Görüntülü bağlantı kurulamadı.')}
              onMediaDeviceFailure={() => setError('Mikrofona erişilemedi. Tarayıcı iznini kontrol edin.')}>
              <div className="row spread">
                <h2>Görüntülü görüşme · <Elapsed since={active.since} /></h2>
                <div className="row">
                  <StartAudio label="Sesi aç" />
                  <MicButton />
                  {endButton(active.id)}
                </div>
              </div>
              <div className="call">
                <div className="video"><CallerVideo /></div>
                {side}
              </div>
              {aiText}
              <RoomAudioRenderer />
            </LiveKitRoom>
          )
        ) : (
          <>
            {orphan ? (
              <div className="row spread">
                <p>Açık kalmış bir görüşme var. Yeni arama almak için bitirin.</p>
                {endButton(orphan.id)}
              </div>
            ) : (
              <p className="muted">{waiting.length ? 'Arama kabul edilmeyi bekliyor.' : 'Bekleyen arama yok'}</p>
            )}
            {/* Arayan yokken "Arama" haritası boş kalır: seçici yalnızca arama beklerken görünür. */}
            {waiting.length > 0 && (
              <div className="row" role="group" aria-label="Haritada gösterilen">
                {viewButton('arama', 'Arama')}
                {viewButton('sikayetler', 'Şikayetler')}
              </div>
            )}
            {view === 'arama' && waiting.length > 0 ? (
              <div className="small-map"><CallerMap konum={waiting[0].konum} label="Arayanın konumu" /></div>
            ) : (
              <ComplaintMap items={complaints} onSelect={onSelect} />
            )}
          </>
        )}
      </section>

      {asking && (
        <Confirm question="Aramayı bitirmek istiyor musunuz?" yes="Bitir" no="Devam et"
          onYes={() => end(asking)} onNo={() => setAsking(null)} />
      )}
    </>
  )
}
