// Sitedeki sohbet kutusunun mesajını n8n'deki asistana (AtölyeKart · Asistan · Webhook + Agent) iletir.
// Asistanın adresi (ASSISTANT_URL) yalnızca sunucuda okunur. Tarayıcıdan gelen gövde değil,
// burada yeniden kurulan { sessionId, message } iletilir; fazladan alan (ör. test bayrakları) geçmez.
// Mesaj içeriği loglanmaz.
import { CHAT_MESSAGE_MAX_LENGTH, SESSION_ID_PATTERN } from '../src/data/formRules.js'
import { cleanText } from './sanitizePayload.js'

const SESSION_ID_RE = new RegExp(`^(?:${SESSION_ID_PATTERN})$`, 'v')
const TIMEOUT_MS = 60_000 // Agent araç çağırınca 10–20 sn sürebiliyor

export async function forwardAssistant(raw, assistantUrl) {
  if (!assistantUrl) {
    return { status: 503, body: { error: 'Asistan şu an kapalı' } }
  }

  const sessionId = typeof raw?.sessionId === 'string' ? raw.sessionId : ''
  const message = cleanText(raw?.message)
  if (!SESSION_ID_RE.test(sessionId)) return { status: 400, body: { error: 'Geçersiz oturum' } }
  if (!message || message.length > CHAT_MESSAGE_MAX_LENGTH) return { status: 400, body: { error: 'Geçersiz mesaj' } }
  // KVKK: mesaj yurt dışındaki yapay zekâ hizmetine (Google Gemini) gider; açık rıza olmadan iletilmez.
  if (raw?.consent !== true) return { status: 400, body: { error: 'Açık rıza gerekli' } }

  try {
    const response = await fetch(assistantUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, message }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || typeof data?.reply !== 'string' || !data.reply.trim()) {
      console.error(`Asistan ${response.status} döndü`)
      return { status: 502, body: { error: 'Asistan cevap veremedi' } }
    }
    return { status: 200, headers: { 'Cache-Control': 'no-store' }, body: { reply: data.reply } }
  } catch (error) {
    console.error('Asistana ulaşılamadı:', error.name)
    return { status: 502, body: { error: 'Asistana ulaşılamadı' } }
  }
}
