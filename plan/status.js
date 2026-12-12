window.STATUS = {
  project: "GözOl İstanbul v2", goal: "Kamerayı tut, YARDIM İSTE: AI Türkçe sesli anlatır ve sohbetle yardım eder; şikayeti İBB masasına iletir; İBB ARA ile masaya görüntülü bağlanır, görevli konumu haritada görür.", updated: "2026-12-12",
  mockup: "https://claude.ai/artifact/8Ey8Qab49UDWjgg51eqpqc",
  steps: [
    // status: todo | doing | blocked | done · title/summary in Turkish · handoff in English, at most 3 lines
    // executor: who runs it. human: true = /next stops and tells Ezgi what to do.
    { id: "00", title: "Monorepo iskeleti", phase: "Kurulum", model: "sonnet", effort: "medium", after: [], executor: "Claude Code", summary: "Expo uygulaması, FastAPI backend, masa web (desk-web), check.sh, CI, render.yaml, Atkinson fontu.", status: "done", handoff: "Skeletons: Expo SDK 58 (app/src/app/, Atkinson installed, not loaded), FastAPI backend (config.py, /health, desk_enabled = PIN 4+), Vite desk-web/.\ncheck.sh falls back to nvm Node 22 (default node is 16; prefix PATH for manual npm/npx).\nrender.yaml: gozol-api + gozol-masa; step 01 enters keys and VITE_API_URL." },
    { id: "01", title: "Render: yeni servisleri kur", phase: "Kurulum", model: "-", effort: "-", after: ["00"], executor: "Claude (proje sohbeti, tarayıcı) + Ezgi (anahtarlar)", human: true, summary: "Claude Render'da gozol-api ve gozol-masa servislerini tarayıcıdan açar; Ezgi anahtarları girer.", status: "todo", handoff: "" },
    { id: "02", title: "Backend: AI yardım oturumu (/assist)", phase: "Backend", model: "sonnet", effort: "medium", after: ["00"], executor: "Claude Code", summary: "Foto + soru → kısa Türkçe yanıt + devam sorusu; oturum geçmişi; Haiku önce, zor ise Sonnet.", status: "todo", handoff: "" },
    { id: "03", title: "Backend: şikayetler + masa API + örnek veri", phase: "Backend", model: "sonnet", effort: "medium", after: ["02"], executor: "Claude Code", summary: "Oturumdan şikayet taslağı (Sonnet), kareler + konum; masa listele/düzenle/onayla/reddet; 6 örnek şikayet.", status: "todo", handoff: "" },
    { id: "04", title: "Backend: görüntülü arama + konum", phase: "Backend", model: "sonnet", effort: "medium", after: ["03"], executor: "Claude Code", summary: "Arama kuyruğu, LiveKit token, konum güncellemesi, masa kabul/bitir.", status: "todo", handoff: "" },
    { id: "05", title: "Masa web: şikayet akışı, arama, harita", phase: "Masa", model: "sonnet", effort: "medium", after: ["03", "04"], executor: "Claude Code", summary: "PIN girişi; sağda şikayet akışı + detay; gelen arama, LiveKit görüntü, Leaflet haritada konum.", status: "todo", handoff: "" },
    { id: "06", title: "Uygulama: tasarım, izinler, ana ekran", phase: "Uygulama", model: "sonnet", effort: "high", after: ["00"], executor: "Claude Code", summary: "Renk/font/BigButton (kontrast testi), VoiceOver yardımcıları, izin ekranı, kamera üstünde YARDIM İSTE + İBB ARA.", status: "todo", handoff: "" },
    { id: "07", title: "Uygulama: Yardım iste sohbet ekranı", phase: "Uygulama", model: "sonnet", effort: "high", after: ["02", "06"], executor: "Claude Code", summary: "Gördüğünü söyler, devam sorusu sorar, otomatik dinler; KONUŞ / ŞİKAYET OLUŞTUR / İBB ARA.", status: "todo", handoff: "" },
    { id: "08", title: "Uygulama: şikayet akışı", phase: "Uygulama", model: "sonnet", effort: "medium", after: ["03", "07"], executor: "Claude Code", summary: "Kısa sesli özet + 'fotoğraf ve konum eklenecek, onaylıyor musun?' → gönder, numarayı oku.", status: "todo", handoff: "" },
    { id: "09", title: "Uygulama: İBB görüntülü arama", phase: "Uygulama", model: "sonnet", effort: "medium", after: ["04", "06"], executor: "Claude Code", summary: "LiveKit ile arka kamera, konum gönderimi, ARAMAYI BİTİR + onay penceresi, Magic Tap.", status: "todo", handoff: "" },
    { id: "10", title: "Demo hazırlığı, erişilebilirlik denetimi, belgeler", phase: "Yayın", model: "sonnet", effort: "medium", after: ["05", "08", "09"], executor: "Claude Code", summary: "VoiceOver/Dynamic Type denetimi, hata yolları, kurulum ve demo belgeleri.", status: "todo", handoff: "" },
    { id: "99", title: "Bağımsız son kontrol (Faz 1)", phase: "Yayın", model: "sonnet", effort: "medium", after: ["10", "01"], executor: "Claude Code", summary: "G1–G14 tek tek kontrol, CI yeşil, Render /health.", status: "todo", handoff: "" },
    { id: "M1", title: "Prototip iPhone'da açılır (Ezgi)", phase: "Yayın", model: "-", effort: "-", after: ["99", "01"], executor: "Ezgi, Mac + Xcode (Claude Code komutları çalıştırabilir)", human: true, summary: "Development build, VoiceOver açık uçtan uca test + docs/A11Y-TESTS.md senaryoları (az görme, büyük yazı, renk körlüğü, parlak ışık…). Faz 1 burada biter.", status: "todo", handoff: "Needs: Mac with macOS Tahoe 26.2+ and Xcode 26.4+, iPhone in Developer Mode, Render services from 01. Steps in docs/MAC-IOS.md." },
    { id: "20", title: "Faz 2: canlı İETT otobüs bilgisi", phase: "Faz 2", model: "sonnet", effort: "high", after: ["M1"], executor: "Claude Code (ağ testi Ezgi'nin Mac'inde)", summary: "Durak tabelası görülünce gelecek otobüsleri canlı okur. Mutlaka eklenecek.", status: "todo", handoff: "" },
    { id: "21", title: "Faz 2: çevrim dışı metin okuma (OCR)", phase: "Faz 2", model: "sonnet", effort: "medium", after: ["M1"], executor: "Claude Code", summary: "İnternet yokken Apple Vision ile yazıları okur.", status: "todo", handoff: "" }
  ],
  open: [
    "Hackathon kuralı: uygulama kodu etkinlikte bu promptlarla yazılır; prova reposundan kod kopyalanmaz.",
    "Mac: Expo SDK 58 için Xcode 26.4+ ve macOS Tahoe 26.2+ gerekli. Yedek: Batuhan'ın Mac'i.",
    "İETT canlı veri servisi etkinlik ağından yanıt veriyor mu? (Faz 2, adım 20)"
  ],
  metrics: [],
  reports: []
};
