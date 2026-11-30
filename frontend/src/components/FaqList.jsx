import { useState } from 'react'

export default function FaqList({ faqs, defaultOpen = 0 }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="faq-list">
      {faqs.map((faq, i) => (
        <div className={`faq-item ${open === i ? 'open' : ''}`} key={faq.q}>
          <button className="faq-q" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{faq.q}</span>
            <span className="faq-icon">+</span>
          </button>
          {open === i && <div className="faq-a">{faq.a}</div>}
        </div>
      ))}
    </div>
  )
}
