import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import {
  AttributionControl, Circle, CircleMarker, MapContainer, TileLayer, useMap, ZoomControl,
} from 'react-leaflet'
import type { Konum } from './api.ts'

export function BaseLayers() {
  return (
    <>
      {/* Leaflet'in varsayılan düğme adları İngilizce. */}
      <ZoomControl zoomInTitle="Yakınlaştır" zoomOutTitle="Uzaklaştır" />
      <AttributionControl prefix={false} />
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları'
      />
    </>
  )
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng])
  }, [map, lat, lng])
  return null
}

export default function CallerMap({ konum, label }: { konum: Konum | null; label: string }) {
  if (!konum) return <div className="map empty">Konum paylaşılmadı</div>
  const center: [number, number] = [konum.lat, konum.lng]
  return (
    <div className="map" role="group" aria-label={`${label} haritada`}>
      <MapContainer center={center} zoom={16} scrollWheelZoom={false} zoomControl={false} attributionControl={false}>
        <BaseLayers />
        {konum.dogruluk_m != null && (
          <Circle center={center} radius={konum.dogruluk_m} pathOptions={{ color: '#0A3FD6', weight: 1 }} />
        )}
        <CircleMarker center={center} radius={8}
          pathOptions={{ color: '#fff', weight: 3, fillColor: '#0A3FD6', fillOpacity: 1 }} />
        <Recenter lat={konum.lat} lng={konum.lng} />
      </MapContainer>
    </div>
  )
}
