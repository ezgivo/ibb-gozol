> Bu adımlar uygulama kodu etkinlikte (plan/prompts/ 00–08) yazıldıktan sonra geçerlidir. Hesap ve anahtarlar (Bölüm 1–3) ile Mac hazırlığı (Bölüm 4) şimdiden yapılabilir.

# En kısa yol: telefonda dene (Render'sız, ~45 dk)

Gerekenler: Mac + Xcode, iPhone + kablo, Anthropic API anahtarı. LiveKit ve Render sonra eklenebilir (anahtar yoksa "İnsana bağlan" sahte modda kalır).

1. Anthropic anahtarı al (aşağıda Bölüm 1).
2. Mac'te backend'i çalıştır:
   ```bash
   git clone https://github.com/ezgivo/ibb-gozol.git && cd ibb-gozol/backend
   python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
   cp .env.example .env      # .env içine ANTHROPIC_API_KEY=sk-ant-... yaz
   .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. Mac'in yerel IP'sini bul: `ipconfig getifaddr en0` (ör. 192.168.1.23). iPhone aynı Wi-Fi'da Safari'den `http://192.168.1.23:8000/health` açılmalı.
4. Uygulamayı kur: [MAC-IOS.md](MAC-IOS.md) adımları; `app/.env` içinde `EXPO_PUBLIC_API_URL=http://192.168.1.23:8000`.
5. Telefonda: kamerayı bir yazıya tut, "Burada ne yazıyor?" de.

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

## 3. Render: backend + gönüllü paneli (10 dk)
1. https://render.com → GitHub ile giriş → Render'a `ezgivo/ibb-gozol` reposuna erişim izni ver (private repo).
2. **New → Blueprint** → repoyu seç (Render `main` dalını deploy eder; değişiklikler PR ile main'e girmeli) → `render.yaml` okunur, iki servis gelir: `gozol-backend` ve `gozol-gonullu`.
3. `gozol-backend` için değerleri gir: `ANTHROPIC_API_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `VOLUNTEER_PIN` (en az 4 hane, ör. ekipçe bildiğiniz bir sayı).
4. Deploy bitince backend adresini kopyala (ör. `https://gozol-backend.onrender.com`) ve tarayıcıda `/health` aç: `{"ok":true,"ai_mock":false,"livekit_mock":false}` görmelisin.
5. `gozol-gonullu` için `VITE_API_URL` = backend adresi → **Manual Deploy**. Panel adresini aç, PIN ile gir.
6. İstersen backend'de `CORS_ORIGINS`'i panel adresine daralt.

> Ücretsiz Render 15 dk boşta kalınca uyur; ilk istek 30–50 sn sürer. **Demodan 2 dk önce `/health` adresini aç.** Railway tercih edersen aynı ortam değişkenleri yeterli (start: `uvicorn main:app --host 0.0.0.0 --port $PORT`, root: `backend`).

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

## 6. İsteğe bağlı
- **İBB verisi (gerçek İETT):** Mac'te `cd backend && .venv/bin/python iett_fetch.py` → `backend/data/duraklar_iett.csv` oluşur (birkaç dakika). Dosyayı commit + push et; Render yeniden kurunca backend gerçek veriyi kullanır. Dosya yoksa `duraklar_ornek.csv` (**uydurma**) kullanılır. Hat ekleme sadece yanıtta "durak/tabela" bağlamı varsa yapılır.
  - Kaynak: İETT Web Servis Kullanım Dokümanı v1.5 (GetHat_json + DurakDetay_GYY). WSDL: https://api.ibb.gov.tr/iett/UlasimAnaVeri/HatDurakGuzergah.asmx?wsdl
  - Hata alırsan önce `--limit 5` ile dene; çıktıyı bana gönder.
  - 11 Aralık'ta servis Ezgi'nin Mac'inden zaman aşımına düştü; bulut ortamından da erişilemiyor (bağlantı sıfırlanıyor). Etkinlik ağında tekrar dene; olmazsa örnek veriyle devam et ve demoda "hatlar" iddiası yapma.
- **Çevrim dışı arama numarası:** `app/.env` içinde `EXPO_PUBLIC_FALLBACK_PHONE` (demoda Batuhan'ın numarası ayarlı: uygulama elindeki telefonda çalıştığı için kendi numaranı ararsan meşgul/sesli mesaja düşer; 153 gerçek hattır).

## Kontrol listesi
- [ ] `/health` → ai_mock:false, livekit_mock:false
- [ ] Panel açılıyor, PIN çalışıyor
- [ ] iPhone'a kurulum yapıldı, durak tabelası sorusu sesli yanıtlandı
- [ ] "İnsana bağlan" → panelde çağrı → görüntü geldi
- [ ] Uçak modunda metin okuma çalıştı
