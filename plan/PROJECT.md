# GözOl İstanbul (v2)
> Görme engelli ve az gören kullanıcı kamerayı tutar, "YARDIM İSTE" der; yapay zekâ gördüğünü Türkçe ve sesli anlatır, sohbetle yardım eder, gerekirse İBB'ye şikayet oluşturur ya da "İBB ARA" ile İBB destek masasına görüntülü bağlar. · Tür: build · Güncelleme: 2026-12-12 (Faz 3 eklendi)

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

## Faz 2 (13 Aralık demosu için; `faz2` dalında, onaylanınca PR ile main'e)
Ana ekran bozulmaz: YARDIM İSTE ve İBB ARA aynı kalır, ek özellikler KEŞFET ekranındadır. Arayüzde "örnek" etiketi yoktur (demo).
- G25 Görme durumu: onboarding'de 11 seçenekli çoklu seçim (tam kayıp %100, ağır az görme %80+, orta %50–79, hafif %50 altı, merkezi kayıp, tünel görme, bulanık görme, renk körlüğü, ışığa hassasiyet/gece körlüğü, yaşa bağlı, söylemek istemiyorum); cihazda saklanır, ayarlardan değişir, AI yanıtı buna göre uyarlanır (renk körüne sahneyi uzun anlatmaz). (adım 40)
- G26 Marka: uygulamanın adı **İBB GözOl** (İBB'nin kendi uygulaması). İkon A (İBB laciverti #1F4489 üstünde sarı göz). Açılışta beyaz İBB amblemi + "İBB GözOl". Masada amblem + "İBB Destek Masası". Dosyalar design/brand/. (adım 41)
- G27 Doğal ses: VoiceOver kapalıyken yanıtlar ElevenLabs'in yumuşak Türkçe kadın sesiyle okunur (anahtar sadece backend'de, sık cümleler önbellekte); servis yoksa iOS sesi. VoiceOver açıksa VoiceOver sesi (K8). (adım 42)
- G28 **Canlı İETT (mutlaka)**: 500 m içindeki en yakın 3 durak, her durağa gelecek otobüsler (dakika), iptal edilen seferler ve güzergâh değişiklikleri. KEŞFET › İETT Canlı ekranında ve AI sohbetinde ("500T ne zaman gelir?"). (adımlar 43, 44, 46)
- G29 KEŞFET: ana ekranda altta küçük üçüncü buton (VoiceOver için), görenler için sağa kaydırma da açar. Girişler: İETT Canlı, Neredeyim?, Şikayetlerim, Engelsiz rotalar, Sesli gezi rotaları; açıklamaları ekranda görünmez, VoiceOver ipucu olarak okunur. Bitmemiş giriş gizlenir. (adım 44)
- G30 Neredeyim?: kısa cevap (sokak, mahalle, ilçe) + en yakın durak. (adım 45)
- G31 Şikayetlerim: kullanıcının şikayetlerinin durumu ("1046 numaralı şikayetin onaylandı, Yol Bakım ekibine iletildi"). (adım 45)
- G32 Masa haritasında şikayet iğneleri (durum rengi + yazı). (adım 45)
- G33 Sesli gezi rotaları: Sultanahmet (Meydan → Ayasofya → Yerebatan → Sultanahmet Camii) ve Kadıköy (İskele → Çarşı → Moda). Metinleri Claude yazar, Ezgi gözden geçirir. "Rotayı dinle" ve "Yürüyerek" (mesafe + saat yönü) modları. (adım 47)
- G34 Engelsiz rota: Kadıköy İskele → Moda Sahili, OpenStreetMap'teki rampa / hissedilebilir yüzey bilgisi + elle tamamlanan adımlar. (adım 47)
- Faz 2 bitti: adım 48 + M2 (iPhone'da demo senaryosu iki kez, VoiceOver açık ve kapalı).

## Faz 3 (Ezgi, 12 Aralık; `faz3` dalında, sırayla, İETT ilk iş)
Fiziksel iPhone gerektiren kontroller ayrı M- adımlarıdır (M30, M31, M3) ve ayrı raporlanır. Sonuçlar plan/status.js (`metrics`, handoff) ve plan/LOG.md'ye yazılır; gerçek cihazda görülmeyen sonuç "doğrulanmadı" kalır.
- G37 İETT telefondan: Render İETT'ye ulaşamadı. Önce iPhone'un Wi-Fi ve mobil verisinde erişim doğrulanır (M30). Otobüsüm Nerede? (iett.istanbul/WMyBus) tahminleri için belgelenmiş, entegrasyona açık bir API varsa resmi tahmin kullanılır; doğrulanamazsa geliştirme beklemez, K18 SOAP yöntemleri ve tahmin mantığı telefona taşınır, araç konumundan hesaplanan süre "yaklaşık" okunur. İETT Canlı, Neredeyim? ve Yardım İste aynı cihaz istemcisini kullanır; AI telefondan gelen yapılandırılmış veriyi kullanır. Cihazda durak/hat indeksi; 500 m içinde en fazla 3 durak; hat belirtilirse önce o hat; tabeladaki durak kodu indeksle doğrulanır; yön belirsizse sorulur. Canlı veri 60 sn önbellek, eşzamanlı istek birleştirme, istek sınırları korunur, iptal/güzergâh duyuruları. Veri yoksa kısa sesli bildirim, saat üretilmez. (adımlar M30, 50, 51)
- G38 Yardım İste hızı: dinleme konuşma yoksa ~8 sn, konuşmadan sonra ~1,2 sn sessizlikte biter, güvenilir nihai sonuç hemen işlenir, toplam üst sınır 11 sn; son kelimeler kesilmez, eski oturum olayları yok sayılır, soru iki kez gitmez; AI konuşurken KONUŞ sesi keser. Konum dinlerken arka planda (2 dk bellekte), genel sohbet GPS beklemez. Bilinen komutlarda foto/model yok. Aşama aşama süre ölçümü; hedef konuşma bitiminden ilk sese 3–4 sn. 2 sn'yi aşan beklemede bir kez kısa durum bildirimi. ElevenLabs hızı: sohbet 1.12x, şikayet özeti 1.05x, tarihi tur 1.0x (önbellek hız dahil). Hâlâ gerekirse ilk cümle akış sırasında okunur (G18, adım 22, koşullu). (adımlar 52, 53, M31, 22)
- G18 Daha hızlı yanıt (koşullu): akış halinde yanıt, ilk güvenli ve tamamlanmış cümle okunur; kritik konuda son doğrulamadan önce ham metin okunmaz. (adım 22)
- G39 İBB Ara: "İBB destek aranıyor" bir kez ElevenLabs sesiyle üretilip MP3 olarak pakete girer; VoiceOver kapalıyken bekleme başlar başlamaz cihazdan çalar, açıkken sistem duyurusu. LiveKit ses oturumuna dokunulmaz. Görevli katılınca ve kurulmuş görüşme bitince birer ayırt edilebilir kısa titreşim; tekrar yok. Geçici kopmada "Bağlantı yeniden kuruluyor.", kalıcı kopmada bir kez bitti bildirimi. (adım 54)
- G40 Engelsiz Rotalar: 8 örnek rota, kullanıcıya kuş uçuşu uzaklığa göre sıralı (konum yoksa da açılır); demo rota Tech İstanbul Kayışdağı → M8 Kayışdağı erişilebilir girişi; doğrulanmamış saha bilgisi kesin bilgi gibi sunulmaz (erişilebilirlik bilgilerini İBB belirleyecek). Kısa sesli özet; kuş uçuşu uzaklık yürüyüş süresi gibi gösterilmez. "Google Maps'te Aç": mevcut konum → başlangıç (ara durak) → hedef, yaya, ücretsiz Maps URL; özetin son cümlesi "Rotayı haritada görebilirsin."; toplu taşıma düğmesi yok.
- G41 Betimlemeli Şehir Turları: Beyazıt, Sultanahmet, Galata, Üsküdar, Kadıköy; "Google Maps ile Git" (seçili durağa) + "Sesli Dinle"; durdur, tekrar; önceki/sonraki yalnız durağı seçip adını söyler; her durakta önce çevre/yapı betimlemesi, sonra doğrulanmış kısa tarih bilgisi; konumdan bağımsız. Dinamik sağ/sol tarifi, pusula, canlı kamera betimlemesi ve profile özel metin sonraya. (adım 56)
- G42 Erişilebilirlik ve son kontrol: ana ekranda Yardım İste, İBB Ara, Keşfet; sesli komutlar Engelsiz Rotalar, Betimlemeli Şehir Turları, yakın duraklar, şikayet durumu ve İBB aramasına doğru gider; Keşfet ve alt ekranlarda VoiceOver etiketi/ipucu, rol, 64 pt, görünür odak, büyük yazıda taşma yok, ses çakışması yok. Şikayetlerin rota üzerindeki geçici engellere dönüşmesi yalnızca sunumda gelecek adım. (adımlar 57, M3)
- Faz 3 bitti: adım 57 + M3.

## Faz 4 (beklemede: Faz 3 bitmeden başlamaz; çoğu önce plan sunar, Ezgi onaylar)
- G16 Çevrim dışı yedek: internet yoksa cihaz üstü OCR (Apple Vision). (adım 21)
- G19 Kalıcı veri: Render Postgres (ücretsiz; kurmadan önce sorulur). (adım 23)
- G20 Gerçek zamanlı sesli sohbet (LiveKit ses ajanı, söz kesilebilir). (adım 30)
- G21 Su baskını ve elektrik riski uyarısı (etkinlik veri seti). (adım 31)
- G22 Cihaz üstü AI (Apple Foundation Models). (adım 32)
- G23 Gerçek İBB sistemine aktarım ve görevli hesapları. (adım 33)
- G24 Android sürümü (TalkBack). (adım 34)
- G35 Gerçek engelsiz yaya navigasyonu (OSM üzerinde erişilebilir rota motoru). (adım 35)
- G36 İETT kapalıyken Google Maps tarifeye göre yedek (ücretli anahtar; sorulur). (adım 36)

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
- K15 Git: Faz 2 `faz2`, Faz 3 `faz3` dalında geliştirilir; onaylanan iş PR ile main'e gelir, birleştirme sadece Ezgi "birleştir" deyince (main Render'a deploy olur).
- K16 İETT verisi İETT'nin anahtarsız SOAP servisinden; Google Maps sadece yedek (G36) — neden: canlı konum ve iptaller sadece İETT'de, Google tarifeye göre ve ücretli.
- K17 Ses: ElevenLabs, varsayılan ses Deniz – Soft, Friendly Narrator (KAGDtM2gzDrjWlUp2KNe, İstanbul aksanı, doğrulanmış ses); yedek Ayça D. (5RqXmIU9ikjifeWoXHMG). Starter plan, 40.000 kredi: sabit cümleler önbellekte.
- K18 İETT servisleri (12 Aralık'ta Ezgi'nin Mac'inden doğrulandı, anahtar yok, SOAP 1.1, namespace http://tempuri.org/): HatDurakGuzergah.asmx GetDurak_json (durak adı, koordinat, yön, AKILLI/FIZIKI); ibb.asmx DurakDetay_GYY (hattın durak sırası); FiloDurum/SeferGerceklesme.asmx GetHatOtoKonum_json (canlı araç konumu + yakinDurakKodu, saatte 100 istek); UlasimDinamikVeri/Duyurular.asmx GetDuyurular_json (TIP Sefer = iptal, Günlük = güzergâh). Varış süresi servisi yok, konumlardan hesaplanır.
- K19 İETT telefondan çağrılır (Render Frankfurt erişemedi); backend /iett/* uçları masa ve testler için kalır, AI sohbeti telefondan gelen yapılandırılmış İETT verisini kullanır. Resmi varış API'si belgelenip doğrulanırsa o kullanılır (docs/IETT-KAYNAK.md).
- K20 Faz 3 dinleme kuralları K10'un yerine geçer: konuşma yoksa ~8 sn, konuşmadan sonra ~1,2 sn sessizlik, üst sınır 11 sn.
- K14 Adımları `/next` otomatik ilerletir: her adım kendi modelinde ayrı bir alt ajanla (temiz bağlam) yapılır, step-checker doğrular; sadece Ezgi gereken adımlarda durur.

## Varsayımlar
- V1 Bundle ID `com.ezgialcicek.gozol`.
- V2 Telefon köşe yarıçapı iPhone 17 Pro Max için ~62 pt kabul edildi; butonlar 12 pt içeride, yarıçap 50 pt (eş merkezli). Diğer iPhone'larda aynı değer kullanılır.
- V3 Örnek şikayetler uydurmadır. Faz 2 itibarıyla masada "Örnek" etiketi gösterilmez (bkz. Faz 2); docs/DEMO.md uydurma olduklarını söyler.
- V5 Faz 2 ekran tasarımı: mockup tuvalindeki "F2" panoları.
- V4 Şikayet onayı gerçek bir İBB sistemine gitmez (mock).

## Açık sorular
- S1 Ezgi'nin Mac'i macOS Tahoe 26.2+ / Xcode 26.4+'a yükseltildi mi? Yoksa Batuhan'ın Mac'i kullanılacak.
- S2 Render (Frankfurt) İETT'ye erişemedi → İETT telefondan (K19). iPhone ağlarından erişim M30'da doğrulanır.
- S3 Ses: Deniz varsayıldı; Ayça D. seçilirse sadece ELEVENLABS_VOICE_ID değişir (K17).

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
