# Demo senaryosu (Faz 2, en fazla 4 dk) ve hazırlık

## Bir kez (demodan önce)
- faz2 `main`'e birleştirilmiş olmalı (Render yalnızca `main`'den yayınlar). Sonra `https://gozol-api.onrender.com/iett/ping` → `ok:true`.
- Render `gozol-api`'de `ELEVENLABS_API_KEY` girili (yoksa iOS sesi konuşur).
- iPhone: `npx expo prebuild --clean -p ios` + Release kurulumu. Görme durumu sayfasını göstermek için uygulamayı silip yeniden kur (ya da YARDIM İSTE ekranındaki **Görme durumum**).
- Salonun 500 m içindeki durakları ve oradan geçen bir hattı KEŞFET › İETT Canlı'dan bul; aşağıdaki "500T" yerine o hattı sor.

## 10 dk önce
1. Backend `/health` adresini aç (Render'ı uyandır) → ai_mock:false, livekit_mock:false, desk_enabled:true.
2. Masa ekranını Batuhan'ın bilgisayarında aç, PIN ile gir (giriş tıklaması sesli uyarıyı da açar), sesi aç, sekmeyi önde tut.
3. iPhone: ses açık, izinler verilmiş (kamera, mikrofon, konuşma tanıma, konum). Mobil veri yedeği açık.
4. Sahne: durak tabelası ve kırık kaldırım fotoğrafı (çıktı).

Render uyuyup uyanınca bellekteki şikayetler sıfırlanır, 6 hazır şikayet geri gelir. Bunlar uydurmadır ve masada etiketsizdir; sorulursa bunu açıkça söyle.

## Akış
| Süre | Ne yapılır | Ne görülür / duyulur |
|---|---|---|
| 0:00–0:15 | Problem: "Görme engelli bir İstanbullu durakta, önünde kırık bir kaldırım var." | |
| 0:15–0:35 | İlk açılış: izinler → **Görme durumun** sayfasında bir seçenek işaretle → **DEVAM** | AI yanıtı bu seçime göre uyarlanır |
| 0:35–1:00 | **YARDIM İSTE** → kamerayı durak tabelasına tut | Kısa betimleme + devam sorusu, otomatik dinleme |
| 1:00–1:20 | "500T ne zaman gelir?" | Canlı İETT verisiyle yanıt |
| 1:20–1:50 | Kamerayı kaldırıma çevir: "Kaldırım ne durumda?" → "Şikayet oluştur" → özeti dinle → "Evet" | Numara okunur, ana ekrana döner |
| 1:50–2:15 | Masada yeni şikayeti aç → ekibi seç → **Onayla ve aktar** | Fotoğraf, konum, haritada iğne "Onaylandı" |
| 2:15–2:30 | Telefonda **KEŞFET** › **Şikayetlerim** ("Şikayetim ne oldu?") | "… numaralı şikayetin onaylandı, … ekibine iletildi" |
| 2:30–2:50 | Geri → **İETT Canlı** | En yakın duraklar ve gelen otobüsler |
| 2:50–3:15 | Geri → **Betimlemeli Şehir Turları** → Sultanahmet → **SESLİ DİNLE** → **DURDUR** | İlk durağın anlatımı |
| 3:15–3:50 | Ana ekrana dön → **İBB ARA** → masada **Kabul et** | Canlı görüntü, ses ve haritada konum |
| 3:50–4:00 | **ARAMAYI BİTİR** → Bitir; kapanış cümlesi | |

"Onaylandı" durumu gerçek bir İBB sistemine gitmez; sorulursa bunu açıkça söyle.

## Yedek
- Hat yakında yoksa ya da İETT yanıt vermezse o adımı atla; İETT Canlı ekranını uzun süre açık bırakma (İETT istek sınırı var).
- Canlı demo bozulursa önceden çekilmiş ekran kaydı (iPhone ekran kaydı + VoiceOver sesi açık).
