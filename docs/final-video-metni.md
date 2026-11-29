# Final videosu — AtölyeKart Asistanı

En fazla 5 dakika · Sıra: **Demo (~2 dk) → Mimari (~2 dk) → Kararlar + süreç (~1 dk)**

Metin konuşma dilinde; okumak yerine ana cümleleri kendi ağzınla söyle. Köşeli parantezler ekranda ne yapacağını gösterir.

---

## Kayıttan önce (hazırlık, kayda girmez)

1. Docker Desktop açık; `n8n`, `qdrant`, `redis` konteynerleri çalışıyor (`docker ps`).
2. Proje klasöründe `npm run dev` → http://localhost:5173 açılıyor, sağ altta "Atölyeye sorun" görünüyor.
3. Tarayıcıda sekmeler:
   - Sekme 1: http://localhost:5173 (sohbet kutusunda "Yeni sohbet" ile temiz başla)
   - Sekme 2: n8n → **AtölyeKart · Asistan · Webhook + Agent** (editör, tüm node'lar ekrana sığacak şekilde)
   - Sekme 3: n8n → **AtölyeKart · Ortak · Teslim tarihi (sub)**
   - Sekme 4: Google Sheet → **Hatalar** sekmesi
4. Terminalde hata demosu komutu hazır (yalnızca Enter'a basılacak):
   ```
   curl -s -X POST "http://localhost:5678/webhook/atolyekart-asistan?hataTesti=1" -H 'Content-Type: application/json' -d '{"sessionId":"video-hata-testi","message":"Kargo ücretsiz mi?"}'
   ```
5. Google Sheets bağlantısı canlı mı? (7 günde bir düşüyor; n8n → Credentials → test et.) Düşükse hata demosu Sheet'e yazamaz.
6. Bir kez prova et: ilk Gemini çağrısı biraz yavaş olabilir, ısınsın.

---

## 1. Demo (~2 dk)

**[Sekme 1, site açık]**

> Bu AtölyeKart: el yapımı ahşap kuksa ve kaşık satan küçük bir atölyenin sitesi. Altı hafta boyunca BizCard'a paralel kurdum; finalde parçaları tek bir asistanda birleştirdim. Ziyaretçi sağ alttan atölyeye soru soruyor.

**[“Atölyeye sorun” → rıza kutusu → Sohbete başla]**

> Mesajlar yapay zekâ hizmetine, yani yurt dışına gittiği için önce açık rıza istiyorum; KVKK'yı ilk haftadan beri formlarda da böyle uyguluyorum.

**[Soru 1 — sektöre özel özellik, örnek soru düğmesine tıkla → Gönder]** "Bugün 2 kuksa sipariş versem ne zaman elimde olur?"

> Bu benim sektöre özel özelliğim. El yapımı olduğu için her ürünün bir hazırlanma süresi var. Asistan tahmin etmiyor, hesaplıyor: hafta sonlarını ve resmî tatilleri atlayıp kargoya veriliş gününü ve teslim aralığını gün adıyla veriyor. Sonda "teslim hesabı" diye kaynağını da söylüyor.

**[Soru 2 — RAG + hafıza, elle yaz; düğmedeki "Kuksa bulaşık…" sorusunu kullanma, hafızayı göstermez]** "Peki onu bulaşık makinesinde yıkayabilir miyim?"

> "Onu" dedim, kuksayı kastettiğimi hafızadan anladı. Cevabı da kafasından değil, atölyenin bakım rehberinden buldu; altta belgenin adı ve sürümü yazıyor.

**[Soru 3 — katalog, mesaj kutusunun üstündeki düğmeye tıkla → Gönder]** "Hangi ürünler stokta?"

> Ürün, fiyat ve stok bilgisi sitenin kendi ürün listesinden geliyor. Stoktakileri fiyatıyla sayıyor; tükenen Kiraz kaşık için stok bildirimi formunu öneriyor. Sorulmamış örnek sorular da sohbet boyunca burada duruyor.

**[Sayfayı yenile]**

> Sayfayı yenilesem de sohbet duruyor; ziyaretçi bazlı hafıza Redis'te 24 saat tutuluyor.

**[Terminal: hata demosu → Enter, sonra Sekme 4 Hatalar]**

> Bir de bir şey patlarsa ne oluyor ona bakalım. Kasıtlı bir hata tetikliyorum. Ziyaretçi boş kalmıyor, nazik bir yedek cevap alıyor. Arka planda da hata, Hata yakalayıcı workflow'u tarafından Sheet'e yazılıyor: hangi workflow, hangi node, execution bağlantısı.

---

## 2. Mimari (~2 dk)

**[Sekme 2, asistan workflow'u]**

> Akış şu: sitedeki sohbet kutusu mesajı doğrudan n8n'e değil, sitenin kendi sunucusuna gönderiyor. Orada rate limit, girdi temizleme ve rıza kontrolü var; n8n'in adresini tarayıcı hiç bilmiyor. Sunucu mesajı bu **Webhook**'a iletiyor.

**[Sırayla node'ları göster]**

> - **Girdiyi doğrula**: oturum kimliği ve mesaj uzunluğu. Geçersizse 400.
> - **Atölye asistanı**: Gemini ile çalışan AI Agent. Üç aracı var:
>   - **atolye_belgeleri**: RAG. Bakım rehberi ve sipariş SSS'i Qdrant'ta; metadata'da belge adı ve sürümü tutuluyor, cevabın sonundaki kaynak buradan.
>   - **urun_katalogu** ve **teslim_tarihi**: ikisi de ayrı **sub-workflow**.
> - **Ziyaretçi hafızası**: Redis, her ziyaretçinin kendi anahtarı, 24 saat.
> - **Hata ağı**: Agent iki kez deniyor; yine olmazsa hata çıkışından yedek cevap gidiyor, sonra akış bilerek hatayla bitiyor ki Hata yakalayıcı kaydetsin.

**[Sekme 3, Teslim tarihi sub-workflow'u]**

> Sub-workflow'lar ürün bilgisini ve hazırlanma kuralını sitenin canlı API'sinden alıyor. Bu kuralın kodda tek bir yeri var. Sipariş akışı, stok bildirimi önerisi ve günlük özet de artık aynı sub-workflow'ları kullanıyor.

---

## 3. Kararlar ve süreç (~1 dk)

> Neden böyle kurdum, üç karar:
>
> 1. **Kurallar tek yerde.** Önceki haftalarda ürün listesi, fiyatlar, stok durumu ve hazırlanma süresi kuralı n8n'de üç ayrı workflow'un içinde elle yazılmış kopyalardı: doğrulamada, günlük özette ve sipariş akışında. Örneğin kuksanın fiyatını sitede değiştirsem, n8n'deki kopyayı unutursam günlük özet eski fiyatla ciro hesaplayacaktı. Bu kopyaların hepsini sildim. Bilgi artık yalnızca sitenin kodunda duruyor; site bunu iki API ile dışarı açıyor, n8n'deki bütün akışlar da her çalıştığında oradan okuyor. Böylece bir değişiklik tek yerde yapılıyor ve her yere aynı anda yansıyor.
> 2. **AI tahmin etmesin, araç kullansın.** Tarih, fiyat, stok gibi bilgileri modelin uydurmasını istemedim. Hesap ve veri araçlarda, model yalnızca soruyu anlayıp doğru aracı seçiyor ve cevabı yazıyor; her cevabın kaynağı görünüyor.
> 3. **Hata sessiz kalmasın, ziyaretçi de boş kalmasın.** Yeniden deneme, yedek cevap ve hata kaydı.
>
> Süreç: Claude Code ile çalıştım. Projenin kurallarını bir CLAUDE.md dosyasında ve bir skill'de tuttum; her değişiklikten sonra bir denetçi alt-ajan kodu bu kurallara göre kontrol etti. n8n'e MCP ve API ile bağlanıp test ettim. Yolda çıkan hatalar en çok öğreten kısım oldu: örneğin Agent bir aracı çağırdıktan sonra cevabın boş gelmesi ya da sayfa yenilenince sohbetin unutulması.

---

## Teslim kontrol listesi

- [ ] Video ≤ 5 dk — kayıt 6:28 oldu, bilerek kısaltılmadı; sıra Demo → Mimari → Kararlar ✓
- [x] Geliştirme süreci ve yöntemler anlatıldı
- [x] Drive'daki ödev klasörüne yüklendi ("Vibe Coding AtolyeKart Final Projesi.mov", 29 Kas)
- [x] 3 Aralık'tan önce
