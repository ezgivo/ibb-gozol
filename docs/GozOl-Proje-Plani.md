# GözOl İstanbul – Final Proje Planı

> **Bu dosya ne için?** Claude Project'e "Proje bilgisi" olarak yüklenecek ana kaynak. Kodu Claude Code yazacak; bu dosya hem Project içindeki sohbetlere hem de Claude Code'a bağlam verir. Repo kökünde `CLAUDE.md` olarak da kullanılabilir (bkz. Bölüm 10).

**Etkinlik:** Tech Istanbul – Şehrin Geleceğini Kodla: Yapay Zekâ Hackathonu
**Tarih / Yer:** 12–13 Aralık 2026, Tech Istanbul Kayışdağı (fiziksel katılım zorunlu)
**Takım:** GözOl — Ezgi Alçiçek (kaptan), Batuhan Özdöl
**Temalar:** Dijital Erişilebilirlik ve Kapsayıcı Teknolojiler (ana), Yerel ve Çevrim dışı Zekâ, Yapay Zekâ Altyapıları ve Verimlilik (yan)

---

## ⚠️ Kurallar – önce bunları oku

- **Kod hackathon sırasında yazılmalı.** Şartnameye göre daha önce yazılmış proje kabul edilmiyor. Etkinlikten önce sadece **plan, prompt, tasarım ve araştırma** hazırlanır; repo 12 Aralık'ta açılır.
- **Yapay zekâ araçlarının kullanımı:** Sitedeki SSS'de "Kodlama ve fikir aşamasında yapay zekâ araçlarını kullanabilir miyim?" sorusu var. **Cevabını etkinlikten önce kontrol et.** Gerekirse açılışta organizasyona sor.
- Sunum dosyaları 13 Aralık **12:00–12:30** arasında teslim ediliyor.

---

## 1. Tek cümlede proje

Görme engelli ve az gören vatandaşlar telefon kamerasını bir şeye tutup soru sorar; **bulut yapay zekâ** anında Türkçe sesli betimleme yapar, internet yoksa telefon **hafif yedek** moda geçer, yapay zekâ emin değilse kullanıcı tek tuşla bir **İBB çalışanına veya gönüllüye görüntülü** bağlanır.

## 2. Problem ve etki (sunum için özet)

- **Kullanıcı:** İstanbul'daki görme engelli ve az gören vatandaşlar, görme kaybı yaşayan yaşlılar.
- **Sorun:** Tabela, durak ekranı, ilaç kutusu, fatura, resmi belge gibi görsel bilgilere bağımsız erişememek; şehirde güvenle yön bulamamak.
- **Bugünkü çözümler:** Aile/refakatçi, yoldan geçenler, Beyaz Masa 153 (sesli, görüntüsüz), Be My Eyes gibi global uygulamalar.
- **Eksikleri:** İBB verileriyle bağlantısız, Türkçe gönüllü az, kamu güvencesi yok.
- **Etki:** Tahminen 100.000–1.000.000 kişi. TÜİK Özürlüler Araştırması'nda görme engelli oranı ~%0,6 → İstanbul'un ~15,7 milyon nüfusunda ~95.000 kişi; az görenler ve yaşlılarla birkaç yüz bine çıkar. *(Sunumdan önce kaynağı tekrar doğrula.)*

## 3. Mimari karar: Önce bulut, internet yoksa hafif yedek

Telefonda büyük model çalıştırmak yavaş, pil tüketen ve küçük modellerde Türkçe için hatalı bir deneyim olur. Bulut modelleri çok daha kaliteli. Eski telefon desteği MVP kapsamında değil (yol haritasında). Bu yüzden:

| Katman | Ne zaman | Ne yapar |
|---|---|---|
| **1. Bulut (normal)** | İnternet var | Görüntü + soru sunucuya gider, güçlü görüntü-dil modeli Türkçe betimler |
| **2. Hafif yedek (en kötü durum)** | İnternet yok / çok zayıf | Telefonda sadece metin okuma (OCR) + sesli okuma |
| **3. İnsan** | Model emin değil, kritik konu veya kullanıcı istedi | Çalışan/gönüllüye görüntülü bağlantı; internet yoksa normal telefon araması |

**Model yönlendirici (maliyet + hız):** Basit sorular (metin oku, renk, para) ucuz/hızlı modele; karmaşık sahne soruları güçlü modele. Her yanıtta güven seviyesi döner. Bu kısım "Yapay Zekâ Altyapıları ve Verimlilik" temasına dokunur.

**Kritik konu kuralı:** İlaç, para, trafik/karşıdan karşıya geçme → model yanıt verse bile "emin değilim / insana bağlanmak ister misiniz?" önerisi + uyarı.

## 4. Hackathon MVP kapsamı (30 saatte yapılacaklar)

**Hedef:** iOS uygulaması Mac + Xcode + **ücretsiz Apple ID** ile ekibin iPhone'larına kurulu ve çalışır olacak; demo bu telefonlardan yapılacak. App Store'a yükleme hackathon sonrasına (bkz. Bölüm 14).

### Mutlaka (demo bunlarsız olmaz)
1. **Sesli, VoiceOver uyumlu iOS uygulaması:** Büyük tek buton, kamera açılır, soru sesle sorulur.
2. **Bulut betimleme:** Fotoğraf + soru → backend → görüntü-dil modeli → Türkçe yanıt → sesli okuma.
3. **Güven seviyesi ve kritik konu kuralı:** Yanıtla birlikte "eminim / emin değilim" bilgisi; düşükse insana devretme önerisi.
4. **İnsana görüntülü bağlanma:** Kullanıcı "insana bağlan" der → gönüllü panelinde çağrı düşer → görüntülü görüşme başlar.
5. **Gönüllü/çalışan paneli (basit web sayfası):** Gelen çağrıyı kabul et, görüntüyü gör, konuş.

### Olursa çok iyi
6. **Çevrim dışı yedek:** İnternet yokken telefonda OCR (Apple Vision / ML Kit tabanlı bir Expo modülü) + sesli okuma.
7. **İBB verisiyle bağlam:** Durak tabelası okunduğunda İBB Açık Veri'den hat bilgisini ekleme ("Bu durak 15F ve 14M hatlarına hizmet veriyor").
8. **Model yönlendirici:** Basit/karmaşık soruya göre model seçimi + maliyet/süre ölçümü ekranı.

### Kapsam dışı (sunumda "yol haritası" olarak anlat)
- Android sürümü (aynı kodla sonradan), eski telefon desteği, gönüllü kimlik doğrulama sistemi, şikâyet akışı, Beyaz Masa entegrasyonu, yüz bulanıklaştırma, gerçek kullanıcı testleri.

## 5. Teknoloji yığını

> **Expo (React Native)** seçildi: tek kodla iOS (sonra Android). Hackathonda derleme **Mac'te yerel** yapılır (`npx expo run:ios --device`) ve uygulama ücretsiz Apple ID'nin "Personal Team"i ile kabloyla iPhone'a kurulur. Sonradan App Store'a çıkarken aynı kod **EAS Build/Submit** ile yüklenir.

| Parça | Seçim | Not |
|---|---|---|
| Kullanıcı uygulaması | Expo (React Native) + TypeScript, Expo Router | Expo Go yetmez; ses tanıma ve görüntülü görüşme için **development build** gerekir |
| Kamera | `expo-camera` | Info.plist: `NSCameraUsageDescription` (Türkçe açıklama) |
| Ses | Ses tanıma: `expo-speech-recognition` (`tr-TR`); sesli okuma: `expo-speech` | Info.plist: `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription` |
| Erişilebilirlik | `accessibilityLabel`, `accessibilityHint`, VoiceOver testleri | Büyük dokunma alanları, yüksek kontrast |
| Gönüllü paneli | Basit web sayfası (React + Vite) | Gönüllüler bilgisayardan kullanır |
| Backend | Python + FastAPI | `/describe`, `/call` uç noktaları |
| Görüntü-dil modeli | Claude API (`claude-haiku-5-5` basit, `claude-sonnet-5-5` karmaşık) | Türkçe sistem promptu, JSON yanıt: `{metin, guven, kritik_mi}` |
| Görüntülü görüşme | LiveKit (React Native SDK + web SDK) | Sinyal sunucusu yazmakla vakit kaybetme; Expo config plugin'i var |
| Veri | İBB Açık Veri Portalı (İETT durak/hat) | Etkinlikten önce hangi veri setinin indirilebilir olduğunu kontrol et |
| Çevrim dışı OCR | Apple Vision tabanlı Expo modülü | Sadece yedek mod, "olursa iyi" |
| Derleme / kurulum | Mac + Xcode, `npx expo run:ios --device`, ücretsiz Apple ID (Personal Team) | Kurulum 7 gün geçerli; demo telefonlarına etkinlik sırasında kurulur |
| Backend yayını | Render / Railway (HTTPS) | Telefon etkinlik Wi-Fi'ı veya mobil veriyle canlı backend'e bağlanmalı |

**Gizli anahtarlar:** API anahtarları sadece backend'de, `.env` içinde. Repoya girmez.

## 6. Klasör yapısı

```
gozol/
├── CLAUDE.md              # Claude Code için kısa kurallar (Bölüm 10)
├── README.md              # Kurulum + demo linkleri
├── app/                   # Expo iOS uygulaması
│   ├── app.json           # bundle ID, izin açıklamaları, ikon
│   ├── eas.json           # (sonra) App Store build/submit profilleri
│   └── src/
│       ├── app/index.tsx         # Tek büyük buton, kamera, sesli soru
│       ├── app/call.tsx          # Görüntülü görüşme ekranı
│       ├── lib/speech.ts         # STT + TTS yardımcıları
│       ├── lib/api.ts            # Backend çağrıları
│       └── lib/offline.ts        # Çevrim dışı OCR yedek modu
├── volunteer-web/         # Gönüllü/çalışan paneli (web)
├── backend/
│   ├── main.py            # FastAPI
│   ├── describe.py        # Model çağrısı + yönlendirici + güven
│   ├── prompts.py         # Türkçe sistem promptları
│   ├── calls.py           # Görüntülü görüşme odası oluşturma
│   └── ibb_data.py        # Durak/hat verisi
├── store/                 # (sonra) App Store metinleri, gizlilik politikası
└── demo/                  # Demo için test fotoğrafları (durak, ilaç kutusu, belge)
```

## 7. Zaman planı (etkinlik akışına göre)

| Zaman | Ezgi | Batuhan |
|---|---|---|
| **12 Ara 10:10–10:30** | Mentörlerle tanış | Repo + Expo projesi + backend iskeleti |
| **10:30–13:00** | Faz 1: Uygulama ekranı, büyük buton, kamera, sesli soru; **ilk kurulumu iPhone'a erken yap** (imza sorunları erken çıksın) | Faz 1: FastAPI + `/describe` + model çağrısı; backend'i canlıya al |
| **14:00–18:30** | Faz 2: Uçtan uca betimleme, sesli yanıt, VoiceOver testi | Faz 2: Güven seviyesi, kritik konu kuralı, model yönlendirici |
| **20:00–00:00** | Faz 3: Görüntülü görüşme ekranı (uygulama) | Faz 3: LiveKit oda + gönüllü web paneli |
| **13 Ara 00:00–04:00** | Faz 4: Çevrim dışı yedek / cila, ikon | Faz 4: İBB durak verisi |
| **04:00–08:30** | Kısa uyku 😴, demo fotoğrafları | Hata düzeltme; **final sürümü iki iPhone'a da kur** |
| **09:00–12:00** | Sunum + yedek demo videosu | Demo provası (kurulu uygulamayla, etkinlik internetinde) |
| **12:00–12:30** | Sunum teslimi ve deneme | |

**Kurallar:**
- Her faz sonunda çalışan bir sürüm olmalı. 00:00'da görüntülü görüşme çalışmıyorsa bırak; demo bozulmasın.
- Demo sürümünde **yarım özellik olmamalı.** Çalışmayan buton varsa gizle.

## 8. Claude Code için faz faz promptlar

> Her fazı ayrı bir Claude Code oturumunda veya sırayla ver. Her prompttan sonra çalıştır, test et, commit at.

> Yapay zekâ kuralı: Organizasyon, yapay zekânın asistan olarak kullanılmasına izin veriyor ama projenin büyük kısmının ona yazdırılmasını değil, sizin yönlendirmenizi bekliyor. Promptları bölüm bölüm verin, çıkan kodu okuyun, kararları siz verin, gerektiğinde elle düzeltin. Sunumda "Claude Code'u asistan olarak kullandık" deyin.

**Faz 0 – Kurulum**
> `gozol` adında bir monorepo kur: `app/` (Expo + TypeScript + Expo Router), `volunteer-web/` (React + Vite) ve `backend/` (Python FastAPI). `app.json`'da bundle ID `<BUNDLE_ID>`, Türkçe kamera/mikrofon/ses tanıma izin açıklamaları olsun. `.env.example` oluştur, gerçek anahtar koyma. README'ye Mac'te `npx expo prebuild` ve `npx expo run:ios --device` ile ücretsiz Apple ID (Personal Team) kullanarak iPhone'a kurulum adımlarını yaz.

**Faz 1 – Uçtan uca betimleme**
> Ana ekranda ekranın büyük kısmını kaplayan tek bir buton olsun ("Sor"). Basınca arka kamera açılsın (`expo-camera`), kullanıcı Türkçe sorusunu sesle sorsun (`expo-speech-recognition`, tr-TR), fotoğraf çekilsin ve backend'deki `POST /describe` uç noktasına gönderilsin. Backend, Claude API ile görüntüyü Türkçe betimlesin; uygulama yanıtı `expo-speech` ile sesli okusun. Tüm öğelerde `accessibilityLabel` ve `accessibilityHint` olsun, VoiceOver ile baştan sona kullanılabilsin.

**Faz 2 – Güven ve yönlendirici**
> `/describe` yanıtını JSON yap: `{metin, guven: "yuksek"|"dusuk", kritik_mi: bool, model}`. Sistem promptu modelden emin olmadığında bunu açıkça söylemesini istesin. İlaç, para, trafik konuları `kritik_mi=true` olsun. Güven düşük veya kritik ise kullanıcıya sesli olarak "İnsana bağlanmak ister misiniz?" diye sor. Basit soruları (metin okuma, renk, para) `claude-haiku-5-5`'e, diğerlerini `claude-sonnet-5-5`'e yönlendir; her çağrının süresini ve modelini logla.

**Faz 3 – İnsana bağlanma**
> Kullanıcı "insana bağlan" deyince backend bir LiveKit odası ve iki token oluştursun. Uygulamada `call.tsx` ekranı LiveKit React Native SDK ile arka kamerayı yayınlasın. `volunteer-web` sayfasında bekleyen çağrılar listelensin, gönüllü "Kabul et" deyince görüntülü bağlansın. Uygulamada tek tuşla görüşmeyi bitirme olsun.

**Faz 4a – Çevrim dışı yedek**
> İnternet yoksa (`@react-native-community/netinfo` + zaman aşımı) uygulama sesli olarak "Çevrim dışı moddasınız, sadece metin okuyabilirim" desin ve cihaz üstü OCR ile fotoğraftaki metni okuyup sesli okusun.

**Faz 5 – Demo hazırlığı**
> Uygulamayı demoya hazırla: ikon ve açılış ekranını ayarla, çalışmayan veya yarım kalan özellikleri gizle, backend erişilemezse kullanıcıya sesli ve anlaşılır bir hata mesajı ver, Release yapılandırmasıyla iPhone'a kurulum komutunu ver.

**Faz 4b – İBB verisi**
> `backend/ibb_data.py`: İBB Açık Veri'den indirilmiş durak/hat CSV'sini yükle. Betimlemede bir durak adı veya kodu geçiyorsa o durağa uğrayan hatları yanıta ekle.

## 9. Riskler ve önlemler (jüri soracak)

| Risk | Önlem |
|---|---|
| Yanlış betimleme | Güven seviyesi sesli söylenir; düşük güvende ve kritik konularda insana devretme; trafikte "sadece yapay zekâya güvenmeyin" uyarısı |
| KVKK – görüntü telefondan çıkıyor | Görüntü işlendikten sonra silinir, saklanmaz; üretimde sunucu İBB altyapısında; insana bağlanmada yüz/belge bulanıklaştırma (yol haritası); kayıt sadece açık rızayla |
| Kötüye kullanım (gönüllü) | Kimliği doğrulanmış gönüllüler, tek tuşla bitirme + şikâyet, şikâyetler İBB yetkilisine |
| Zayıf internet | Bulut önce, internet yoksa hafif yedek, en son normal telefon araması |
| Maliyet | Model yönlendirici; basit sorular ucuz modelde |
| Etkinlik interneti zayıf | Telefonda mobil veri yedeği; yedek demo videosu |

## 10. Repo kökü için `CLAUDE.md` (kısa kurallar)

```markdown
# GözOl – Claude Code kuralları
- Proje: Görme engelliler için sesli, kamera tabanlı yardım iOS uygulaması (Expo/React Native) + gönüllü web paneli + FastAPI backend.
- Detaylı plan: docs/GozOl-Proje-Plani.md
- Erişilebilirlik birinci öncelik: her etkileşim sesle yapılabilmeli, tüm öğelerde accessibilityLabel, büyük dokunma alanları, yüksek kontrast, VoiceOver ile test.
- Sonradan App Store'a gidecek: yarım özellik bırakma, çökmeye karşı hata yakalama ekle, izin açıklamaları Türkçe ve net olsun.
- Kullanıcıya dönen tüm metinler Türkçe.
- API anahtarları sadece backend/.env içinde; frontend'e veya repoya asla koyma.
- Görüntüleri diske kaydetme; işle ve bellekten at.
- Her fazdan sonra çalışan bir sürüm bırak; büyük refactor yapma.
- Hackathon: hız > mükemmellik. Basit çözümü seç, gereksiz bağımlılık ekleme.
```

## 11. Demo senaryosu (3 dakika)

1. **Problem (30 sn):** "Görme engelli bir İstanbullu durağa geldi; hangi otobüsün geldiğini bilmiyor."
2. **Bulut betimleme (45 sn):** Durak tabelası fotoğrafı → "Bu Kadıköy durağı, 14M ve 15F hatları geçiyor."
3. **Güven + kritik konu (30 sn):** İlaç kutusu → model okuyor ama "İlaç konusunda insana bağlanmak ister misiniz?" diyor.
4. **İnsana bağlanma (45 sn):** Ezgi kullanıcı, Batuhan gönüllü panelinde; canlı görüntülü görüşme.
5. **Çevrim dışı (30 sn):** Uçak modu → metin okuma hâlâ çalışıyor.
6. **Kapanış (15 sn):** "Gerçek bir iOS uygulaması; App Store'a çıkmaya hazır" + yol haritası.

**Yedek:** Canlı demo bozulursa önceden çekilmiş demo videosu.

## 12. Sunum taslağı (değerlendirme kriterlerine göre)

1. Problem ve etkilenen kişi sayısı → *Sosyal fayda*
2. Bugünkü çözümler ve farkımız → *İnovasyon*
3. Canlı demo → *Sunum, kullanıcı deneyimi*
4. Mimari: önce bulut, hafif yedek, insan → *Yapay zekâ çözümleri, teknik uyumluluk*
5. Riskler ve KVKK → *Uygulanabilirlik*
6. İBB'ye entegrasyon ve yol haritası (Beyaz Masa, gönüllü ağı, Android sürümü) → *Uygulanabilirlik, sürdürülebilirlik*
7. Ekip

## 13. Etkinlikten önce yapılacaklar (kod yok!)

- [x] Yapay zekâ aracı kuralı kontrol edildi (asistan olarak serbest, çoğunluğu YZ'ye yazdırılmamalı)
- [x] Developer hesabı kararı: hackathonda ücretsiz Apple ID, App Store sonra
- [ ] Mac'te Xcode güncel, iPhone'larda **Geliştirici Modu** açık (Ayarlar → Gizlilik ve Güvenlik → Geliştirici Modu)
- [ ] Ücretsiz Apple ID ile Xcode'a giriş yap (Xcode → Settings → Accounts); şirket ekiplerini değil **Personal Team**'i seç
- [ ] Mac'te Node, Watchman, CocoaPods kurulu; Lightning/USB-C kablolar çantada
- [ ] Claude API anahtarı ve kredi hazır
- [ ] LiveKit hesabı aç, ücretsiz katmanı kontrol et
- [ ] İBB Açık Veri'de İETT durak/hat veri setini bul ve indir
- [ ] Demo için fotoğraflar çek: durak tabelası, ilaç kutusu, fatura, menü
- [ ] TÜİK oranını kaynağıyla doğrula
- [ ] iPhone'da VoiceOver nasıl açılır ve kullanılır, öğren (erişilebilirlik testi için)
- [ ] Bu dosyayı Claude Project'e yükle, Faz promptlarını gözden geçir

## 14. iPhone'a kurulum ve App Store (sonra)

### Hackathonda: Ücretsiz Apple ID ile kurulum
- Mac'te Xcode → Settings → Accounts → Apple ID ile giriş. Ekip listesinde şirket ekipleri (Erstream vb.) de görünebilir; **"(Personal Team)"** yazanı seç. GözOl'u şirket ekibiyle imzalama.
- iPhone'u kabloyla bağla, telefonda "Bu bilgisayara güven" de, **Geliştirici Modu**'nu aç.
- `npx expo prebuild` → `npx expo run:ios --device` (veya `ios/` klasörünü Xcode'da açıp Signing & Capabilities'te Personal Team seçip Run).
- İlk açılışta telefonda: Ayarlar → Genel → VPN ve Cihaz Yönetimi → geliştirici sertifikasına **güven**.
- **Sınırlar:** Kurulum 7 gün geçerli (demo için yeterli), sadece Mac'e bağlanan cihazlara kurulur, TestFlight/App Store yok. Bundle ID benzersiz olmalı (ör. `com.ezgialcicek.gozol`).
- Kamera, mikrofon, ses tanıma ve LiveKit ücretsiz hesapla çalışır; push bildirim gibi bazı özellikler çalışmaz (MVP'de yok).

### Hackathon sonrası: App Store'a çıkış
Uygulama iyi olursa:
1. **Bireysel Apple Developer üyeliği** (99 $/yıl): iPhone'da Apple Developer uygulaması → Account → Enroll Now → Individual. Mevcut Apple ID ile açılabilir; şirket ekiplerindeki üyelik etkilenmez. Apple ID'deki ad kimlikle birebir aynı olmalı, süreci tek cihazda bitir. Onay normalde 24–48 saat, bazen günler sürebilir.
2. App Store Connect'te sağ üst menüden **kendi adınla** görünen ekibi seç (şirket ekiplerinde değil), bundle ID'yi kaydet, uygulama kaydını aç.
3. Gizlilik politikası ve destek sayfası yayına al; uygulama gizlilik etiketleri, yaş derecelendirmesi, ekran görüntüleri, açıklama ve inceleme notlarını hazırla.
4. EAS Build + EAS Submit ile TestFlight'a, ardından "Submit for Review".
5. **Reddedilme riskini azalt:** yarım özellik bırakma, izin açıklamaları net olsun, uygulama içinde gizlilik politikası linki, yapay zekânın hata yapabileceğine dair uyarı, inceleme sırasında backend açık olsun.
6. Kamu kurumu (ör. İBB) sahiplenirse uygulama onun hesabına transfer edilebilir; kamu kurumları ücret muafiyeti başvurusu yapabilir.
