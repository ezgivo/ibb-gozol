import { useEffect, useRef, useState } from 'react'
import { api, apiBlob, EKIPLER, errorText, formatTime, KATEGORILER, type Complaint } from './api.ts'
import CallerMap from './CallerMap.tsx'
import { Chip } from './ComplaintList.tsx'
import Confirm from './Confirm.tsx'

/** Fotoğraflar PIN başlığı istediği için <img src> yerine blob olarak alınır. */
function Photo({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let stopped = false
    let objectUrl = ''
    apiBlob(path).then(
      (blob) => {
        if (stopped) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      },
      () => !stopped && setFailed(true),
    )
    return () => {
      stopped = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  if (failed) return <span className="muted">{label} yüklenemedi.</span>
  if (!url) return <span className="muted">{label} yükleniyor…</span>
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="photo" src={url} alt={label} />
    </a>
  )
}

export default function ComplaintDetail({ item, onChanged }: { item: Complaint; onChanged: () => void }) {
  const [baslik, setBaslik] = useState(item.baslik)
  const [aciklama, setAciklama] = useState(item.aciklama)
  const [kategori, setKategori] = useState(item.kategori)
  const [ekip, setEkip] = useState(item.ekip)
  const [decided, setDecided] = useState<Complaint | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)

  const section = useRef<HTMLElement>(null)
  const current = decided ?? item
  const locked = current.durum !== 'bekliyor'
  const incomplete = !baslik.trim() || !aciklama.trim()

  // Klavye: açılınca ve karar verilince (düğmeler kaybolur) odak detaya gelir.
  useEffect(() => {
    section.current?.focus()
  }, [decided])

  async function decide(action: 'approve' | 'reject') {
    setAsking(false)
    setBusy(true)
    setError('')
    const path = `/desk/complaints/${item.id}`
    try {
      if (action === 'approve') await api(path, 'PATCH', { baslik, aciklama, kategori, ekip })
      setDecided(await api<Complaint>(`${path}/${action}`, 'POST', action === 'approve' ? { ekip } : {}))
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
    onChanged()
  }

  return (
    <section className="card" aria-label="Şikayet detayı" ref={section} tabIndex={-1}>
      <div className="row spread">
        <h2>Şikayet #{item.id} <Chip durum={current.durum} /></h2>
        <span className="muted">
          {current.konum?.adres ? `${current.konum.adres} · ` : ''}{formatTime(current.created_at)}
        </span>
      </div>
      <label className="field">
        Başlık
        <input value={locked ? current.baslik : baslik} maxLength={200} disabled={locked}
          onChange={(e) => setBaslik(e.target.value)} />
      </label>
      <label className="field">
        {locked ? 'Şikayet metni' : "AI'ın hazırladığı metin (düzenlenebilir)"}
        <textarea rows={4} value={locked ? current.aciklama : aciklama} maxLength={4000} disabled={locked}
          onChange={(e) => setAciklama(e.target.value)} />
      </label>
      <div className="row">
        {Array.from({ length: current.foto_sayisi }, (_, n) => (
          <Photo key={n} path={`/desk/complaints/${item.id}/photos/${n}`} label={`Fotoğraf ${n + 1}`} />
        ))}
        {current.foto_sayisi === 0 && <span className="muted">Fotoğraf yok.</span>}
      </div>
      <div className="small-map"><CallerMap konum={current.konum} label="Şikayet konumu" /></div>
      <div className="row end">
        <label className="field">
          Kategori
          <select value={locked ? current.kategori : kategori} disabled={locked}
            onChange={(e) => setKategori(e.target.value as Complaint['kategori'])}>
            {KATEGORILER.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="field">
          Aktarılacak ekip
          <select value={locked ? current.ekip : ekip} disabled={locked}
            onChange={(e) => setEkip(e.target.value as Complaint['ekip'])}>
            {EKIPLER.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <div className="spacer" />
        {!locked && (
          <>
            <button type="button" disabled={busy} onClick={() => setAsking(true)}>Reddet</button>
            <button type="button" className="approve" disabled={busy || incomplete} onClick={() => decide('approve')}>
              Onayla ve aktar
            </button>
          </>
        )}
      </div>
      <p className="result" role="status">
        {current.durum === 'onaylandi' && `Onaylandı → ${current.ekip}`}
        {current.durum === 'reddedildi' && 'Reddedildi'}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {asking && (
        <Confirm question={`#${item.id} numaralı şikayet reddedilsin mi? Geri alınamaz.`} yes="Reddet" no="Vazgeç"
          onYes={() => decide('reject')} onNo={() => setAsking(false)} />
      )}
    </section>
  )
}
