import { useEffect, useId, useRef, useState } from 'react'
import ConsentCheckbox from './ConsentCheckbox.jsx'
import MessageText from './MessageText.jsx'
import { ASSISTANT_EXAMPLES, clearSession, loadSession, saveSession, sendAssistantMessage } from '../data/assistantClient.js'
import { CHAT_MESSAGE_MAX_LENGTH } from '../data/formRules.js'

// Sağ altta "Atölyeye sorun" düğmesi; açılınca n8n'deki asistanla sohbet (ürün, fiyat, teslim tarihi, bakım, kargo).
export default function AssistantChat() {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [session, setSession] = useState(loadSession)
  const [consentChecked, setConsentChecked] = useState(false)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | error
  const listRef = useRef(null)

  useEffect(() => saveSession(session), [session])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [session.messages, status, isOpen])

  const isSending = status === 'sending'
  // Henüz sorulmamış örnek sorular sohbet boyunca mesaj kutusunun üstünde kalır.
  const askedTexts = new Set(session.messages.filter((m) => m.from === 'user').map((m) => m.text))
  const remainingExamples = ASSISTANT_EXAMPLES.filter((example) => !askedTexts.has(example))

  const startChat = (event) => {
    event.preventDefault()
    setSession((current) => ({ ...current, consent: true }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const message = draft.trim()
    if (!message || isSending) return
    setDraft('')
    setStatus('sending')
    setSession((current) => ({ ...current, messages: [...current.messages, { from: 'user', text: message }] }))
    try {
      const reply = await sendAssistantMessage({ sessionId: session.sessionId, message })
      setSession((current) => ({ ...current, messages: [...current.messages, { from: 'bot', text: reply }] }))
      setStatus('idle')
    } catch (error) {
      console.error('Asistana gönderilemedi:', error)
      setStatus('error')
    }
  }

  const resetChat = () => {
    setSession(clearSession())
    setConsentChecked(false)
    setStatus('idle')
  }

  if (!isOpen) {
    return (
      <button type="button" className="assistant-chat__toggle" onClick={() => setIsOpen(true)}>
        Atölyeye sorun
      </button>
    )
  }

  return (
    <section className="assistant-chat" aria-label="Atölye asistanı">
      <header className="assistant-chat__header">
        <h2>Atölye asistanı</h2>
        <div className="assistant-chat__header-actions">
          {session.consent && (
            <button type="button" onClick={resetChat} disabled={isSending}>
              Yeni sohbet
            </button>
          )}
          <button type="button" onClick={() => setIsOpen(false)} aria-label="Sohbeti kapat">
            ✕
          </button>
        </div>
      </header>

      {!session.consent ? (
        <form className="assistant-chat__intro" onSubmit={startChat}>
          <p>
            Merhaba! Ürünler, fiyatlar, teslim süresi, bakım, kargo ve iade hakkında sorabilirsiniz. Cevaplar atölyenin
            ürün kataloğundan ve bakım/sipariş belgelerinden gelir.
          </p>
          <ConsentCheckbox id={`${id}-consent`} checked={consentChecked} onChange={(e) => setConsentChecked(e.target.checked)}>
            Yazdığım mesajların cevap üretmek için yurt dışındaki bir yapay zekâ hizmetine (Google Gemini) aktarılmasına ve
            sohbetin 24 saat saklanmasına açık rıza veriyorum.
          </ConsentCheckbox>
          <button type="submit" className="assistant-chat__submit">
            Sohbete başla
          </button>
        </form>
      ) : (
        <>
          <div className="assistant-chat__messages" ref={listRef} role="log" aria-live="polite">
            {session.messages.length === 0 && (
              <div className="assistant-chat__examples">
                <p>Örnek sorular:</p>
                {remainingExamples.map((example) => (
                  <button key={example} type="button" onClick={() => setDraft(example)}>
                    {example}
                  </button>
                ))}
              </div>
            )}
            {session.messages.map((m, i) => (
              <div key={i} className={`assistant-chat__message assistant-chat__message--${m.from}`}>
                {m.from === 'bot' ? <MessageText text={m.text} /> : <p>{m.text}</p>}
              </div>
            ))}
            {isSending && (
              <div className="assistant-chat__message assistant-chat__message--bot assistant-chat__message--typing">
                <p>Yazıyor…</p>
              </div>
            )}
            {status === 'error' && (
              <p className="assistant-chat__error" role="alert">
                Bir sorun oldu, lütfen tekrar deneyin.
              </p>
            )}
          </div>

          {session.messages.length > 0 && remainingExamples.length > 0 && (
            <div className="assistant-chat__suggestions" aria-label="Örnek sorular">
              {remainingExamples.map((example) => (
                <button key={example} type="button" onClick={() => setDraft(example)} disabled={isSending}>
                  {example}
                </button>
              ))}
            </div>
          )}

          <form className="assistant-chat__form" onSubmit={handleSubmit}>
            <label htmlFor={`${id}-message`}>Sorunuz (ad, telefon, adres gibi kişisel bilgi yazmayın)</label>
            <div className="assistant-chat__row">
              <input
                id={`${id}-message`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={CHAT_MESSAGE_MAX_LENGTH}
                autoComplete="off"
                required
              />
              <button type="submit" className="assistant-chat__submit" disabled={isSending}>
                {isSending ? 'Gönderiliyor…' : 'Gönder'}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  )
}
