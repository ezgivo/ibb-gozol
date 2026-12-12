# Mac'te derleme ve iPhone'a kurulum (ücretsiz Apple ID)

**Gereken:** macOS Tahoe 26.2+ ve Xcode 26.4+ (Expo SDK 58 şartı). Telefonda **development build** kullanılır; Expo Go çalışmaz.

## İlk kurulum
```bash
git clone https://github.com/ezgivo/ibb-gozol.git
cd ibb-gozol/app
npm ci
cp .env.example .env
# .env içinde EXPO_PUBLIC_API_URL = Render backend adresi (https://...onrender.com)
#   Yerel backend ile denemek için Mac'in IP'si: http://192.168.x.x:8000 (localhost telefonda çalışmaz)
npx expo prebuild --clean          # ios/ klasörünü üretir (pod install dahil)
```
iPhone'u kabloyla bağla, telefonda **"Bu bilgisayara güven"** de. Telefonda Ayarlar → Gizlilik ve Güvenlik → **Geliştirici Modu**'nu aç (telefon yeniden başlar).

Xcode'da bir kez: Settings → Accounts → **+** → Apple ID ile giriş (ücretsiz **Personal Team**).

## İmzalama (bir kez)
```bash
open ios/GozOl.xcworkspace
```
Xcode'da sol üstte **GozOl** projesi → **Signing & Capabilities** →
- Team: **"Ezgi Alçiçek (Personal Team)"**
- Bundle Identifier `com.ezgialcicek.gozol` başka biri tarafından alınmışsa sonuna `.ezgi1` gibi bir şey ekle (aynısını `app/app.json`'da da değiştir).

## Çalıştır
```bash
npx expo run:ios --device          # cihazı listeden seç; development build kurulur ve Metro başlar
```
İlk açılışta telefonda (sertifikaya güven): Ayarlar → Genel → **VPN ve Cihaz Yönetimi** → geliştirici sertifikası → **Güven**.

Development build Mac'teki Metro sunucusuna bağlanır (aynı Wi-Fi). Demo için Mac'ten bağımsız **Release** sürümü kur:
```bash
npx expo run:ios --device --configuration Release
```

## Bilinmesi gerekenler
- Ücretsiz Apple ID kurulumu **7 gün** geçerli. Demo sabahı yeniden kurmak en güvenlisi.
- Expo Go **çalışmaz** (ses tanıma ve LiveKit yerel modül istiyor).
- `.env` değişirse uygulamayı yeniden derle (`EXPO_PUBLIC_*` derlemeye gömülür).
- VoiceOver testi: Ayarlar → Erişilebilirlik → VoiceOver (ya da yan tuşa 3 kez basma kısayolu).

## Sorun giderme
| Belirti | Çözüm |
|---|---|
| "Xcode 26.4 or later is required" / derleme Xcode sürümü hatası | macOS Tahoe 26.2+ ve App Store'dan en güncel Xcode; `sudo xcode-select -s /Applications/Xcode.app` |
| `pod install` hatası / LiveKitWebRTC bulunamadı | `cd ios && pod repo update && pod install`, sonra tekrar `npx expo run:ios --device` |
| "Untrusted Developer" | VPN ve Cihaz Yönetimi'nden sertifikaya güven |
| "No profiles for ..." / imza hatası | Xcode'da Team = Personal Team; bundle ID'yi benzersiz yap |
| Cihaz listede yok | Kablo + Güven + Geliştirici Modu; Xcode → Window → Devices'ta görünmeli |
| Uygulama "Sunucuya ulaşılamadı" diyor | `EXPO_PUBLIC_API_URL` doğru mu, `/health` açılıyor mu (Render uyuyor olabilir) |
| Release sürümü sunucuya bağlanmıyor (yerel IP ile) | Yerel ağ izni: Ayarlar → GözOl → Yerel Ağ; demo için Render HTTPS adresini kullan |
| Ses tanıma Türkçe çalışmıyor | Ayarlar → Genel → Klavye → Dikte açık olmalı; Türkçe dikte dili ekli olmalı |
