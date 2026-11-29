# Final planı — AtölyeKart Asistanı

Son teslim: **3 Aralık 2026** · Teslim: en fazla 5 dakikalık ekran kaydı (demo → mimari → kararlar)

Final görevi BizCard üzerine tanımlı; bu projede altı haftada kurulan parçalar AtölyeKart'ta olduğu için asistan AtölyeKart üzerine kuruluyor. "BizCard bağlantısı"nın karşılığı: sitedeki sohbet kutusu → asistan veri akışı. (AtölyeKart ile ilerlemenin yeterli olduğu teyit edildi, 26 Kas.)

## Hedef mimari

```
Site (React sohbet kutusu)
  → /api/asistan                 rate limit + girdi temizleme
  → n8n Webhook                  "AtölyeKart · Asistan · ..."
  → AI Agent (Gemini)
       ├─ RAG:    atolye_belgeleri (Qdrant)          bakım, kargo, iade
       ├─ Hafıza: Redis, ziyaretçi başına
       ├─ Araç:   urun_katalogu  → sub-workflow      stok + fiyat (/api/products'tan)
       └─ Araç:   teslim_tarihi  → sub-workflow      sektöre özel özellik
  → cevap + kaynak
Hata ağı: araçlarda yeniden deneme · Agent patlarsa nazik yedek cevap · Hata yakalayıcı → Sheet "Hatalar"
```

## Zorunlu parçalar

| Parça | Bugün nerede | Finalde |
|---|---|---|
| Webhook | Sipariş webhook'u; chatbotta Chat Trigger | Asistan için gerçek Webhook, siteden çağrılıyor |
| AI adımı | Gemini: teşekkür maili, SSS asistanı, stok önerisi | Asistan Agent'ı |
| RAG | Qdrant + iki belge (metadata, sürüm) | Aynı, Agent'ın aracı |
| Hafıza | Redis, ziyaretçi başına, 24 saat | Aynı, asistana bağlı |
| Hata ağı | Hata yakalayıcı + Form doğrulama sub-workflow'u | + yeniden deneme, yedek cevap, kasıtlı hata demosu |
| Sektöre özel | — | **Teslim tarihi:** "Bugün 2 Huş Kuksa sipariş versem ne zaman elimde olur?" → hazırlanma süresi + iş günü + kargo → tarih |

## Eksikler

1. ~~Asistan workflow'u~~ ✓ `AtölyeKart · Asistan · Webhook + Agent` (`n8n/asistan-workflow.json`)
2. ~~`/api/products`~~ ✓ + `/api/delivery-estimate` ✓; kurallar `src/data/leadTime.js`'te. n8n'deki 3 elle senkron kopya kaldırıldı ✓
3. ~~`urun_katalogu` ve `teslim_tarihi` sub-workflow'ları~~ ✓; sipariş akışı da hazırlanma süresini buradan alır (kural tek yerde)
4. ~~Hata ağı~~ ✓: araç ve Agent node'larında yeniden deneme, hata çıkışından yedek cevap, Günlük özet'e de Error Workflow
5. ~~Sitede sohbet kutusu~~ ✓ + `/api/assistant` ✓ (yerelde; canlı site yerel n8n'e erişemiyor)
6. ~~Video metni~~ ✓ (`docs/final-video-metni.md`); ~~kayıt ve Drive'a yükleme~~ ✓ (29 Kas, 6:28)

## İki haftalık plan

| Tarih | İş | Durum |
|---|---|---|
| 21–23 Kas | Bu plan; isimlendirme standardı; Drive yedekleme workflow'u, ilk yedek Drive'da | standart ✓, yedekleme yayında ve ilk yedek Drive'da ✓ (26 Kas) |
| 24–26 Kas | `/api/products`; `urun_katalogu` + `teslim_tarihi` sub-workflow'ları; asistan workflow'u | uç noktalar canlıda ✓ (23 Kas, `/api/products`, `/api/delivery-estimate`); iki sub-workflow yayında ve test edildi ✓; asistan workflow'u yayında ve test edildi ✓ (23 Kas: katalog, teslim tarihi, bakım belgesi, tükenen ürün, ad hatırlama, başka ziyaretçi, Bitcoin → belgeden; geçersiz istek 400) |
| 27–28 Kas | Hata ağı; sipariş akışını sub-workflow'lara bağlama | asistan hata ağı ✓ (yedek cevap + Hata yakalayıcı Sheet kaydı, `?hataTesti=1` #122 → #123); sipariş akışı sub-workflow'lara bağlandı ✓ (26 Kas: #136 sipariş, #139 stok önerisi `urun_katalogu` ile, #142 tükenmiş ürüne sipariş doğrulamada yakalandı → #144); Günlük özet'e Error Workflow ✓; n8n'de elle senkron kopya kalmadı ✓ |
| 29–30 Kas | Sohbet kutusu + `/api/asistan`; uçtan uca test | sohbet kutusu (`AssistantChat`) + `POST /api/assistant` ✓ (26 Kas; sunucu testleri: 400/502/503/429 ve gerçek cevap); tarayıcıda deneme kullanıcıda |
| 1–2 Ara | Video metni (~2 dk demo, ~2 dk mimari, ~1 dk kararlar), prova, kayıt, Drive | metin + hazırlık listesi ✓ (`docs/final-video-metni.md`, 26 Kas); video kaydedildi (6:28, 5 dk sınırının üstünde, bilerek bırakıldı) ve Drive'daki ödev klasörüne yüklendi ✓ (29 Kas) |
| 3 Ara | Yedek gün | final teslim edildi ✓ (29 Kas) |

## Ders ödevi ve kursu bitirme koşulları

- [x] n8n API'den workflow listesini çektim — `python3 scripts/n8n-workflow-listesi.py`
- [x] Otomatik yedekleme workflow'unu kurdum — `AtölyeKart · Bakım · Drive yedekleme` (her gece 03:00 + elle), ilk yedek Drive'da, yayında (26 Kas; klasör "AtölyeKart n8n yedekleri")
- [x] Tüm workflow'larım isimlendirme standardına uyuyor — aşağıda, betik kontrol ediyor
- [x] Final görevimin kapsamı net — bu belge
- [x] Final asistanının eksik parçalarını listele ve iki haftalık plana yay — bu belge

## Workflow isimlendirme standardı

`AtölyeKart · <Alan> · <Ne yapar>` — sub-workflow'lar `(sub)` ile biter.

| Alan | Ne için |
|---|---|
| Sipariş | Site formlarından gelen sipariş ve stok bildirimi |
| Ortak | Başka workflow'ların çağırdığı sub-workflow'lar |
| Hata | Error Workflow'lar |
| Rapor | Zamanlanmış özetler |
| RAG | Belge yükleme ve belgeden cevap |
| Asistan | Final asistanı |
| Bakım | Yedekleme gibi işletme işleri |

Node adları Türkçe ve ne yaptığını söyler ("Yedek dosyası", "Drive'a yükle"); n8n ID'leri değişmediği için Error Workflow ve sub-workflow bağlantıları adlandırmadan etkilenmez.
