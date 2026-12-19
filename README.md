# GözOl

**Görme engelli ve az gören İstanbullular için sesli, kamera tabanlı yardım asistanı.**

> ⚠️ **Prototip / pilot çalışmasıdır, genel kullanıma açık değildir.** Uygulama mağazalarda yoktur, herkesin indirip kullanabileceği bir hizmet sunmaz. Yapay zekâ yanılabilir: GözOl'a **güvenlik açısından kritik hiçbir konuda** (karşıdan karşıya geçme, ilaç, tehlike algılama vb.) güvenmeyin.
>
> ℹ️ **GözOl resmi bir İBB ürünü değildir.** İstanbul Büyükşehir Belediyesi tarafından geliştirilmemiş, onaylanmamış ya da desteklenmemiştir. İBB'ye sunulmak üzere bir proje önerisi hazırlanmaktadır; süreç devam ediyor.

Tanıtım sayfası: [docs/index.html](docs/index.html) (GitHub Pages açıldığında `https://ezgivo.github.io/ibb-gozol/`).

## GözOl nedir?

GözOl, telefon kamerasını görme engelli kullanıcı için "ikinci bir göz"e dönüştürmeyi amaçlayan, sesle kullanılan bir iPhone uygulaması prototipidir. Ana ekranda iki büyük buton vardır:

- **YARDIM İSTE:** Kameranın gördüğünü yapay zekâ Türkçe ve sesli anlatır: tabela, yazı, durak, engel, ortam. Kullanıcı sesli soru sorarak sohbeti sürdürür. Yakındaki İETT duraklarını da söyler.
- **ŞİKAYET OLUŞTUR:** Kaldırımdaki engel, bozuk sarı çizgi gibi sorunlar için kısa bir özet hazırlanır; kullanıcı onaylarsa fotoğraf ve konumla birlikte bir destek masasına iletilir.
- **CANLI YARDIM (İBB ARA):** Kullanıcı bir destek görevlisine görüntülü bağlanır; görevli kamerayı görür ve arayanın konumunu haritada izler. Uzun vadeli hedef, bu masanın belediye görevlileri ya da gönüllüler tarafından yürütülmesidir.

Uygulama baştan sona VoiceOver ile kullanılacak şekilde tasarlandı: büyük dokunma alanları, yüksek kontrast, Türkçe sesli etiketler, Atkinson Hyperlegible yazı tipi.

## Nasıl başladı?

GözOl, **Tech Istanbul Yapay Zekâ Hackathonu**'nda (12–13 Aralık 2026) ortaya çıktı. Bugün **gönüllülük esasıyla** geliştirilen, kâr amacı gütmeyen bir projedir. Şu anda İstanbul Büyükşehir Belediyesi'ne sunulmak üzere bir **proje önerisi yazılmaktadır**; amaç, uygulamayı görme engelli dernekleri ve kullanıcılarla birlikte güvenli bir pilot çalışmayla denemektir.

**Kurumlar ve dernekler:** Pilot çalışmaya katılmak, geri bildirim vermek ya da iş birliği yapmak isterseniz bu repoda bir [issue](https://github.com/ezgivo/ibb-gozol/issues) açın veya GitHub üzerinden [@ezgivo](https://github.com/ezgivo) ile iletişime geçin.

## Kullanılan teknolojiler

- **[Claude](https://www.anthropic.com/claude) (Anthropic):** görüntüyü anlatma, sohbet, şikayet özeti (Claude Haiku ve Sonnet modelleri).
- **[ElevenLabs](https://elevenlabs.io):** doğal Türkçe seslendirme.
- **[fal](https://fal.ai):** tanıtım ve tasarım görselleri.
- **LiveKit:** görüntülü canlı yardım görüşmesi.
- **Expo / React Native** (iOS uygulaması), **FastAPI** (sunucu), **React + Vite** (destek masası ekranı).

## Repo yapısı

| Klasör | Ne |
|---|---|
| `app/` | Expo (React Native) iOS uygulaması |
| `backend/` | FastAPI: `/assist`, `/complaints`, `/calls`, `/desk/*`, `/health` |
| `desk-web/` | Destek masası ekranı (React + Vite) |
| `docs/` | Tanıtım sayfası, kurulum, demo, erişilebilirlik testleri |
| `plan/` | Hackathon sırasında kullanılan geliştirme planı ve adımlar |

## Geliştiriciler için

```bash
scripts/check.sh all                 # backend + masa + uygulama kontrolleri
cd backend && cp .env.example .env   # anahtarlar yalnızca .env'e yazılır, repoya girmez
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/uvicorn main:app --reload
cd desk-web && npm ci && npm run dev # .env.example -> .env; backend'de DESK_PIN gerekli
```

Anahtar girilmezse sunucu "mock" modda örnek yanıtlarla çalışır. Telefona kurulum: [docs/MAC-IOS.md](docs/MAC-IOS.md) (macOS Tahoe 26.2+, Xcode 26.4+, development build).

Mimari özet:
```
iPhone (Expo) --foto+soru--> FastAPI /assist --> Claude (Haiku; zor durumda Sonnet) --> ElevenLabs ses
     | ŞİKAYET OLUŞTUR --> /complaints --> destek masası (desk-web, PIN ile)
     | CANLI YARDIM   --> /calls (LiveKit) <--> desk-web: görüntü + harita
```
Fotoğraflar sunucuda diske yazılmaz; uygulama kullandıktan sonra telefondaki kopyayı siler. Veriler yalnızca sunucu belleğinde tutulur.

## Lisans

Tüm hakları saklıdır ([LICENSE](LICENSE)). Kod yalnızca incelemek için yayımlanmıştır; yazılı izin olmadan kullanılamaz, kopyalanamaz veya dağıtılamaz. İş birliği için iletişime geçin.

---

## English

**GözOl** ("be my eye") is a voice-first iPhone prototype that helps blind and low-vision people in Istanbul: it describes the camera view in Turkish using AI, keeps a spoken conversation, lets users report accessibility problems, and connects them to a human helper over live video.

- **Prototype only, not for general use.** It is not in any app store. AI can be wrong: do not rely on GözOl for anything safety-critical.
- **Not an official İBB (Istanbul Metropolitan Municipality) product**, and not endorsed by İBB. A project proposal to İBB is being prepared.
- Started at the Tech Istanbul AI Hackathon (December 2026); now a **volunteer-driven, non-profit project**.
- Built with **Claude (Anthropic)**, **ElevenLabs**, **fal**, LiveKit and Expo.
- **All rights reserved** (see [LICENSE](LICENSE)): source is published for viewing only.
- Institutions and associations interested in a pilot: please open an [issue](https://github.com/ezgivo/ibb-gozol/issues) or contact [@ezgivo](https://github.com/ezgivo).
