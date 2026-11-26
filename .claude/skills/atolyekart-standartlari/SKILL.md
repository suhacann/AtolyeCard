---
name: atolyekart-standartlari
description: AtölyeKart projesinin bileşen standartları ve webhook payload formatı. AtölyeKart'ta yeni React bileşeni yazarken, mevcut bir bileşeni değiştirirken, ürün verisine alan eklerken ya da sipariş / stok bildirimi gibi bir webhook gönderirken kullan.
---

# AtölyeKart standartları

## 1. Bileşen standartları

### Dosya ve isimlendirme
- Her bileşen kendi dosyasında: `src/components/BilesenAdi.jsx`, PascalCase, `export default function BilesenAdi`.
- Veri ve yardımcı fonksiyonlar `src/data/` altında, bileşen dosyalarında veri tutulmaz.
- Kod (değişken, fonksiyon, prop adı) İngilizce; ekranda görünen metinler ve yorumlar Türkçe.

### Ürün verisi
- Tek kaynak `src/data/products.js`. Ürünü bileşene her zaman tek bir `product` objesi olarak ver (`<ProductCard product={p} />`), alanları tek tek prop yapma.
- Listelerde `key` olarak her zaman `product.id` kullan, dizi index'i kullanma.
- Fiyat veride sayıdır; ekranda `tr-TR` biçimiyle ve sonuna ` ₺` eklenerek gösterilir (`1.450 ₺`).
- Ürüne yeni alan eklersen `src/data/validateProducts.js` içindeki kontrolü de güncelle.

### Stil
- Tüm stiller `src/index.css` içinde, düz CSS. Inline `style` ve CSS kütüphanesi kullanma.
- Sınıf adları bileşen adından türetilir, BEM tarzı: blok `.product-card`; bileşenin içindeki öğe `.product-card__price`; durum `.product-card--sold-out`. Başlık gibi düz etiketler için `.product-card h3` da olur. Sayfa iskeleti (`App.jsx`'teki header/main/footer) `site-` önekini kullanır: `.site-header`, `.site-footer`.
- Renk paleti ahşap/toprak tonları: koyu kahve `#5a3d28`, metin `#3b2a1e`, vurgu `#8a5a2b`, kart zemini `#fffaf2`, sayfa zemini `#f6f0e6`, kenarlık `#e2d3bd`, vurgulu kenarlık (hover) `#c9a67e`, soluk metin `#7a6652`. Bunların dışında renk kullanma.
- Tasarım değişikliği istendiğinde ürün verisine ve bileşen prop'larına dokunma.

### Formlar
- Kontrollü input (`useState`), her input'un bir `<label>`'ı olur.
- Gönderim sırasında buton devre dışı ve metni "Gönderiliyor…" olur.
- Kişisel veri toplayan her formda `ConsentCheckbox` (KVKK açık rıza, `required`) bulunur; metni (children) toplanan verileri, amacı ve rızanın kapsamını söyler (sözleşmeye dayanan işleme için rıza istenmez; siparişte rıza yalnız yurt dışı aktarım içindir), Aydınlatma Metni'ne (`#gizlilik`, `PrivacyPolicy`) bağlantı verir. Toplanan veri ya da amaç değişirse `PrivacyPolicy` de güncellenmeli.
- Başarıda ekranda Türkçe onay mesajı, hatada "Bir sorun oldu, lütfen tekrar deneyin." gösterilir. Hata sessizce yutulmaz.

### Mobil (`mobile/`, Expo + React Native)
- Ortak veri ve kurallar yalnızca `mobile/src/shared.js` üzerinden `../src/data`'dan alınır; mobilde kopya tutulmaz (`metro.config.js` bu klasörü `watchFolders`'a ekler). `src/data`'ya yeni bir ortak dosya eklenirse `shared.js`'ten dışa aktar.
- Gönderim `mobile/src/api.js` ile `SITE_URL + api/...`'ye (canlı Vercel API'si) yapılır; JWT, rate limit ve sunucu tarafı temizleme mobilde de geçerlidir. Uygulamada gizli değer olmaz.
- Payload'lar web'deki builder'larla kurulur; `source` mobilde de `"atolyekart-web"` (sözleşme tek değer; ayrım istenirse sözleşme, `forwardWebhook.js` ve `sanitizePayload.js` birlikte değişir).
- Bileşenler `mobile/src/components/BilesenAdi.js`, PascalCase. Stiller `StyleSheet.create`; renkler `mobile/src/theme.js`'ten (paletin aynası, palet değişirse ikisi birlikte güncellenir).
- Formlar: her alanın görünür `Text` etiketi + `accessibilityLabel`; tarayıcının `required`/`pattern` kontrolünün yerini `mobile/src/validation.js` tutar. Hermes `v` bayrağını desteklemez: `formRules.js` desenleri hem `v` hem `u` bayrağında geçerli kalmalı. Rıza kutusu `accessibilityRole="checkbox"` + etiket; Aydınlatma Metni bağlantısı sitedeki `#gizlilik`'i açar ve metin uygulamayı da kapsar.
- Gönderim durumu, hata metni ve başarı mesajları web'deki form kurallarıyla aynıdır.

## 2. Webhook formatı

### Gönderim
- Tarayıcı webhook adresini bilmez. Formlar `src/data/sendWebhook.js` → `sendWebhook(payload, token?)` ile sitenin kendi uç noktasına gönderir: `POST /api/webhook`, `Content-Type: application/json`. Yanıt `ok` değilse hata fırlatılır.
- Uç noktalar `api/` altında (Vercel fonksiyonları), asıl iş `server/handlers.js` içinde; `api/*.js` yalnızca `toVercelHandler(...)` ile sarar. Geliştirmede aynı `routes`'u `vite.config.js`'teki eklenti sunar (`npm run dev` yeterli). Yeni uç nokta: handler'ı `server/handlers.js`'e yaz, `routes`'a ekle, `api/` altına ince bir dosya aç.
- **JWT (sipariş):** `OrderForm` göndermeden önce `fetchOrderToken()` ile `GET /api/order-token`'dan token alır ve `sendWebhook(payload, token)` ile `Authorization: Bearer <token>` başlığında gönderir. Sunucu `order_created` isteğini geçerli token olmadan 401 ile reddeder. Token HS256, 15 dk geçerli, `JWT_SECRET` ile imzalanır ve **tek kullanımlıktır** (`jti`; ikinci kullanımda 401) (`server/orderToken.js`). Bu yüzden istemci her gönderimde yeni token alır, token'ı saklayıp yeniden kullanmaz. Stok bildirimi token istemez. Token payload'a girmez; payload sözleşmesi değişmez.
- **Rate limit:** `/api/webhook` ve `/api/order-token` IP başına dakikada 10 istek; salt okunur `/api/products` ve `/api/delivery-estimate` dakikada 60 (`READ_LIMIT`); `/api/assistant` dakikada 10. Her uç noktanın sayacı ayrı (`server/rateLimit.js`, `checkRateLimit(key, now, max)`); fazlası 429 + `Retry-After`. Sayaç bellek içi, sunucu örneği başına.
- **Asistan sohbeti:** `AssistantChat` → `src/data/assistantClient.js` → `POST /api/assistant` `{ sessionId, message, consent: true }` → `server/forwardAssistant.js` gövdeyi yeniden kurup yalnızca `{ sessionId, message }`'ı `ASSISTANT_URL`'e (n8n webhook) iletir, cevap `{ reply }`. Kurallar `formRules.js`'te (`CHAT_MESSAGE_MAX_LENGTH` 500, `SESSION_ID_PATTERN`) ve n8n'deki "Girdiyi doğrula" ile aynı. Mesaj yurt dışına (Gemini) gittiği için `ConsentCheckbox` zorunlu, sunucu `consent: true` ister. Mesaj içeriği loglanmaz. Cevap metni HTML olarak yorumlanmaz (`MessageText` yalnızca `**kalın**` ve madde ayrıştırır).
- **Salt okunur uç noktalar:** `GET /api/products` (katalog + hazırlanma/kargo kuralları) ve `GET /api/delivery-estimate?productId=&quantity=[&personalized=1][&date=YYYY-AA-GG]`. Hazırlanma/teslim kuralları tek yerde, `src/data/leadTime.js`. n8n'deki asistan araçları bunları canlı siteden çağırır; alan adlarını değiştirirsen `n8n/urun-katalogu-workflow.json` ve `n8n/teslim-tarihi-workflow.json`'u da güncelle.
- Gizli değerler sunucuda ortam değişkeninden okunur: `WEBHOOK_URL`, `JWT_SECRET`, `ASSISTANT_URL` (n8n asistanı; yalnızca geliştirmede tanımlı, tarayıcıya yalnızca açık/kapalı bilgisi `VITE_HAS_ASSISTANT` olarak girer). **`VITE_` öneki kullanma**: `VITE_` ile başlayan her değer derlenen JS'e açık metin olarak girer.
  - Geliştirme: `.env.development.local` (git'e girmez; örnek `.env.example`)
  - Production: yalnızca Vercel paneli → Settings → Environment Variables → Production
- Sunucu yalnızca sözleşmedeki iki `event`'i ve `source: "atolyekart-web"`'i kabul eder, gerisine 400 döner. Yeni event eklenirse `server/forwardWebhook.js`'teki `ALLOWED_EVENTS` de güncellenmeli.
- **Girdi temizleme:** Webhook'a giden payload tarayıcıdan geleni değil, `server/sanitizePayload.js`'in yeniden kurduğunu taşır: ürün (`productName`, stok durumu) sunucunun `products.js`'inden, metinlerden kontrol karakterleri silinir, fazladan alanlar atılır, payload yine `webhookPayloads.js` builder'larıyla kurulur. Alan kuralları (`EMAIL_PATTERN`, `PHONE_PATTERN`, `MAX_LENGTH`, `MAX_QUANTITY`) tek yerde, `src/data/formRules.js`'te; input'larda `pattern`/`maxLength`/`max` olarak da kullanılır. Desenler tarayıcıda ve sunucuda `v` bayrağıyla derlenir: karakter sınıfında `( ) + -` gibi karakterleri kaçışla yaz.
- **Güvenlik başlıkları:** `vercel.json` (CSP `'self'`; inline script/style yok). Harici kaynak (font, CDN, analitik) eklenecekse CSP de güncellenmeli.
- `/api` yalnızca Vercel'de ve geliştirmede var; GitHub Pages derlemesinde `isWebhookConfigured` false olur ve formlar gösterilmez.

### Payload sözleşmesi
Alan adları ve sırası sabittir, başka alan ekleme, hiçbirini atlama.

**Sipariş** (`event: "order_created"`)

| Alan | Tip | Not |
|---|---|---|
| `event` | string | Her zaman `"order_created"` |
| `name` | string | Formdan, zorunlu |
| `productId` | string | `product.id` |
| `productName` | string | `product.name` |
| `phone` | string | Formdan, zorunlu |
| `email` | string | Formdan, isteğe bağlı; boşsa `""` |
| `quantity` | number | Formdan, en az 1, varsayılan 1 |
| `consent` | boolean | KVKK açık rıza kutusu; her zaman `true` (sunucu `true` olmayanı 400 ile reddeder) |
| `source` | string | Her zaman `"atolyekart-web"` |

**Stok bildirimi** (`event: "stock_notification_requested"`)

| Alan | Tip | Not |
|---|---|---|
| `event` | string | Her zaman `"stock_notification_requested"` |
| `name` | string | Formdan, zorunlu |
| `productId` | string | `product.id` |
| `productName` | string | `product.name` |
| `email` | string | Formdan, zorunlu |
| `consent` | boolean | KVKK açık rıza kutusu; her zaman `true` (sunucu `true` olmayanı 400 ile reddeder) |
| `source` | string | Her zaman `"atolyekart-web"` |

Stok bildirimi formu yalnızca `inStock: false` olan ürünlerde gösterilir; sipariş butonu yalnızca `inStock: true` olanlarda.

### Örnek
```json
{
  "event": "order_created",
  "name": "Ayşe Yılmaz",
  "productId": "hus-kuksa",
  "productName": "Huş Kuksa",
  "phone": "05551234567",
  "email": "",
  "quantity": 2,
  "consent": true,
  "source": "atolyekart-web"
}
```
