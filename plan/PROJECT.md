# GözOl İstanbul (v2)
> Görme engelli ve az gören kullanıcı kamerayı tutar, "YARDIM İSTE" der; yapay zekâ gördüğünü Türkçe ve sesli anlatır, sohbetle yardım eder, gerekirse İBB'ye şikayet oluşturur ya da "İBB ARA" ile İBB destek masasına görüntülü bağlar. · Tür: build · Güncelleme: 2026-12-12

## Amaç ve kitle
- Kullanıcı: İstanbul'daki görme engelli/az gören vatandaşlar ve görme kaybı yaşayan yaşlılar (iPhone, çoğu VoiceOver ile).
- İBB destek masası görevlisi (Beyaz Masa benzeri): bilgisayardan web ekranıyla şikayetleri onaylar ve görüntülü aramaları karşılar. Gönüllü ekranı değildir.
- Amaç: Tech Istanbul hackathonu (12–13 Aralık 2026) demosu. Faz 1'in sonu: prototip Ezgi'nin iPhone'unda açılır ve uçtan uca çalışır.
- Ekran maketi (onaya sunuldu): https://claude.ai/artifact/8Ey8Qab49UDWjgg51eqpqc

## Ana akış
1. İlk açılış: izin ekranı (kamera, mikrofon, konuşma tanıma, konum) → iOS izinleri sırayla sorar.
2. Ana ekran: arkada canlı kamera; ekranın ~%80'ini kaplayan iki buton. Üstte sarı **YARDIM İSTE**, altta mavi **İBB ARA**. Köşeler telefon ekranının köşeleriyle eş merkezli (concentric).
3. YARDIM İSTE → fotoğraf → AI gördüğünü en fazla 2 kısa cümleyle söyler + bağlama göre bir devam sorusu sorar ("Bu durağa gelecek otobüslere bakmamı ister misin?" gibi) → otomatik dinlemeye geçer. Ekranda büyük **KONUŞ**, **ŞİKAYET OLUŞTUR**, **İBB ARA** butonları.
4. Kullanıcının her sorusunda yeni kamera karesi + oturumun tüm geçmişi gider. AI gerekirse "İBB ekiplerine bağlanmak ister misin?" ya da "Şikayet oluşturmak ister misin?" diye sorar; "evet" derse ilgili akış açılır.
5. Şikayet: AI oturumdan kısa bir şikayet özeti, kategori ve önerilen ekip çıkarır, ilgili kareleri seçer, konumu ekler. Kullanıcıya **kısa özet** okur: "…; fotoğraf ve konumunu da ekleyeceğim. Onaylıyor musun?" → GÖNDER / Vazgeç (sesle "evet/hayır" da olur) → şikayet masaya düşer, kullanıcıya şikayet numarası okunur.
6. İBB ARA: LiveKit görüntülü arama, arka kamera yayınlanır, konum gönderilir. Altta büyük kırmızı **ARAMAYI BİTİR** → onay penceresi "Aramayı bitirmek istiyor musunuz?" (Bitir / Devam et). İki parmakla çift dokunma (Magic Tap) da aynı onayı açar.
7. Masa ekranı: sağda dar şikayet akışı; birini açınca AI metnini düzenler, ekibi seçer, **Onayla ve aktar** ya da **Reddet**. Arama gelince sesli uyarı → Kabul et → solda görüntü, yanında arayanın konumu haritada.

## Gereksinimler (Faz 1)
- G1 Tasarım: font **Atkinson Hyperlegible Next** (OFL, uygulama ve masa); sarı `#FFD60A` + siyah yazı, mavi `#0A3FD6` + beyaz yazı, bitir kırmızısı `#D70015` + beyaz; koyu arka plan. Tüm metin/arka plan çiftleri ≥ 4.5:1 kontrast; buton kenarı arka plana karşı ≥ 3:1 olmalı, bu yüzden mavi ve kırmızı butonlarda 3 pt beyaz kenarlık var (mavi ↔ koyu kamera 2.7:1). Renk hiçbir yerde tek ipucu değildir (yazı + konum).
- G2 Erişilebilirlik (Apple VoiceOver kuralları): her kontrolde `accessibilityRole`, Türkçe `accessibilityLabel` + `accessibilityHint`; dokunma alanı ≥ 64 pt; çift dokunma VoiceOver'ın kendi davranışıdır, **özel çift tıklama yazılmaz** (VoiceOver kapalıyken tek dokunuş çalışır); durum değişiklikleri `announceForAccessibility` ile duyurulur, VoiceOver ile TTS üst üste binmez; Dynamic Type desteklenir (yazılar `allowFontScaling`, düzen büyük yazıda taşmaz); önemli olaylarda titreşim (expo-haptics); kamera görüntüsü erişilebilirlik ağacından gizlenir; ekran açıldığında odak ilk butona gider; Magic Tap (görüşmede bitir) ve Escape (iki parmak Z: geri) desteklenir.
- G17 Erişilebilirlik testleri: docs/A11Y-TESTS.md'deki senaryolar (VoiceOver, az görme, en büyük yazı, kalın metin, kontrastı artır, renkleri tersine çevir, gri tonlama ve renk körlüğü filtreleri, hareketi azalt, güneş ışığı, büyüteç, Sesli Kontrol, izin reddi, internet yok; masa için klavye ve %200 yakınlaştırma). Kontrast oranları otomatik test edilir; cihaz senaryoları M1'de tek tek denenir ve sonuçlar dosyaya yazılır.
- G3 İzinler: kamera, mikrofon, konuşma tanıma, konum (yalnızca uygulama kullanılırken). Türkçe açıklama metinleri app.json'da; reddedilen izin için Türkçe sesli açıklama + Ayarlar'a götüren buton; ilgili özellik gizlenir.
- G4 AI oturumu: `POST /assist/start` (foto) ve `POST /assist/{oturum}/ask` (foto + soru). Sunucu oturumu bellekte tutar (metin geçmişi + son 6 kare RAM'de, 15 dk boşta kalınca silinir). Yanıt: `{metin, devam_sorusu, oneri: "yok"|"sikayet"|"ibb_ara", kritik_mi, guven, model, sure_ms, mock}`. Metin en fazla 2–3 kısa Türkçe cümle; ilk yanıt en fazla 2 cümle.
- G5 Model seçimi (kendi seçer): her soru önce `claude-haiku-5-5` ile yanıtlanır; Haiku yapılandırılmış çıktıda `zor_mu=true` derse (çok adımlı akıl yürütme, belirsiz sahne, ilaç/para/trafik gibi kritik konu) aynı istek `claude-sonnet-5-5` ile tekrarlanır. Şikayet özeti her zaman Sonnet. Her çağrının modeli ve süresi loglanır.
- G6 Güvenlik kuralları: ilaç, para, trafik → `kritik_mi=true` ve İBB'ye bağlanma önerisi; trafikte "sadece yapay zekâya güvenmeyin" uyarısı; "karşıya geçebilirsin" asla denmez; kimlik tahmini yapılmaz.
- G7 Şikayet: `POST /complaints` (oturum id + konum) → Sonnet ile `{baslik, kategori, ozet (≤ 2 cümle, sesli okunacak), aciklama, onerilen_ekip, kare_idleri}`; durum `bekliyor` → `onaylandi` (ekip ile) | `reddedildi`. Fotoğraflar sadece RAM'de (diske yazılmaz).
- G8 Masa API'si (PIN başlığı `X-Desk-Pin`): `GET /desk/complaints`, `GET /desk/complaints/{id}`, `PATCH /desk/complaints/{id}` (metin/kategori/ekip düzenleme), `POST .../approve`, `POST .../reject`, `GET /desk/complaints/{id}/photos/{n}`; `GET /desk/calls`, `POST /desk/calls/{id}/accept`, `POST /desk/calls/{id}/end`. Açılışta 6 örnek şikayet (`SEED_DEMO_DATA=1`).
- G9 Görüntülü arama: `POST /calls` (konum ile), `GET /calls/{id}`, `POST /calls/{id}/location`, `POST /calls/{id}/end`; LiveKit token, oda `gozol-<id>`; bekleme 10 dk sonra düşer.
- G10 Masa web ekranı: çok basit; PIN girişi; solda aktif arama (görüntü + harita, Leaflet + OpenStreetMap, anahtar gerekmez), altta seçili şikayet detayı; sağda ≤ 340 px şikayet akışı (3 sn'de bir yenilenir, yeni şikayet/arama sesli uyarı + sekme başlığında sayı). Ekipler: Yol Bakım, Park ve Bahçeler, Aydınlatma, Zabıta, Temizlik, İETT, Engelli Hizmetleri. Onay gerçek bir sisteme gitmez, durum "Onaylandı → <Ekip>" olur (mock).
- G11 Hatalar: backend erişilemezse sesli Türkçe mesaj; uygulama çökmez; mock modda masada ve uygulamada açık Türkçe uyarı.
- G12 Anahtarlar yalnızca backend ortam değişkenlerinde; anahtar yoksa mock mod.
- G13 KVKK: görüntü backend'de diske yazılmaz; oturum/şikayet bellekte; uygulama çektiği fotoğrafı yükledikten sonra siler; görüşme kaydedilmez; konum izni ilk açılışta istenir ama konum sadece şikayet ve arama anında okunur.
- G14 Yayın: backend + masa Render'da yeni servisler (render.yaml), `main` dalından otomatik deploy; uygulama iPhone'da development build.

## Faz 2 (Faz 1 iPhone testi geçtikten sonra)
- G15 **Canlı İETT verisi (mutlaka eklenecek)**: durak tabelası görülünce o durağa gelecek otobüsler canlı (İETT SOAP/İBB açık veri); AI bunu ancak veri gelince teklif eder. Servis cevap vermezse örnek veri açıkça "örnek" denerek.
- G16 Çevrim dışı yedek: internet yoksa cihaz üstü OCR (Apple Vision) ile metin okuma. (adım 21)
- G18 Daha hızlı yanıt: yanıt akış (stream) halinde gelir, ilk cümle hazır olunca okunmaya başlar; basit sahnede ilk kelime < 3 sn. (adım 22)
- G19 Kalıcı veri: şikayetler ve arama kayıtları sunucu yeniden başlasa da kaybolmaz (Render Postgres, ücretsiz; kurmadan önce sorulur). Fotoğraflar 30 gün sonra silinir. (adım 23)

## Faz 3 (sonra; her adım önce plan sunar, Ezgi onaylar)
- G20 Gerçek zamanlı sesli sohbet: LiveKit ses ajanı, kullanıcı sözü kesebilir, ilk ses < 1.5 sn. (adım 30)
- G21 Su baskını ve elektrik riski uyarısı (etkinlik veri seti). (adım 31)
- G22 Cihaz üstü AI: internetsizken Apple Foundation Models ile okunan metin üzerine soru-cevap. (adım 32)
- G23 Gerçek İBB sistemine aktarım ve görevli hesapları (İBB API'si gelince). (adım 33)
- G24 Android sürümü (TalkBack ile). (adım 34)

## Kapsam dışı (bu sürüm)
Faz 1'de: Android, gerçek İBB sistemlerine aktarım, kalıcı veritabanı, görüşme kaydı, push bildirim, CallKit, yüz bulanıklaştırma, App Store gönderimi, gerçek kullanıcı testleri.

## Kısıtlar
- Hackathon kuralı: etkinlikten önce yazılmış kod kabul edilmez; tüm uygulama kodu etkinlikte bu promptlarla yazılır. Prova reposundan (ezgivo/test-project-ezgi) **kod kopyalanmaz**.
- Yapay zekâ asistan olarak kullanılabilir; ekip promptları ve kodu okuyup kararları kendisi verir.
- Mac + **Xcode 26.4+** (macOS **Tahoe 26.2+**), ücretsiz Apple ID, `npx expo run:ios --device`; **development build**, Expo Go değil. Intel Mac'te ilk derleme 20–40 dk.
- Bulut ortamında api.expo.dev engelli olabilir: `EXPO_OFFLINE=1 npx expo install …`.
- Kullanıcıya dönen tüm metinler Türkçe.

## Kararlar
- K1 Font Atkinson Hyperlegible Next — neden: az görenler için tasarlandı, açık lisans; grok.com'un fontu (Universal Sans) ücretli (Ezgi seçti).
- K2 Expo SDK 58 + Expo Router; masa React + Vite + TS (`desk-web/`).
- K3 Yapılandırılmış çıktı `client.messages.parse(output_format=PydanticModel)`.
- K4 Model seçimi: Haiku önce, `zor_mu` ile Sonnet'e yükseltme (G5) — neden: basit sorular hızlı/ucuz, zorlar doğru.
- K5 Oturum, şikayet ve arama kuyruğu bellekte, tek sunucu — neden: demo için yeterli; yeniden başlatmada sıfırlanır, örnek şikayetler yeniden yüklenir.
- K6 Masa girişi basit PIN — neden: hesap sistemi kapsam dışı.
- K7 Fotoğraf cihazda en uzun kenar 1280 px JPEG 0.7 — neden: hız ve maliyet.
- K8 VoiceOver açıksa yanıt VoiceOver duyurusuyla, kapalıysa expo-speech (tr-TR) ile okunur — neden: iki ses üst üste binmesin.
- K9 Görüşmeye geçince expo-camera kapanır, kamerayı LiveKit kullanır — neden: kamera çakışması.
- K10 Dinleme: cihaz üstü tr-TR konuşma tanıma (`expo-speech-recognition`), AI sorudan sonra otomatik dinler (en fazla 8 sn sessizlik), KONUŞ butonu her zaman var.
- K11 Aramayı bitirmek onay ister (Apple HIG: geri alınamaz işlem için uyarı penceresi, iptal seçeneği ile).
- K12 Harita Leaflet + OpenStreetMap — neden: anahtar ve ücret yok.
- K13 Render'da **yeni** servisler: `gozol-api` (web service, `backend/`) ve `gozol-masa` (static site, `desk-web/`); kurulumu Claude tarayıcıdan yapar, anahtarları Ezgi girer.
- K14 Adımları `/next` otomatik ilerletir: her adım kendi modelinde ayrı bir alt ajanla (temiz bağlam) yapılır, step-checker doğrular; sadece Ezgi gereken adımlarda durur.

## Varsayımlar
- V1 Bundle ID `com.ezgialcicek.gozol`.
- V2 Telefon köşe yarıçapı iPhone 17 Pro Max için ~62 pt kabul edildi; butonlar 12 pt içeride, yarıçap 50 pt (eş merkezli). Diğer iPhone'larda aynı değer kullanılır.
- V3 Örnek şikayetler uydurmadır ve masada "Örnek" etiketi taşır.
- V4 Şikayet onayı gerçek bir İBB sistemine gitmez (mock).

## Açık sorular
- S1 Ezgi'nin Mac'i macOS Tahoe 26.2+ / Xcode 26.4+'a yükseltildi mi? Yoksa Batuhan'ın Mac'i kullanılacak.
- S2 İETT canlı veri servisi etkinlik ağından yanıt veriyor mu? (Faz 2)

## Raporlama
Yok; durum sayfası (plan/plan.html) yeterli.

## Araçlar ve erişim
- CLI: git, gh, node 22, python 3.12+, npx expo, Xcode 26.4+ (sadece Mac).
- Hesaplar: Anthropic API, LiveKit Cloud, Render, Apple ID. Render kurulumu için Claude'un tarayıcı erişimi (Claude in Chrome).
- MCP sunucusu gerekmez (Render kurulumu dışında tarayıcı).

## Bitti tanımı ve uçtan uca kontrol (Faz 1)
- `scripts/check.sh all` → ALL CHECKS PASSED (kontrast testi dahil); GitHub Actions CI yeşil.
- docs/A11Y-TESTS.md'deki B ve C senaryolarının hepsi ✓ (✗ olanlar Faz 2'den önce düzeltilir).
- Render: `https://<gozol-api>/health` → `{ok:true, ai_mock:false, livekit_mock:false}`; masa adresi açılıyor.
- iPhone (development build, gerçek anahtarlar, VoiceOver açık): izinler istenir → YARDIM İSTE → 6 sn içinde sesli betimleme + devam sorusu → otomatik dinleme → takip sorusu yeni kareyle yanıtlanır → "şikayet oluştur" → kısa özet + onay → masada şikayet görünür, görevli düzenleyip onaylar → İBB ARA → masada sesli uyarı, kabul, görüntü + harita konumu → ARAMAYI BİTİR onayla biter.
