// Hazırlanma ve teslim süresi kuralları — tek kaynak.
// Sunucu (/api/delivery-estimate, /api/products) ve n8n (asistanın teslim_tarihi aracı, sipariş akışı) buradan beslenir.
// Kural değişirse rag/kaynak/siparis-sss.html'deki metni de güncelle ve yeni sürüm olarak yükle.

// Kategori başına: ilk ürün için `base` iş günü, her ek ürün için `perExtra` iş günü.
export const PREPARATION_RULES = {
  kuksa: { base: 5, perExtra: 2 },
  kasik: { base: 3, perExtra: 1 },
}
export const MAX_PREPARATION_DAYS = 21
export const PERSONALIZATION_DAYS = 2 // isim yakma (pirografi)
export const SHIPPING_DAYS = { min: 1, max: 3 } // Türkiye içi, iş günü

// Sabit tarihli resmî tatiller (AA-GG). Dini bayramlar her yıl değiştiği için listede yok;
// bayram dönemlerinde hesap birkaç gün erken çıkabilir (asistan bunu söyler).
export const FIXED_HOLIDAYS = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29']

export function preparationDays(category, quantity, personalized = false) {
  const rule = PREPARATION_RULES[category]
  if (!rule) throw new Error(`Bilinmeyen kategori: ${category}`)
  const qty = Math.max(1, Math.floor(quantity))
  const days = rule.base + rule.perExtra * (qty - 1) + (personalized ? PERSONALIZATION_DAYS : 0)
  return Math.min(days, MAX_PREPARATION_DAYS)
}

const pad = (n) => String(n).padStart(2, '0')
const isoDate = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

export function isBusinessDay(date) {
  const day = date.getUTCDay()
  if (day === 0 || day === 6) return false
  return !FIXED_HOLIDAYS.includes(isoDate(date).slice(5))
}

// `start`tan sonraki `days`. iş gününü döner (start'ın kendisi sayılmaz).
export function addBusinessDays(start, days) {
  const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()))
  let left = days
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1)
    if (isBusinessDay(date)) left -= 1
  }
  return date
}

// Sipariş tarihi (YYYY-AA-GG) + ürün → hazırlanma bitişi ve teslim aralığı.
export function estimateDelivery({ category, quantity, personalized = false, orderDate }) {
  const start = new Date(`${orderDate}T00:00:00Z`)
  if (Number.isNaN(start.getTime())) throw new Error(`Geçersiz tarih: ${orderDate}`)
  const prep = preparationDays(category, quantity, personalized)
  const ready = addBusinessDays(start, prep)
  return {
    preparationDays: prep,
    shipDate: isoDate(ready),
    deliveryEarliest: isoDate(addBusinessDays(ready, SHIPPING_DAYS.min)),
    deliveryLatest: isoDate(addBusinessDays(ready, SHIPPING_DAYS.max)),
  }
}
