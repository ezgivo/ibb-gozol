import { formatTime, type Complaint, type Durum } from './api.ts'

const DURUM_ADI: Record<Durum, string> = {
  bekliyor: 'Yeni',
  onaylandi: 'Onaylandı',
  reddedildi: 'Reddedildi',
}

export function Chip({ durum }: { durum: Durum }) {
  return <span className={`chip ${durum}`}>{DURUM_ADI[durum]}</span>
}

type Props = {
  items: Complaint[] | null
  selectedId: number | null
  unseen: number[]
  onSelect: (id: number) => void
}

export default function ComplaintList({ items, selectedId, unseen, onSelect }: Props) {
  const pending = items?.filter((c) => c.durum === 'bekliyor').length ?? 0
  return (
    <aside aria-label="Gelen şikayetler">
      <h2>
        Gelen şikayetler {pending > 0 && <span className="chip bekliyor">{pending} yeni</span>}
      </h2>
      {!items && <p className="muted">Yükleniyor…</p>}
      {items?.length === 0 && <p className="muted">Henüz şikayet yok.</p>}
      <ul className="stream">
        {items?.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className={unseen.includes(c.id) ? 'item unseen' : 'item'}
              aria-current={c.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(c.id)}
            >
              <span className="meta">
                #{c.id} · {formatTime(c.created_at)} <Chip durum={c.durum} />
                {c.ornek && <span className="chip sample">Örnek</span>}
              </span>
              <strong>{c.baslik}</strong>
              <span className="short">{c.ozet}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
