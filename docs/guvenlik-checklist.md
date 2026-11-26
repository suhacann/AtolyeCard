# AtölyeKart — Deploy öncesi güvenlik checklist'i (Hafta 2.6)

Canlı: https://atolyekart-murex.vercel.app · Kontrol tarihi: Ekim 2026

| # | Madde | Durum | Kanıt |
|---|---|---|---|
| 1 | `.env` dosyası `.gitignore`'da | ✅ | `.gitignore`: `.env*` (+ `!.env.example`). `git check-ignore` ile `.env`, `.env.local`, `.env.development.local`, `.env.production.local` doğrulandı; git'te yalnızca değeri boş `.env.example` var, geçmişte secret yok |
| 2 | Tüm secret'lar Vercel Environment Variables'ta | ✅ | `WEBHOOK_URL` ve `JWT_SECRET` — Production, Sensitive. Kodda ve derlenen JS'te yok (`VITE_` öneki kullanılmıyor, canlı bundle'da arandı). Geliştirme değerleri ayrı (`.env.development.local`) |
| 3 | Gönder butonu çift gönderime kapalı | ✅ | Gönderim sırasında buton `disabled` + "Gönderiliyor…"; `handleSubmit` başında `status === 'sending'` kontrolü; başarıdan sonra form yerine onay mesajı çıkar |
| 4 | HTTPS + güvenlik başlıkları (`vercel.json`) | ✅ | HTTP → HTTPS 308 yönlendirme, HSTS (Vercel). `vercel.json`: CSP (`default-src 'self'`, inline script/style yok, `frame-ancestors 'none'`), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`. Canlıda `curl -I` ile doğrulandı; CSP altında sayfa headless Chrome'da ihlalsiz çiziliyor |
| 5 | `npm audit` temiz | ✅ | `found 0 vulnerabilities`. Önceki 34 açık yalnızca `vercel` CLI'ın alt bağımlılıklarındaydı; CLI projeden çıkarıldı, deploy `npx --yes vercel --prod` |
| 6 | Form girdileri sanitize ediliyor | ✅ | Sunucu `server/sanitizePayload.js`: ürün adı/stok sunucu verisinden, ad ≤80, telefon deseni, e-posta deseni ≤254, adet tam sayı 1–99; kontrol/yön karakterleri silinir; fazladan alanlar atılır; payload yeniden kurulur. Tarayıcıda aynı kurallar `pattern`/`maxLength`/`max`. React çıktıyı zaten kaçışlar. Ek: sipariş JWT ile korunur, `/api/*` IP başına 10 istek/dk |
| 7 | KVKK rıza checkbox'ı + Privacy Policy yayında | ✅ (taslak) | İki formda zorunlu rıza kutusu; payload'da `consent: true`, sunucu zorunlu tutar. Aydınlatma metni `/#gizlilik`. Veri sorumlusu, bildirim hizmeti ve saklama süresi yer tutucu olarak duruyor; gerçek kullanımdan önce doldurulmalı ve hukukçuya kontrol ettirilmeli (KVKK m. 9, 2024 değişikliği) |
| 8a | Claude denetimi: kritik bulgu yok | ✅ | `standart-denetcisi` güvenlik taraması: kritik/yüksek bulgu yok. Orta/düşük bulgulardan düzeltilenler: token uç noktasına rate limit, genişletilmiş karakter temizliği, açık event kontrolü, aralıklı sayaç temizliği, loglarda host sızıntısı |
| 8b | Strix taraması: kritik bulgu yok | ✅ | Strix 1.7.0, `quick` mod, model `gemini/gemini-3.1-pro-preview`, maliyet 1,85 $. Hedef: git'te izlenen kodun temiz kopyası (`.env` dosyaları hariç), canlı sisteme istek yasak. Sonuç: **kritik/yüksek yok**, 1 orta: JWT tekrar kullanımı (token 15 dk içinde birden çok siparişte kullanılabiliyordu) — **düzeltildi**, token artık tek kullanımlık (`jti`). XSS/injection/yapılandırma: sorun bulunmadı |
| 9 | Final: asistan sohbeti (`/api/assistant`) | ✅ (yerel) | n8n adresi (`ASSISTANT_URL`) yalnızca sunucuda; tarayıcıya yalnızca açık/kapalı bilgisi girer. Sunucu gövdeyi yeniden kurar (oturum kimliği deseni, mesaj ≤500, kontrol karakterleri silinir), `consent: true` zorunlu (Gemini'ye yurt dışı aktarım), dakikada 10 istek, 60 sn zaman aşımı, mesaj loglanmaz. Cevap HTML olarak yorumlanmaz. n8n'de başarılı sohbetlerin verisi saklanmaz, Redis hafızası 24 saat. Canlıda kapalı (503) |

## Bilinen sınırlar (kabul edildi)

- Rate limit sayacı bellek içi, sunucu örneği başına; kesin sınır için ortak depo (ör. Upstash Redis) gerekir.
- JWT kimlik kanıtı değildir (site herkese açık); webhook'a doğrudan istek atmayı zorlaştırır. Strix'in bulduğu tekrar kullanım düzeltildi: token tek kullanımlık (`jti`). Harcanan token listesi rate limit gibi sunucu örneği başına bellekte tutulur.
- CSP yalnızca Vercel'de geçerli; GitHub Pages kopyasında başlık yok (orada form da yok).
- Mobil uygulama (`mobile/`, Expo SDK 57): `npm audit` 22 açık (7 orta, 15 yüksek) — tümü `expo`/`react-native` alt bağımlılıklarında (çoğu `@expo/cli` geliştirme araçları). En güncel SDK kullanılıyor; `audit fix --force` sürüm düşürür. Expo güncellemesi beklenecek. Uygulamada gizli değer yok; istekler web ile aynı API korumalarından geçer.
