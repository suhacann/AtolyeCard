import { Fragment } from 'react'

// Asistan cevabındaki basit biçimi (**kalın**, "* " ile başlayan madde) güvenli biçimde gösterir; HTML yorumlanmaz.
function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
  )
}

export default function MessageText({ text }) {
  const blocks = []
  for (const line of text.split('\n')) {
    const item = line.match(/^\s*[*-]\s+(.*)$/)
    if (item) {
      const last = blocks.at(-1)
      if (last?.type === 'list') last.items.push(item[1])
      else blocks.push({ type: 'list', items: [item[1]] })
    } else if (line.trim()) {
      blocks.push({ type: 'p', text: line })
    }
  }
  return blocks.map((block, i) =>
    block.type === 'list' ? (
      <ul key={i}>{block.items.map((t, j) => <li key={j}>{renderInline(t)}</li>)}</ul>
    ) : (
      <p key={i}>{renderInline(block.text)}</p>
    ),
  )
}
