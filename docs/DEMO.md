# Demo senaryosu (3 dk) ve hazırlık

## 10 dk önce
1. Backend `/health` adresini aç (Render'ı uyandır) → ai_mock:false, livekit_mock:false.
2. Gönüllü panelini Batuhan'ın bilgisayarında aç, PIN ile gir, sesi aç.
3. iPhone: Release sürümü kurulu, ses açık, sessiz mod kapalı. Mobil veri yedeği açık.
4. Test nesneleri masada: durak tabelası fotoğrafı (çıktı), ilaç kutusu, fatura.

## Akış
1. **Problem (30 sn):** "Görme engelli bir İstanbullu durağa geldi; hangi otobüsün geldiğini bilmiyor."
2. **Bulut betimleme (45 sn):** Sor → "Bu durakta ne yazıyor?" → tabela okunur, (İBB verisi eklendiyse) hatlar söylenir.
3. **Güven + kritik konu (30 sn):** İlaç kutusu → "Bu ilaç ne?" → yanıt + "İnsana bağlanmak ister misiniz?"
4. **İnsana bağlanma (45 sn):** "İnsana bağlan" → panelde çağrı + bip → Batuhan "Kabul et" → canlı görüntü ve ses → "Görüşmeyi bitir".
5. **Çevrim dışı (30 sn):** Uçak modu → Sor → "Çevrim dışı moddasınız, sadece metin okuyabilirim" + metin.
6. **Kapanış (15 sn):** "Gerçek bir iOS uygulaması; App Store'a çıkmaya hazır" + yol haritası.

## Yedek
Canlı demo bozulursa önceden çekilmiş ekran kaydı (iPhone ekran kaydı + VoiceOver sesi açık).
