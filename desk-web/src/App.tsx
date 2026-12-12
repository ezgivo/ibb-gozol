import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  api, beep, clearPin, errorText, getPin, setPin, unlockSound, usePoll,
  type Complaint, type Health,
} from './api.ts'
import CallPanel from './CallPanel.tsx'
import ComplaintDetail from './ComplaintDetail.tsx'
import ComplaintList from './ComplaintList.tsx'

const TITLE = 'İBB Destek Masası'
const PAGE_TITLE = 'İBB GözOl · Destek Masası'

function Login({ notice, onLogin }: { notice: string; onLogin: () => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(notice)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    unlockSound()
    setBusy(true)
    setError('')
    setPin(value.trim())
    try {
      await api('/desk/complaints')
      onLogin()
    } catch (e) {
      clearPin()
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <h1>{TITLE} · GözOl</h1>
        <label className="field">
          Masa PIN'i
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </form>
    </main>
  )
}

function Desk({ onLogout }: { onLogout: (notice?: string) => void }) {
  const unauthorized = useCallback(() => onLogout('Oturum kapandı. PIN ile yeniden giriş yapın.'), [onLogout])
  const complaints = usePoll<Complaint[]>('/desk/complaints', unauthorized)
  const [health, setHealth] = useState<Health | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [unseen, setUnseen] = useState<number[]>([])
  const [waiting, setWaiting] = useState(0)
  const known = useRef<Set<number> | null>(null)

  const online = !complaints.error

  useEffect(() => {
    if (online) api<Health>('/health').then(setHealth, () => {})
  }, [online])

  // Sayfa yenilendiyse ses ilk tıklama ya da tuşla açılır.
  useEffect(() => {
    window.addEventListener('pointerdown', unlockSound)
    window.addEventListener('keydown', unlockSound)
    return () => {
      window.removeEventListener('pointerdown', unlockSound)
      window.removeEventListener('keydown', unlockSound)
    }
  }, [])

  useEffect(() => {
    if (!complaints.data) return
    const ids = complaints.data.map((c) => c.id)
    const before = known.current
    known.current = new Set(ids)
    if (!before) return
    const fresh = ids.filter((id) => !before.has(id))
    if (fresh.length) {
      beep()
      setUnseen((old) => [...old, ...fresh])
    }
  }, [complaints.data])

  useEffect(() => {
    const count = waiting + unseen.length
    document.title = count ? `(${count}) ${PAGE_TITLE}` : PAGE_TITLE
    return () => {
      document.title = PAGE_TITLE
    }
  }, [waiting, unseen.length])

  function select(id: number) {
    setSelectedId(id)
    setUnseen((old) => old.filter((x) => x !== id))
  }

  const selected = complaints.data?.find((c) => c.id === selectedId)
  const mocks = [health?.ai_mock && 'yapay zekâ', health?.livekit_mock && 'görüntülü arama'].filter(Boolean)

  return (
    <>
      <header className="top">
        <h1><img className="logo" src="/amblem-navy.png" alt="İBB" />{TITLE} · GözOl</h1>
        <div className="row">
          <span className={online ? 'online' : 'offline'} role="status">
            ● {online ? 'Çevrimiçi' : 'Bağlantı yok'}
          </span>
          <button type="button" onClick={() => onLogout()}>Çıkış</button>
        </div>
      </header>
      {mocks.length > 0 && (
        <p className="banner mock">Örnek (mock) mod: {mocks.join(' ve ')} gerçek değil.</p>
      )}
      {complaints.error && <p className="banner error" role="alert">{complaints.error}</p>}
      <p className="sr-only" aria-live="polite">{unseen.length > 0 && `${unseen.length} yeni şikayet geldi.`}</p>
      <div className="layout">
        <main>
          <CallPanel complaints={complaints.data ?? []} onSelect={select}
            onUnauthorized={unauthorized} onWaiting={setWaiting} />
          {selected ? (
            <ComplaintDetail key={selected.id} item={selected} onChanged={complaints.refresh} />
          ) : (
            <section className="card muted">Ayrıntı için sağdaki listeden bir şikayet seçin.</section>
          )}
        </main>
        <ComplaintList items={complaints.data} selectedId={selectedId} unseen={unseen} onSelect={select} />
      </div>
    </>
  )
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(() => getPin() !== '')
  const [notice, setNotice] = useState('')

  const logout = useCallback((message = '') => {
    clearPin()
    setNotice(message)
    setLoggedIn(false)
  }, [])

  return loggedIn ? <Desk onLogout={logout} /> : <Login notice={notice} onLogin={() => setLoggedIn(true)} />
}
