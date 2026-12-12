# GözOl erişilebilirlik test senaryoları

Her senaryo iPhone'da (development build) denenir. Sonuç sütununa ✓ / ✗ + kısa not yazılır. Otomatik kontroller adım 06 ve 10'da, cihaz testleri M1'de yapılır.

## A. Renk ve kontrast (otomatik, `app/tests/contrast.test.ts`)
WCAG 2.2: metin ≥ 4.5:1 (büyük metin ≥ 3:1), buton kenarı/ikon gibi metin dışı öğeler arka plana karşı ≥ 3:1.

| Çift | Oran | Durum |
|---|---|---|
| Sarı `#FFD60A` üzerinde siyah yazı | 14.9:1 | geçer |
| Mavi `#0A3FD6` üzerinde beyaz yazı | 7.8:1 | geçer |
| Kırmızı `#D70015` üzerinde beyaz yazı | 5.4:1 | geçer |
| Sarı buton ↔ mavi buton (yan yana) | 5.5:1 | geçer, renk körlüğünde de açıklık farkıyla ayrılır |
| Mavi buton ↔ siyah/koyu kamera arka planı | 2.7:1 | **geçmez** → mavi ve kırmızı butonlara 3 pt beyaz kenarlık (G1) |

## B. Kullanıcı durumlarına göre cihaz senaryoları

| # | Durum (iPhone ayarı) | Senaryo | Beklenen | Sonuç |
|---|---|---|---|---|
| B1 | Tam görme engelli, **VoiceOver açık** | Uygulamayı aç, ekranda parmağı gezdir | Her buton adı + ipucu Türkçe okunur; kamera görüntüsü okunmaz | |
| B2 | VoiceOver açık | YARDIM İSTE'ye tek dokun, sonra çift dokun | Tek dokunuş okur, çift dokunuş açar (iOS'un kendisi) | |
| B3 | VoiceOver açık | AI yanıtı sırasında VoiceOver da konuşuyor mu | İki ses üst üste binmez (K8) | |
| B4 | VoiceOver açık | AI sorudan sonra otomatik dinleme; "şikayet etmek istiyorum" de | Şikayet ekranı açılır, kısa özet + onay sorusu okunur | |
| B5 | VoiceOver açık | İBB ARA → görüşmede iki parmakla çift dokun (Magic Tap) | "Aramayı bitirmek istiyor musunuz?" sorulur; Devam et ile sürer | |
| B6 | VoiceOver açık | Alt ekranlarda iki parmakla Z (Escape) | Bir önceki ekrana döner | |
| B7 | VoiceOver kapalı (az gören) | Butonlara tek dokun | Tek dokunuşla çalışır, titreşim gelir | |
| B8 | **Yazı boyutu en büyük** (Ayarlar › Erişilebilirlik › Ekran ve Metin Boyutu › Daha Büyük Metin) | Tüm ekranları gez | Yazılar kesilmez, butondan taşmaz | |
| B9 | **Kalın Metin** açık | Tüm ekranlar | Düzen bozulmaz | |
| B10 | **Kontrastı Artır** açık | Ana ekran + arama | Butonlar ve kenarlıklar net, yazı okunur | |
| B11 | **Renkleri Tersine Çevir (Akıllı)** açık | Ana ekran | Kamera görüntüsü ters çevrilmez (`accessibilityIgnoresInvertColors`), butonlar okunur | |
| B12 | **Renk filtresi: gri tonlama** | Ana ekran | Sarı ve mavi buton açıklık farkıyla ayrılır, yazı okunur | |
| B13 | Renk filtresi: protanopi / döteranopi / tritanopi | Ana ekran + arama | Butonlar yazı ve konumla ayırt edilir (renk tek ipucu değil) | |
| B14 | **Hareketi Azalt** açık | Ekran geçişleri | Animasyonlar kapalı veya sade | |
| B15 | **Parlak güneş ışığı** (dışarıda, parlaklık otomatik) | Ana ekran + şikayet özeti | Yazılar okunur | |
| B16 | **Büyüteç / Zoom** açık | Ana ekran | Düzen kullanılabilir kalır | |
| B17 | Sesli Kontrol (Voice Control) | "Yardım iste'ye dokun" de | Buton adıyla çalışır (label = görünen yazı) | |
| B18 | İzin reddedilmiş (kamera / mikrofon / konum) | İlgili butonu kullan | Türkçe sesli açıklama + "Ayarları aç"; çalışmayan özellik gizli | |
| B19 | İnternet yok | YARDIM İSTE | Türkçe sesli hata, uygulama çökmez | |
| B20 | VoiceOver açık | Görme durumun sayfası (ilk açılış ve "Görme durumum") | Her satır "onay kutusu, işaretli/işaretli değil" okunur; çift dokunuş değiştirir; DEVAM ulaşılır | |
| B21 | Açılış, **Hareketi Azalt** kapalı/açık | Uygulamayı aç | Kapalıyken amblem ekranı + "İBB GözOl açılıyor" bir kez; açıkken atlanır | |
| B22 | VoiceOver kapalı (doğal ses) | YARDIM İSTE, sonra internet yavaşken tekrar | Yumuşak Türkçe ses; 3 sn'de gelmezse iOS sesi; sessiz anahtarda da duyulur, ardından dinleme çalışır | |
| B23 | VoiceOver açık | Ana ekranda **KEŞFET**; Keşfet'te 5 giriş | Ad + ipucu okunur, hepsi açılır, Escape geri döner | |
| B24 | VoiceOver kapalı / açık | Ana ekranda sağa kaydır | Kapalıyken Keşfet açılır; açıkken kaydırma VoiceOver'a kalır | |
| B25 | VoiceOver açık | İETT Canlı: durak seç, 30 sn bekle, TEKRAR OKU | Durak ve otobüsler okunur; yalnızca değişen duyurulur, konuşma üst üste binmez | |
| B26 | VoiceOver açık + kapalı | Neredeyim? ve Şikayetlerim | Cevap bir kez, baştan sona okunur (ekran açılırken kesilmez) | |
| B27 | VoiceOver açık | Şehir turunda SESLİ DİNLE | Odak DURDUR'u okur, ardından ilk durak baştan okunur | |
| B29 | **En büyük yazı** | Keşfet, İETT Canlı, rota, Görme durumun | Yazılar kesilmez, liste kayar, alttaki düğmeler erişilir | |
| B30 | İzin reddi (konum) / internet yok | İETT Canlı, Neredeyim?, rota | Türkçe sesli açıklama, "Ayarları aç" (konum), uygulama çökmez | |
| D1 | Ses açık, VoiceOver kapalı | İBB ARA | Anons ilk kelimeden bir kez duyulur; görevli bağlanınca hemen susar | |
| D2 | **En büyük yazı** | Ana ekran, engelsiz rota, şehir turu | En alttaki düğme alt güvenli alanın üstünde; sığmayınca kaydırılır | |
| D3 | Şehir turu | SONRAKİ → GOOGLE MAPS İLE GİT | Yalnız durak adı söylenir; Maps ikinci durağa gider | |
| D4 | Konum izni açık | Uygulamayı aç, hemen bir engelsiz rota aç | "Konumunu alamıyorum" denmez; konum gelince özet okunur | |

## C. Masa ekranı (web, adım 05/10)
| # | Senaryo | Beklenen | Sonuç |
|---|---|---|---|
| C1 | Sadece klavye ile şikayet aç, düzenle, onayla | Odak görünür, her şey erişilir | ✓ Chrome'da yalnız klavye (mock) |
| C2 | Tarayıcı yakınlaştırma %200 | Düzen kırılmaz, akış alta iner | ✓ 640 px genişlik: yatay taşma yok |
| C3 | axe / Lighthouse erişilebilirlik | Kritik hata yok, skor ≥ 90 | ✓ axe: 0 kritik/ciddi (Lighthouse skoru ölçülmedi) |
| C4 | Arama beklerken / beklemezken | Harita seçicisi (Arama / Şikayetler), iğneler | Seçici yalnız arama beklerken görünür; iğnede numara + durum yazısı, Enter ile açılır | ✓ seçici ve iğne yazısı Chrome'da (mock); Enter denenmedi |
