> Hesaplar ve anahtarlar (Bölüm 1–3) ile Mac hazırlığı (Bölüm 4) birbirinden bağımsız yapılabilir.

# En kısa yol: telefonda dene (Render'sız, ~45 dk)

Gerekenler: Mac + Xcode, iPhone + kablo, Anthropic API anahtarı. LiveKit ve Render sonra eklenebilir (LiveKit anahtarı yoksa **İBB ARA** "servis henüz hazır değil" der).

1. Anthropic anahtarı al (aşağıda Bölüm 1).
2. Mac'te backend'i çalıştır:
   ```bash
   git clone https://github.com/ezgivo/ibb-gozol.git && cd ibb-gozol/backend
   python3 -m venv .venv && .venv/bin/pip install -r requirements.txt   # Python 3.12+
   cp .env.example .env      # ANTHROPIC_API_KEY ve DESK_PIN (en az 4 hane) yaz
   .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. Mac'in yerel IP'sini bul: `ipconfig getifaddr en0` (ör. 192.168.1.23). iPhone aynı Wi-Fi'da Safari'den `http://192.168.1.23:8000/health` açabilmeli.
4. Uygulamayı kur: [MAC-IOS.md](MAC-IOS.md); `app/.env` içinde `EXPO_PUBLIC_API_URL=http://192.168.1.23:8000`.
5. Masa ekranı: `cd desk-web && npm ci && npm run dev` → tarayıcıda http://localhost:5173, PIN ile gir.

Mac kapanınca backend de durur; kalıcı adres için aşağıdaki Render adımlarını yap.

---

# Senin yapman gerekenler (sabah, ~30–45 dk)

Sırayla git. Her anahtar sadece **Render panelinde** veya **backend/.env** dosyasında durur; uygulamaya veya repoya yazma.

## 1. Anthropic API anahtarı (5 dk)
1. https://console.anthropic.com → giriş → **Billing**: biraz kredi yükle (demo için 10–20 $ fazlasıyla yeter; Haiku 5.5 çok ucuz).
2. **API Keys → Create Key** → `gozol` adı ver → kopyala (`sk-ant-...`).
3. Bu değer `ANTHROPIC_API_KEY` olacak.

## 2. LiveKit Cloud (5 dk)
1. https://cloud.livekit.io → GitHub/Google ile kayıt → yeni proje: `gozol`.
2. **Settings → API Keys → Create key** →
   - `LIVEKIT_URL` (wss://gozol-xxxx.livekit.cloud)
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET` (bir kez gösterilir, hemen kaydet)
3. Ücretsiz katman demo için yeterli.

## 3. Render: backend + İBB destek masası (10 dk)
Plan adımı 01: Claude tarayıcıdan kurar, anahtarları sen yazarsın. Elle yapmak istersen:
1. https://render.com → GitHub ile giriş → Render'a `ezgivo/ibb-gozol` reposuna erişim izni ver.
2. **New → Blueprint** → repoyu seç (Render `main` dalını deploy eder) → `render.yaml` okunur, iki servis gelir: `gozol-api` ve `gozol-masa`. Sadece ücretsiz plan; provadan kalan servislere dokunma.
3. `gozol-api` için değerleri gir: `ANTHROPIC_API_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `DESK_PIN` (en az 4 hane; boşsa masa kapalıdır).
4. Deploy bitince backend adresini kopyala (ör. `https://<servis-adı>.onrender.com`) ve tarayıcıda `/health` aç: `{"ok":true,"ai_mock":false,"livekit_mock":false,"desk_enabled":true}` görmelisin.
5. `gozol-masa` için `VITE_API_URL` = backend adresi → **Manual Deploy**. Masa adresini aç, PIN ile gir.
6. `gozol-api`'de `CORS_ORIGINS` değerini masa adresine daralt.

PIN 5 dakikada 10 kez yanlış girilirse o adres 5 dakika engellenir.

> Ücretsiz Render 15 dk boşta kalınca uyur; ilk istek 30–50 sn sürer ve bellekteki şikayetler sıfırlanır. **Demodan önce `/health` adresini aç.**

## 4. Mac hazırlığı (bir kez, 15–30 dk)
- **Expo SDK 58 için Xcode 26.4 veya üstü şart** (Expo belgesi). Bu da **macOS Tahoe 26.2+** ister (Sonoma/Sequoia yetmez). Sırayla: Sistem Ayarları → Genel → Yazılım Güncelleme → macOS Tahoe'yu kur (en güncel sürümü) → App Store'dan en güncel **Xcode**. iPhone en az iOS 16.4 olmalı, sonra bir kez aç (bileşenleri kursun). Terminal: `xcode-select --install`
- Homebrew yoksa: https://brew.sh → `brew install node watchman cocoapods`
- Node 20+ olmalı: `node -v`
- Mac Sonoma/Sequoia'daysa ve Tahoe'ya geçemiyorsan: Batuhan'ın Mac'i yedek. (EAS bulut derlemesi ücretli Apple hesabı ister; önce sor.)
- Intel Mac'te ilk iPhone derlemesi 20–40 dk sürebilir; etkinlikten önce Xcode'u bir kez aç ve bileşenleri kur.
- Xcode → Settings → Accounts → **+** → Apple ID ile giriş → listede **"(Personal Team)"** yazanı kullan (şirket ekiplerini değil).

## 5. iPhone hazırlığı
- Kablo hazır. Telefonda: Ayarlar → Gizlilik ve Güvenlik → **Geliştirici Modu** aç (yeniden başlatır).
- Kurulum ve çalıştırma: [MAC-IOS.md](MAC-IOS.md)

## Kontrol listesi
- [ ] `/health` → ai_mock:false, livekit_mock:false, desk_enabled:true
- [ ] Masa ekranı açılıyor, PIN çalışıyor, örnek şikayetler görünüyor
- [ ] iPhone: YARDIM İSTE → sesli betimleme + devam sorusu
- [ ] Şikayet oluştur → masada görünüyor → onaylanıyor
- [ ] İBB ARA → masada uyarı → kabul → görüntü, ses ve haritada konum
