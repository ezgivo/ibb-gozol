# GözOl İstanbul
> Görme engelli ve az gören kullanıcılar telefon kamerasını bir şeye tutup sesle soru sorar; yapay zekâ Türkçe ve sesli yanıt verir, emin değilse tek tuşla bir gönüllüye görüntülü bağlar. · Tür: build · Güncelleme: 2026-12-12

## Amaç ve kitle
- Kullanıcı: İstanbul'daki görme engelli/az gören vatandaşlar ve görme kaybı yaşayan yaşlılar.
- Gönüllü/İBB çalışanı: bilgisayardan web paneli ile çağrı kabul eder.
- Amaç: Tech Istanbul hackathonu (12–13 Aralık 2026) demosu; sonra App Store.

## Ana akış
1. Uygulama açılır, arka kamera görüntüsü ve ekranın çoğunu kaplayan "Sor" düğmesi.
2. Kullanıcı dokunur, sorusunu sesle sorar (tr-TR). Fotoğraf çekilir, küçültülür, backend'e gider.
3. Backend modeli seçer (basit → Haiku, karmaşık → Sonnet), Türkçe JSON yanıt alır, kritik konu ve güven kuralını uygular.
4. Uygulama yanıtı sesli okur. Güven düşük veya konu kritikse "İnsana bağlanmak ister misiniz?" der ve iki büyük düğme gösterir.
5. "İnsana bağlan" → backend LiveKit odası + token üretir, çağrı kuyruğa düşer → gönüllü panelde "Kabul et" der → görüntülü görüşme. Tek tuşla bitirme.
6. İnternet yoksa: "Çevrim dışı moddasınız, sadece metin okuyabilirim" + cihaz üstü OCR ile metni okur.

## Gereksinimler
- G1 Tek ekranlı, VoiceOver ile baştan sona kullanılabilen iOS uygulaması: her öğede accessibilityLabel + accessibilityHint, dokunma alanı ≥ 64 pt, yüksek kontrast.
- G2 `POST /describe` (multipart: `image`, `soru`) → `{metin, guven: "yuksek"|"dusuk", kritik_mi, insana_oner, model, sure_ms, mock}`; yanıt ≤ 3 kısa Türkçe cümle.
- G3 Kritik konu kuralı: ilaç, para, trafik → `kritik_mi=true`, insana bağlanma önerisi; trafikte "sadece yapay zekâya güvenmeyin" uyarısı.
- G4 Model yönlendirici: metin okuma/renk/para → `claude-haiku-5-5`, diğerleri → `claude-sonnet-5-5`; her çağrının modeli ve süresi loglanır.
- G5 İnsana bağlanma: `POST /calls`, `GET /calls/{id}`, `POST /calls/{id}/end`, `GET /volunteer/calls`, `POST /volunteer/calls/{id}/accept` (PIN başlığı `X-Volunteer-Pin`). Uygulamada arka kamera yayınlanır.
- G6 Gönüllü web paneli: PIN ile giriş, 3 sn'de bir bekleyen çağrı listesi, yeni çağrıda sesli uyarı, kabul et → kullanıcının görüntüsü + ses, bitir.
- G7 Çevrim dışı yedek: NetInfo + zaman aşımı → cihaz üstü OCR (Apple Vision, `expo-text-extractor`) + sesli okuma.
- G8 İBB verisi: yanıtta bir durak adı geçerse (ve bağlam durak/tabela ise) o durağın hatları eklenir (CSV: `durak_kodu,durak_adi,hatlar`). Gerçek veri İETT SOAP servisinden `backend/iett_fetch.py` ile üretilir; dosya yoksa açıkça "örnek" işaretli CSV'ye düşülür.
- G9 Hatalar: backend erişilemezse sesli ve anlaşılır Türkçe mesaj; uygulama çökmez.
- G10 Anahtarlar yalnızca backend ortam değişkenlerinde; anahtar yoksa backend sahte (mock) modda çalışır.
- G11 KVKK: görüntü backend'de diske yazılmaz; uygulama işlenen fotoğrafı siler; görüşme kaydedilmez.

## Faz 2 (M1 cihaz testi geçtikten sonra)
- G12 Sesli sohbet modu: yanıttan sonra kullanıcı aynı görüntü hakkında sesle devam sorusu sorabilir (çok turlu). Cihazda tr-TR ses tanıma → backend (son 3–4 tur geçmişi + aynı fotoğraf) → telefonun sesiyle okuma. Ek anahtar gerekmez. LiveKit ile gerçek zamanlı sesli ajan daha sonra.
- G13 Gerçek İETT verisi demoda: `iett_fetch.py` çıktısı commit edilir; olmazsa demoda "hatlar" iddiası yapılmaz.

## Faz 3+ (sonra, kapsam netleşince)
- Su baskını ve elektrik riski uyarısı (etkinlik veri seti "Su Baskını ve Elektrik Riski"; kapsam belirsiz).
- Cihaz üstü yapay zekâ fikri: Apple Foundation Models (iOS 26.1+ Türkçe, iPhone 15 Pro+), sadece metin → OCR metni üzerinde çevrim dışı soru-cevap. Karar verilmedi.

## Kapsam dışı
Android sürümü, eski telefon desteği, su baskını/elektrik uyarısı (Faz 3+), çevrim dışı LLM, gönüllü kimlik doğrulama sistemi (PIN dışında), şikâyet akışı, Beyaz Masa entegrasyonu, yüz bulanıklaştırma, push bildirim, gerçek kullanıcı testleri, App Store gönderimi.

## Kısıtlar
- Hackathon kuralı: etkinlikten önce yazılmış kod kabul edilmez. Bu repo 12 Aralık'ta açıldı; tüm uygulama kodu etkinlik sırasında bu promptlarla yazılır. Prova reposundan (9 Aralık) **kod kopyalanmaz**, yalnızca plan ve belgeler taşındı.
- Yapay zekâ asistan olarak kullanılabilir ama projenin büyük kısmı ona yazdırılmamalı: promptları bölüm bölüm verin, kodu okuyun, kararları siz verin.
- Kurulum: Mac + **Xcode 26.4+** (bu da **macOS Tahoe 26.2+** ister; Sonoma/Sequoia yetmez) + ücretsiz Apple ID (Personal Team), `npx expo run:ios --device`. Telefonda **development build** kullanılır, Expo Go değil (ses tanıma, LiveKit, OCR yerel modül ister). Intel Mac'te ilk derleme 20–40 dk sürebilir.
- Bulut ortamında api.expo.dev engelli olabilir: `npx expo install` ve `expo config/export` komutlarını `EXPO_OFFLINE=1` ile çalıştırın.
- api.ibb.gov.tr / data.ibb.gov.tr bulut ortamından erişilemez; İETT verisi yerel makinede çekilir.
- Kullanıcıya dönen tüm metinler Türkçe.

## Kararlar
- K1 Önce bulut, internet yoksa cihaz üstü OCR, en son insan — neden: kalite ve pil.
- K2 Expo (React Native) + Expo Router, SDK 58 — neden: tek kod, sonra Android.
- K3 Yapılandırılmış çıktı (`messages.parse` + Pydantic) — neden: JSON hiç bozulmasın.
- K4 Yönlendirici anahtar kelimeyle — neden: ek model çağrısı yok, hızlı ve ücretsiz.
- K5 Çağrı kuyruğu bellekte, tek sunucu — neden: MVP için yeterli; yeniden başlatmada sıfırlanır.
- K6 Gönüllü paneli basit PIN ile korunur — neden: hesap sistemi kapsam dışı.
- K7 Fotoğraf cihazda ~1280 px JPEG'e küçültülür — neden: hız ve maliyet.
- K8 VoiceOver açıksa yanıt VoiceOver duyurusu ile, kapalıysa expo-speech ile okunur — neden: iki ses üst üste binmesin.
- K9 Görüşme ekranına geçince expo-camera kapatılır, kamerayı LiveKit kullanır — neden: kamera çakışması.
- K10 Backend Render (render.yaml), `main` dalından deploy — neden: tek tıkla kurulum. Ücretsiz katman uyur; demodan önce /health ile uyandırın.
- K11 Sesli sohbet cihazda ses tanıma + telefon TTS ile yapılır — neden: ek anahtar ve gecikme yok; gerçek zamanlı ses (LiveKit agent) sonra.
- K12 Çevrim dışı = yalnızca Apple Vision OCR — neden: çevrim dışı LLM bu sürümde yok.

## Varsayımlar
- V1 Bundle ID `com.ezgialcicek.gozol`.
- V2 Repo private.
- V3 Örnek durak CSV'si uydurmadır. Gerçek İETT verisi `iett_fetch.py` ile Ezgi'nin Mac'inde üretilir (11 Aralık denemesinde servis zaman aşımına düştü; tekrar denenecek).
- V4 İnternet yokken aranacak numara `EXPO_PUBLIC_FALLBACK_PHONE` ile verilir; boşsa düğme gizli.

## Açık sorular
- S1 İETT SOAP servisi (HatDurakGuzergah.asmx GetHat_json + ibb.asmx DurakDetay_GYY) etkinlik ağında yanıt veriyor mu? Vermezse data.ibb.gov.tr'den indirilen CSV kullanılabilir mi?
- S2 (Kapandı) Backend Render.
- S3 İnternet yokken aranacak numara ne olsun? (153 gerçek bir hat; demoda ekip telefonu önerilir)
- S4 `tr-TR` ses tanıma cihazda çevrim dışı çalışmıyor olabilir; çevrim dışı modda soru sorulmadan doğrudan metin okunur.

## Raporlama
Yok, durum sayfası (plan/STATUS.html) yeterli.

## Araçlar ve erişim
- CLI: git, gh, node 22, python 3.12+, npx expo, Xcode 26.4+ (sadece Mac'te, macOS Tahoe 26.2+).
- Hesaplar: Anthropic API, LiveKit Cloud, Render (veya Railway), Apple ID.
- MCP sunucusu gerekmez.

## Bitti tanımı ve uçtan uca kontrol
- `scripts/check.sh all` → ALL CHECKS PASSED (backend lint+test, web lint+build, app typecheck+test+config+iOS bundle).
- GitHub Actions CI yeşil.
- Gerçek anahtarlarla (Mac + iPhone): durak tabelası fotoğrafı → Türkçe sesli yanıt < 6 sn; ilaç kutusu → "İnsana bağlanmak ister misiniz?"; "İnsana bağlan" → panelde çağrı → görüntülü görüşme; uçak modu → metin okuma çalışır; VoiceOver açıkken tüm akış tamamlanır.
