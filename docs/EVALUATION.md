# Plan değerlendirmesi (2026-12-09)

Plan güçlü: kapsam net, "mutlaka / olursa iyi / kapsam dışı" ayrımı doğru, riskler jüri sorularına hazır. Aşağıdakiler plana eklenen düzeltmeler ve dikkat edilecek riskler.

## Kritik riskler
1. **Önceden yazılmış kod yasağı.** 9 Aralık prova reposundan kod taşınmadı; bu repoda uygulama `plan/prompts/` ile etkinlikte yazılır. Promptlar bunun için adım adım yazıldı.
2. **"Projenin çoğunu yapay zekâya yazdırmayın" kuralı.** Etkinlikte promptları tek tek verin, kodu okuyun, küçük düzeltmeleri elle yapın, sunumda "Claude Code'u asistan olarak kullandık" deyin. `/next auto` provada hız içindi; etkinlikte adım adım `/next` daha uygun.
3. **Cihaz şartları.** Ses tanıma, kamera, LiveKit ve OCR yalnızca iPhone'da doğrulanabilir. Expo SDK 58 → Xcode 26.4+ → macOS Tahoe 26.2+. Development build, Expo Go değil. İlk iş: Mac'te kurulum (docs/MAC-IOS.md).

## Provadan öğrenilenler (9–11 Aralık)
- Bulut ortamında api.expo.dev engelli: `EXPO_OFFLINE=1 npx expo install …`.
- İETT SOAP servisi buluttan ve 11 Aralık'ta Ezgi'nin Mac'inden yanıt vermedi; örnek veri yedeği şart (adım 07).
- Gerçek SDK ile bir "tel testi" (istek gövdesi + structured output parse) mock testlerin kaçırdığı hataları yakalar; adım 01'de ekleyin.
- Render `main` dalını deploy eder; çalışmayı PR ile main'e alın.
- Faz 2: sesli sohbet modu (adım 09). Su baskını/elektrik uyarısı Faz 3+.

## Plana eklenen teknik düzeltmeler
| Konu | Plandaki | Değişiklik | Neden |
|---|---|---|---|
| JSON yanıt | Promptta JSON iste | Yapılandırılmış çıktı (`messages.parse` + Pydantic) | JSON hiç bozulmaz |
| Yönlendirici | Belirsiz | Anahtar kelime tabanlı | Ek model çağrısı yok, hızlı, ücretsiz |
| Kritik konu | Model karar verir | Model **veya** anahtar kelime kuralı; yanıtta daha dar liste | Model atlarsa da yakalanır; "araba" gibi sıradan kelimeler tetiklemez |
| Fotoğraf | Ham fotoğraf | Cihazda 1280 px JPEG | 3–5 kat daha hızlı ve ucuz |
| Kamera çakışması | Yok | Görüşmede expo-camera kapanır, LiveKit arka kamerayı açar | iOS'ta tek kamera oturumu |
| VoiceOver + TTS | expo-speech | VoiceOver açıksa VoiceOver duyurusu | İki ses üst üste binmesin |
| Mikrofon izni | — | expo-camera eklentisine de aynı Türkçe metin | `false` verilince NSMicrophoneUsageDescription siliniyordu (prebuild ile yakalandı) |
| Gönüllü paneli | Herkese açık | PIN (`X-Volunteer-Pin`) | Rastgele kişiler çağrı kabul edemesin |
| Maliyet koruması | — | IP başına dakikada 30 istek | Kredi yanlışlıkla bitmesin |
| Anahtarsız çalışma | — | Mock mod (`/health` gösterir) | Anahtar gelmeden her şey denenebilir |
| Faz sırası | 5, 4b'den önce | 07 (İBB) 02'den sonra paralel | Bağımsız, küçük adım |
| Deployment target | — | iOS 16.4 | Expo SDK 58 alt sınırı |

## Kalan riskler ve önlemler
| Risk | Önlem |
|---|---|
| Render ücretsiz katman uyuyor (ilk istek 30–50 sn) | Demodan önce `/health`; gerekirse Railway veya ücretli plan |
| Çağrı kuyruğu bellekte | Tek sunucu örneği; yeniden başlatma kuyruğu sıfırlar (MVP için kabul) |
| `tr-TR` ses tanıma internet isteyebilir | Çevrim dışında soru sormadan doğrudan metin okunur |
| `expo-text-extractor` SDK 58 ile cihazda denenmedi | Derlenmezse kaldırma adımları docs/MAC-IOS.md'de |
| Etkinlik Wi-Fi'ı zayıf | Mobil veri yedeği + ekran kaydı yedeği |
| Ücretsiz Apple ID 7 gün | Demo sabahı yeniden kur |
| Örnek İBB verisi uydurma | Gerçek İETT CSV'si eklenmeden demoda "hatlar" iddiası yapılmamalı |
