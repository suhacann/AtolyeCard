// Sohbet kutusunun (AssistantChat) sunucuyla konuştuğu tek yer: POST /api/assistant.
// Asistanın n8n adresini yalnızca sunucu bilir (server/forwardAssistant.js).
const API_BASE = `${import.meta.env.BASE_URL}api`
const STORAGE_KEY = 'atolyekart-asistan'
const SESSION_TTL_MS = 24 * 60 * 60 * 1000 // n8n'deki Redis hafızasıyla aynı: 24 saat

// Örnek sorular: sohbet boşken ortada, sonra henüz sorulmamış olanlar mesaj kutusunun üstünde (tıklanınca kutuya yazılır).
export const ASSISTANT_EXAMPLES = [
  'Bugün 2 kuksa sipariş versem ne zaman elimde olur?',
  'Kuksa bulaşık makinesinde yıkanır mı?',
  'Hangi ürünler stokta?',
]

// Yalnızca ASSISTANT_URL tanımlı geliştirme ortamında açık (n8n bu Mac'te çalışıyor); canlı sitede kapalı.
export const isAssistantEnabled = import.meta.env.VITE_HAS_ASSISTANT === 'true'

const newSessionId = () =>
  globalThis.crypto?.randomUUID?.() ?? `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

// Oturum (kimlik + ekrandaki mesajlar) tarayıcıda 24 saat tutulur; sayfa yenilenince sohbet kaybolmaz.
// localStorage kapalıysa (gizli pencere vb.) sohbet yalnızca bu sayfa açıkken sürer.
export function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved?.sessionId && Date.now() - saved.startedAt < SESSION_TTL_MS && Array.isArray(saved.messages)) {
      return saved
    }
  } catch {
    // bozuk ya da erişilemeyen kayıt: yeni oturum
  }
  return { sessionId: newSessionId(), startedAt: Date.now(), consent: false, messages: [] }
}

export function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    // depolama kapalı: sorun değil
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // depolama kapalı
  }
  return { sessionId: newSessionId(), startedAt: Date.now(), consent: false, messages: [] }
}

export async function sendAssistantMessage({ sessionId, message }) {
  const response = await fetch(`${API_BASE}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message, consent: true }),
  })
  if (!response.ok) {
    throw new Error(`Asistan ${response.status} döndü`)
  }
  const { reply } = await response.json()
  return reply
}
