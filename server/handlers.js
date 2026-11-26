// API uç noktaları. Her biri { method, headers, ip, body, query } alır, { status, headers?, body } döner;
// Vercel'de server/vercelHandler.js, geliştirmede vite.config.js bu biçime çevirir.
// env: WEBHOOK_URL, JWT_SECRET ve ASSISTANT_URL (yalnızca sunucuda).
import { forwardAssistant } from './forwardAssistant.js'
import { forwardWebhook } from './forwardWebhook.js'
import { consumeOrderToken, createOrderToken } from './orderToken.js'
import { checkRateLimit } from './rateLimit.js'
import { MAX_QUANTITY } from '../src/data/formRules.js'
import { products } from '../src/data/products.js'
import { CATEGORY_LABELS } from '../src/data/categories.js'
import {
  estimateDelivery,
  FIXED_HOLIDAYS,
  MAX_PREPARATION_DAYS,
  PERSONALIZATION_DAYS,
  PREPARATION_RULES,
  SHIPPING_DAYS,
} from '../src/data/leadTime.js'

// Salt okunur uç noktalar (ürün kataloğu, teslim tarihi) asistan her soruda çağırabildiği için daha geniş sınır.
const READ_LIMIT = 60
const todayInIstanbul = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
// Vercel tekrarlanan sorgu parametresini dizi olarak verir; geliştirme sunucusu sonuncusunu. İkisini de tek değere indir.
const single = (value) => (Array.isArray(value) ? value[0] : value) ?? undefined

const methodNotAllowed = (allowed) => ({ status: 405, headers: { Allow: allowed }, body: { error: `Yalnızca ${allowed}` } })
const tooManyRequests = (retryAfter) => ({
  status: 429,
  headers: { 'Retry-After': String(retryAfter) },
  body: { error: 'Çok fazla istek' },
})
const notConfigured = (name) => {
  console.error(`${name} tanımlı değil`)
  return { status: 500, body: { error: 'Sunucu yapılandırılmamış' } }
}

// GET /api/order-token → { token } — IP başına dakikada 10 istek.
export async function handleOrderToken(request, env) {
  if (request.method !== 'GET') return methodNotAllowed('GET')

  const limit = checkRateLimit(`order-token:${request.ip}`)
  if (!limit.allowed) return tooManyRequests(limit.retryAfter)

  if (!env.JWT_SECRET) return notConfigured('JWT_SECRET')

  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: { token: await createOrderToken(env.JWT_SECRET) },
  }
}

// POST /api/webhook — IP başına dakikada 10 istek; sipariş için geçerli ve kullanılmamış JWT gerekir.
export async function handleWebhook(request, env) {
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const limit = checkRateLimit(`webhook:${request.ip}`)
  if (!limit.allowed) return tooManyRequests(limit.retryAfter)

  if (request.body?.event === 'order_created') {
    if (!env.JWT_SECRET) return notConfigured('JWT_SECRET')
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
    if (!token || !(await consumeOrderToken(token, env.JWT_SECRET))) {
      return { status: 401, body: { error: 'Geçersiz ya da süresi dolmuş token' } }
    }
  }

  return forwardWebhook(request.body, env.WEBHOOK_URL)
}

// GET /api/products → katalog + hazırlanma/kargo kuralları. n8n'deki asistan ve akışlar ürün listesini buradan alır.
export async function handleProducts(request) {
  if (request.method !== 'GET') return methodNotAllowed('GET')

  const limit = checkRateLimit(`products:${request.ip}`, Date.now(), READ_LIMIT)
  if (!limit.allowed) return tooManyRequests(limit.retryAfter)

  return {
    status: 200,
    headers: { 'Cache-Control': 'public, max-age=60' },
    body: {
      products: products.map(({ id, name, category, price, inStock }) => ({
        id,
        name,
        category,
        categoryLabel: CATEGORY_LABELS[category],
        price,
        inStock,
      })),
      rules: {
        preparation: PREPARATION_RULES,
        maxPreparationDays: MAX_PREPARATION_DAYS,
        personalizationDays: PERSONALIZATION_DAYS,
        shippingDays: SHIPPING_DAYS,
        fixedHolidays: FIXED_HOLIDAYS,
      },
    },
  }
}

// GET /api/delivery-estimate?productId=hus-kuksa&quantity=2[&personalized=1][&date=YYYY-AA-GG]
// → hazırlanma süresi, kargoya veriliş ve teslim aralığı (iş günü; hafta sonu ve sabit resmî tatiller atlanır).
export async function handleDeliveryEstimate(request) {
  if (request.method !== 'GET') return methodNotAllowed('GET')

  const limit = checkRateLimit(`delivery-estimate:${request.ip}`, Date.now(), READ_LIMIT)
  if (!limit.allowed) return tooManyRequests(limit.retryAfter)

  const query = request.query ?? {}
  const product = products.find((p) => p.id === single(query.productId))
  if (!product) return { status: 400, body: { error: 'Bilinmeyen ürün' } }

  const quantity = Number(single(query.quantity) ?? 1)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    return { status: 400, body: { error: `Adet 1 ile ${MAX_QUANTITY} arasında olmalı` } }
  }

  const orderDate = String(single(query.date) ?? todayInIstanbul())
  const parsed = new Date(`${orderDate}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(orderDate) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== orderDate) {
    return { status: 400, body: { error: 'Tarih YYYY-AA-GG olmalı' } }
  }

  const personalized = ['1', 'true'].includes(String(single(query.personalized)))
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      productId: product.id,
      productName: product.name,
      quantity,
      personalized,
      inStock: product.inStock,
      orderDate,
      ...estimateDelivery({ category: product.category, quantity, personalized, orderDate }),
    },
  }
}

// POST /api/assistant { sessionId, message, consent } → { reply } — IP başına dakikada 10 mesaj.
// ASSISTANT_URL tanımlı değilse (ör. Vercel; n8n yalnızca yerelde) 503 döner, site sohbet kutusunu göstermez.
export async function handleAssistant(request, env) {
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const limit = checkRateLimit(`assistant:${request.ip}`)
  if (!limit.allowed) return tooManyRequests(limit.retryAfter)

  return forwardAssistant(request.body, env.ASSISTANT_URL)
}

export const routes = {
  '/api/webhook': handleWebhook,
  '/api/order-token': handleOrderToken,
  '/api/products': handleProducts,
  '/api/delivery-estimate': handleDeliveryEstimate,
  '/api/assistant': handleAssistant,
}
