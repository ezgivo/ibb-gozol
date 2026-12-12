window.STATUS = {
  project: "GözOl İstanbul", goal: "Kamerayı tut, sesle sor: Türkçe sesli betimleme; emin değilse gönüllüye görüntülü bağlan; internet yoksa metin oku.", updated: "2026-12-12",
  steps: [
    // status: todo | doing | blocked | done · title in the user's language · handoff in English, at most 3 lines
    { id: "00", title: "Monorepo iskeleti", phase: "Kurulum", model: "haiku", effort: "low", after: [], status: "todo", handoff: "" },
    { id: "01", title: "Backend: /describe (Claude görüntü)", phase: "Backend", model: "sonnet", effort: "medium", after: ["00"], status: "todo", handoff: "" },
    { id: "02", title: "Güven, kritik konu, model yönlendirici", phase: "Backend", model: "sonnet", effort: "medium", after: ["01"], status: "todo", handoff: "" },
    { id: "03", title: "Uygulama: ana ekran, kamera, sesli soru", phase: "Uygulama", model: "sonnet", effort: "high", after: ["02"], mode: "plan-first", status: "todo", handoff: "" },
    { id: "04", title: "İnsana bağlanma: çağrı kuyruğu + gönüllü paneli", phase: "Backend", model: "sonnet", effort: "medium", after: ["02"], status: "todo", handoff: "" },
    { id: "05", title: "Uygulama: görüntülü görüşme ekranı", phase: "Uygulama", model: "sonnet", effort: "medium", after: ["03", "04"], status: "todo", handoff: "" },
    { id: "06", title: "Çevrim dışı yedek (cihaz üstü OCR)", phase: "Uygulama", model: "sonnet", effort: "medium", after: ["03"], status: "todo", handoff: "" },
    { id: "07", title: "İBB durak verisi (gerçek İETT + örnek yedek)", phase: "Backend", model: "sonnet", effort: "medium", after: ["02"], status: "todo", handoff: "" },
    { id: "08", title: "Demo hazırlığı ve kurulum belgeleri", phase: "Yayın", model: "sonnet", effort: "medium", after: ["05", "06", "07"], status: "todo", handoff: "" },
    { id: "99", title: "Bağımsız son kontrol", phase: "Yayın", model: "sonnet", effort: "medium", after: ["08"], status: "todo", handoff: "" },
    { id: "M1", title: "iPhone'da gerçek anahtarlarla test (Ezgi)", phase: "Yayın", model: "insan", effort: "-", after: ["99"], human: true, status: "todo", handoff: "Needs: Mac with macOS Tahoe 26.2+ and Xcode 26.4+, iPhone (Developer Mode), Anthropic key; LiveKit + Render optional. Steps in docs/SETUP-EZGI.md and docs/MAC-IOS.md." },
    { id: "09", title: "Faz 2: sesli sohbet modu (devam soruları)", phase: "Faz 2", model: "sonnet", effort: "medium", after: ["M1"], mode: "plan-first", status: "todo", handoff: "" }
  ],
  open: [
    "Hackathon kuralı: uygulama kodu etkinlikte bu promptlarla yazılır; prova reposundan kod kopyalanmaz.",
    "Mac: Expo SDK 58 için Xcode 26.4+ ve macOS Tahoe 26.2+ gerekli. Yedek: Batuhan'ın Mac'i.",
    "İETT servisi 11 Aralık'ta Ezgi'nin Mac'inden zaman aşımına düştü; etkinlikte tekrar denenecek.",
    "Su baskını / elektrik riski uyarısı Faz 3+ (veri seti kapsamı belirsiz)."
  ],
  metrics: [],
  reports: []
};
