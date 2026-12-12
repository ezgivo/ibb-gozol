# GözOl İstanbul

Görme engelli ve az gören kullanıcılar için sesli, kamera tabanlı yardım. Ana ekranda iki büyük buton var: **YARDIM İSTE** yapay zekâyla Türkçe sesli sohbet açar (gördüğünü anlatır, soruları yanıtlar, gerekirse İBB'ye şikayet oluşturur); **İBB ARA** İBB destek masasına görüntülü bağlar, görevli arayanın konumunu haritada görür.

Tech Istanbul Yapay Zekâ Hackathonu, 12–13 Aralık 2026. Takım: Ezgi Alçiçek (kaptan), Batuhan Özdöl.

> **Hackathon kuralı:** Uygulama kodu etkinlik sırasında yazılır. Bu repoda başlangıçta yalnızca plan, adım promptları, belgeler ve boş klasör iskeleti vardır.

| Klasör | Ne | Durum |
|---|---|---|
| `plan/` | Spec (`PROJECT.md`), adım promptları (`prompts/`), durum (`status.js`, `plan.html`) | Hazır |
| `docs/` | Kurulum (`SETUP-EZGI.md`, `MAC-IOS.md`), demo (`DEMO.md`), değerlendirme, ilk plan | Hazır (adım 10'da güncellenir) |
| `app/` | Expo (React Native) iOS uygulaması | Etkinlikte yazılacak |
| `backend/` | FastAPI: `/assist`, `/complaints`, `/calls`, `/desk/*` | Etkinlikte yazılacak |
| `desk-web/` | İBB destek masası ekranı (React + Vite) | Etkinlikte yazılacak |

## Nasıl ilerliyoruz
- Plan: `plan/plan.html` dosyasını tarayıcıda aç (adımlar, kim yapar, sıradaki adım).
- Claude Code'da `/next` yaz: adımları sırayla kendisi yapar, her adımı `step-checker` doğrular; sadece senin girdin gereken yerde durur (01 Render anahtarları, M1 iPhone testi).
- Ekran maketi: https://claude.ai/artifact/8Ey8Qab49UDWjgg51eqpqc

## Mimari
```
iPhone (Expo) --foto+soru--> FastAPI /assist (oturum bellekte) --> Claude haiku-5-5 (zor ise sonnet-5-5)
     | ŞİKAYET OLUŞTUR --> /complaints (Sonnet özet + kareler + konum) --> masa: düzenle / onayla / reddet
     | İBB ARA --> /calls (LiveKit token + konum) <--> desk-web: görüntü + Leaflet harita
```

## Gerekenler
- Mac: **macOS Tahoe 26.2+ ve Xcode 26.4+** (Expo SDK 58). iPhone'da **development build**; Expo Go çalışmaz.
- Hesaplar: Anthropic API, LiveKit Cloud, Render, Apple ID (ücretsiz Personal Team). Ayrıntı: [docs/SETUP-EZGI.md](docs/SETUP-EZGI.md).
