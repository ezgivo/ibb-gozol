import { useCallback, useEffect, useState } from 'react'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')
const PIN_KEY = 'gozol-desk-pin'

export const KATEGORILER = [
  'Yol ve kaldırım', 'Aydınlatma', 'Engelli erişimi', 'Temizlik', 'Park ve yeşil alan', 'Toplu taşıma', 'Diğer',
] as const
export const EKIPLER = [
  'Yol Bakım', 'Park ve Bahçeler', 'Aydınlatma', 'Zabıta', 'Temizlik', 'İETT', 'Engelli Hizmetleri',
] as const

export type Durum = 'bekliyor' | 'onaylandi' | 'reddedildi'
export const DURUM_ADI: Record<Durum, string> = {
  bekliyor: 'Yeni',
  onaylandi: 'Onaylandı',
  reddedildi: 'Reddedildi',
}
export type Konum = { lat: number; lng: number; dogruluk_m: number | null; adres?: string | null; zaman?: string }
export type Complaint = {
  id: number
  created_at: string
  durum: Durum
  baslik: string
  kategori: (typeof KATEGORILER)[number]
  ozet: string
  aciklama: string
  ekip: (typeof EKIPLER)[number]
  konum: Konum | null
  ornek: boolean
  foto_sayisi: number
}
export type DeskCall = {
  id: string
  durum: 'bekliyor' | 'baglandi' | 'bitti'
  created_at: string
  konum: Konum | null
  son_ai_metni: string | null
}
export type CallToken = { room: string; token: string; livekit_url: string; mock: boolean }
export type Health = { ai_mock: boolean; livekit_mock: boolean }

export const getPin = () => sessionStorage.getItem(PIN_KEY) ?? ''
export const setPin = (pin: string) => sessionStorage.setItem(PIN_KEY, pin)
export const clearPin = () => sessionStorage.removeItem(PIN_KEY)

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request(path: string, method: string, body?: unknown): Promise<Response> {
  let response: Response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        // Başlık yalnızca Latin-1 taşır; diğer karakterler yanlış PIN sayılır.
        'X-Desk-Pin': getPin().replace(/[^\x20-\x7e]/g, '?'),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Render ücretsiz planda ilk istek sunucuyu uyandırır, uzun sürebilir.
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new ApiError('Sunucuya ulaşılamıyor. İnternet bağlantısını ve sunucuyu kontrol edin.', 0)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(data?.mesaj ?? `Sunucu hatası (${response.status}).`, response.status)
  }
  return response
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return (await request(path, method, body)).json() as Promise<T>
}

export async function apiBlob(path: string): Promise<Blob> {
  return (await request(path, 'GET')).blob()
}

export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Beklenmeyen bir hata oluştu.')

/** path'i 3 saniyede bir yeniler; refresh() yoldaki eski yanıtı atıp hemen yeniden ister. */
export function usePoll<T>(path: string, onUnauthorized: () => void) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let stopped = false
    let timer: number | undefined
    const load = async () => {
      try {
        const next = await api<T>(path)
        if (stopped) return
        setData(next)
        setError('')
      } catch (e) {
        if (stopped) return
        if (e instanceof ApiError && e.status === 401) return onUnauthorized()
        setError(errorText(e))
      }
      timer = window.setTimeout(load, 3000)
    }
    void load()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [path, tick, onUnauthorized])

  const refresh = useCallback(() => setTick((t) => t + 1), [])
  return { data, error, refresh }
}

let audio: AudioContext | undefined

/** Tarayıcı sesi ancak bir kullanıcı hareketinden sonra açar. */
export function unlockSound() {
  audio ??= new AudioContext()
  void audio.resume()
}

export function beep() {
  if (audio?.state !== 'running') return
  for (const start of [0, 0.25]) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = 880
    gain.gain.value = 0.15
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(audio.currentTime + start)
    oscillator.stop(audio.currentTime + start + 0.15)
  }
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
