# GözOl İstanbul

Görme engelli ve az gören kullanıcılar için sesli, kamera tabanlı yardım: kamerayı bir şeye tut, sesle sor, yapay zekâ Türkçe ve sesli anlatsın. Emin değilse tek tuşla bir gönüllüye görüntülü bağlan. İnternet yoksa telefon metni kendisi okur.

Tech Istanbul Yapay Zekâ Hackathonu, 12–13 Aralık 2026. Takım: Ezgi Alçiçek (kaptan), Batuhan Özdöl.

> **Hackathon kuralı:** Uygulama kodu etkinlik sırasında yazılır. Bu repoda başlangıçta yalnızca plan, adım promptları, belgeler ve boş klasör iskeleti vardır.

| Klasör | Ne | Durum |
|---|---|---|
| `plan/` | Spec (`PROJECT.md`), adım promptları (`prompts/`), durum (`status.js`, `STATUS.html`) | Hazır |
| `docs/` | Kurulum (`SETUP-EZGI.md`, `MAC-IOS.md`), demo (`DEMO.md`), değerlendirme, ana plan | Hazır |
| `app/` | Expo (React Native) iOS uygulaması | Etkinlikte yazılacak |
| `backend/` | FastAPI: `/describe`, `/calls`, `/volunteer/*` | Etkinlikte yazılacak |
| `volunteer-web/` | Gönüllü paneli (React + Vite) | Etkinlikte yazılacak |

## Nasıl ilerliyoruz
- `CLAUDE.md`: ajan kuralları. `plan/PROJECT.md`: spec (G/K maddeleri).
- Claude Code'da `/next` sıradaki adımı yapar, `step-checker` ajanı doğrular. Adımlar: 00 iskelet → 01–02 backend → 03 uygulama → 04 çağrı + panel → 05 görüşme → 06 çevrim dışı → 07 İETT → 08 demo → 99 son kontrol → M1 iPhone testi → 09 sesli sohbet (Faz 2).
- Durumu görmek için `plan/STATUS.html` dosyasını tarayıcıda aç.

## Gerekenler
- Mac: **macOS Tahoe 26.2+ ve Xcode 26.4+** (Expo SDK 58). iPhone'da **development build**; Expo Go çalışmaz.
- Hesaplar: Anthropic API, LiveKit Cloud, Render, Apple ID (ücretsiz Personal Team). Ayrıntı: [docs/SETUP-EZGI.md](docs/SETUP-EZGI.md).

## Mimari (hedef)
```
iPhone (Expo)  --foto+soru-->  FastAPI /describe --> Claude (haiku-5-5 | sonnet-5-5) --> {metin, guven, kritik_mi}
     |  "İnsana bağlan"            |  /calls  --> LiveKit token (oda gozol-<id>)
     +---- LiveKit (arka kamera) <-+--> Gönüllü paneli (web) /volunteer/calls + PIN
İnternet yok: cihaz üstü OCR (Apple Vision) + sesli okuma
```
