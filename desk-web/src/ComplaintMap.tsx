import 'leaflet/dist/leaflet.css'
import { divIcon } from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, useMap } from 'react-leaflet'
import { DURUM_ADI, type Complaint, type Konum } from './api.ts'
import { BaseLayers } from './CallerMap.tsx'

type Pinned = Complaint & { konum: Konum }

const ISTANBUL: [number, number] = [41.02, 29.0]

/** Yalnızca iğne eklendiğinde ya da çıktığında yeniden sığdırır; görevlinin kaydırmasını 3 sn'de bir bozmaz. */
function Fit({ points }: { points: string }) {
  const map = useMap()
  useEffect(() => {
    if (!points) return
    const bounds = points.split(';').map((p) => p.split(',').map(Number) as [number, number])
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 })
  }, [map, points])
  return null
}

export default function ComplaintMap({ items, onSelect }: { items: Complaint[]; onSelect: (id: number) => void }) {
  const pinned = items.filter((c): c is Pinned => c.konum !== null)
  const points = pinned.map((c) => `${c.konum.lat},${c.konum.lng}`).sort().join(';')
  return (
    <div className="complaint-map">
      <div className="map" role="group" aria-label="Şikayetler haritada">
        <MapContainer center={ISTANBUL} zoom={11} scrollWheelZoom={false} zoomControl={false} attributionControl={false}>
          <BaseLayers />
          {pinned.map((c) => (
            <Marker
              key={c.id}
              position={[c.konum.lat, c.konum.lng]}
              title={`Şikayet ${c.id}, ${DURUM_ADI[c.durum]}: ${c.baslik}`}
              // Renk tek ipucu değil: iğnede durum yazısı da var. İçerik yalnızca sayı ve sabit metin.
              icon={divIcon({
                className: 'pin',
                html: `<span class="pin-label ${c.durum}">${c.id} · ${DURUM_ADI[c.durum]}</span>`,
                iconSize: [0, 0],
              })}
              eventHandlers={{
                click: () => onSelect(c.id),
                keypress: (event) => event.originalEvent.key === 'Enter' && onSelect(c.id),
              }}
            />
          ))}
          <Fit points={points} />
        </MapContainer>
      </div>
      {pinned.length === 0 && <p className="muted">Konumlu şikayet yok.</p>}
    </div>
  )
}
