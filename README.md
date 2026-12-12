# GözOl İstanbul

Görme engelli ve az gören kullanıcılar için sesli, kamera tabanlı yardım. Ana ekranda iki büyük buton var:
- **YARDIM İSTE:** yapay zekâ kameranın gördüğünü Türkçe anlatır, devam sorusu sorar ve sesli sohbeti sürdürür. Oradan **ŞİKAYET OLUŞTUR** ile kısa özet + onay sonrası fotoğraf ve konum İBB destek masasına gider.
- **İBB ARA:** İBB destek masasına görüntülü bağlanır; görevli arayanın konumunu haritada görür.

İBB destek masası (`desk-web/`): PIN ile giriş, gelen şikayetleri düzenleme / onaylama / reddetme, görüntülü aramayı kabul etme. Onay gerçek bir İBB sistemine gitmez (mock).

Tech Istanbul Yapay Zekâ Hackathonu, 12–13 Aralık 2026. Takım: Ezgi Alçiçek (kaptan), Batuhan Özdöl.

> **Hackathon kuralı:** Uygulama kodu etkinlik sırasında yazılır. Bu repoda başlangıçta yalnızca plan, adım promptları, belgeler ve boş klasör iskeleti vardır.

| Klasör | Ne |
|---|---|
| `app/` | Expo (React Native) iOS uygulaması |
| `backend/` | FastAPI: `/assist`, `/complaints`, `/calls`, `/desk/*`, `/health` |
| `desk-web/` | İBB destek masası ekranı (React + Vite) |
| `docs/` | Kurulum (`SETUP-EZGI.md`, `MAC-IOS.md`), demo (`DEMO.md`), erişilebilirlik testleri, değerlendirme, ilk plan |
| `plan/` | Spec (`PROJECT.md`), adım promptları (`prompts/`), durum (`status.js`, `plan.html`) |

## Çalıştır ve kontrol et
```bash
scripts/check.sh all                 # backend + masa + uygulama kontrolleri
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/uvicorn main:app --reload
cd desk-web && npm ci && npm run dev # .env.example -> .env; backend'de DESK_PIN gerekli
```
Telefona kurulum: [docs/MAC-IOS.md](docs/MAC-IOS.md). Anahtar yoksa backend mock modda çalışır.

## Nasıl ilerliyoruz
- Plan: `plan/plan.html` dosyasını tarayıcıda aç (adımlar, kim yapar, sıradaki adım).
- Claude Code'da `/next` yaz: adımları sırayla kendisi yapar, her adımı `step-checker` doğrular; sadece senin girdin gereken yerde durur (01 Render anahtarları, M1 iPhone testi).
- Ekran maketi: https://claude.ai/artifact/8Ey8Qab49UDWjgg51eqpqc

## Mimari
```
iPhone (Expo) --foto+soru--> FastAPI /assist (oturum bellekte) --> Claude haiku-5-5 (zor/kritik ise sonnet-5-5)
     | ŞİKAYET OLUŞTUR --> /complaints/draft (Sonnet özet + kareler) --> onay --> /complaints (+ konum)
     |                                             desk-web <--> /desk/complaints (X-Desk-Pin)
     | İBB ARA --> /calls (LiveKit token + konum) <--> desk-web /desk/calls: görüntü + Leaflet harita
```
Her şey tek sunucunun belleğinde durur (yeniden başlatınca sıfırlanır, örnek şikayetler geri yüklenir); fotoğraflar diske yazılmaz. Anahtarlar yalnızca backend'de.

## Gerekenler
- Mac: **macOS Tahoe 26.2+ ve Xcode 26.4+** (Expo SDK 58). iPhone'da **development build**; Expo Go çalışmaz.
- Hesaplar: Anthropic API, LiveKit Cloud, Render, Apple ID (ücretsiz Personal Team). Ayrıntı: [docs/SETUP-EZGI.md](docs/SETUP-EZGI.md).
