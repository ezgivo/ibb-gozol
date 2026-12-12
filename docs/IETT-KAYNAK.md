# İETT varış bilgisinin kaynağı (adım 50, 12 Aralık 2026)

## Sonuç
Durağa varış süresi veren, belgelenmiş ve üçüncü taraf kullanımına açık bir İETT API'si **doğrulanamadı**.
Uygulama resmi tahmin kullanmaz: süre, canlı araç konumundan hesaplanır ve her zaman "yaklaşık" okunur.
"Otobüsüm Nerede?" sayfası ya da uygulaması kazınmadı, iç uç noktaları incelenmedi.

## Bakılan yerler
- İBB Açık Veri, İETT web servisi veri seti: https://data.ibb.gov.tr/en/dataset/iett-ibb-web-servisi
  (kaynaklar: ibb.asmx WSDL'i, kullanım dokümanı V.1.5 TR/EN). PDF metni bu Mac'te okunamadı (araç yok).
- Mac'ten, girişsiz, `?wsdl` yöntem listeleri (hepsi HTTP 200): `https://api.ibb.gov.tr/iett/` altında
  `UlasimAnaVeri/HatDurakGuzergah.asmx`, `ibb/ibb.asmx`, `FiloDurum/SeferGerceklesme.asmx`,
  `UlasimDinamikVeri/Duyurular.asmx`, `UlasimAnaVeri/PlanlananSeferSaati.asmx`.
  Hiçbirinde varış tahmini yöntemi yok (planlanan sefer saati tarifedir, tahmin değildir).
- Web araması: belgelenmiş bir varış süresi API'si çıkmadı; "Otobüsüm Nerede" yalnızca uygulama/sayfa olarak sunuluyor
  (https://iett.istanbul/WMyBus). Uygulamanın kullandığı servis için açık belge bulunamadı.

## Kullanılan yöntemler (SOAP 1.1, anahtar yok)
`GetDurak_json`, `DurakDetay_GYY`, `GetHatOtoKonum_json` (saatte 100 istek; uygulama 80'de durur),
`GetDuyurular_json`. Hepsi Mac'ten erişilebilir: evet. iPhone ağlarından erişim: M30'da doğrulanacak.

## Kullanım koşulu
İBB Açık Veri Lisansı (https://data.ibb.gov.tr/license): ticari ve ticari olmayan kullanım serbest, kaynak
gösterilmeli, resmi onay izlenimi verilmemeli, veri "olduğu gibi". Atıf metni uygulamada İETT Canlı ekranının altında.

## Resmi tahmin istenirse
İETT'den (iett@iett.gov.tr) belgelenmiş erişim istenmeli; dışarıya mesaj Ezgi'nin onayıyla gönderilir.
