import { useEffect, useState } from 'react'

interface Seller { fullName: string; inn: string; status: string; city: string; email: string; phone?: string }

const isSeller = (x: unknown): x is Seller => {
  const s = x as Record<string, unknown> | null
  return !!s && ['fullName', 'inn', 'status', 'city', 'email'].every(k => typeof s[k] === 'string' && (s[k] as string).length > 0)
}

let cache: Promise<Seller | null> | null = null
// Реквизиты лежат только на сайте, в репозитории их нет. На копиях без них подвал показывает одни ссылки.
const loadSeller = () => cache ??= fetch('./legal/seller.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : null)).then(j => (isSeller(j) ? j : null)).catch(() => null)

export function LegalFooter() {
  const [seller, setSeller] = useState<Seller | null>(null)
  useEffect(() => { void loadSeller().then(setSeller) }, [])
  return (
    <footer className="legal">
      <p>
        <a href="./legal/offer.html">Оферта и условия</a> · <a href="./legal/offer.html#refund">Оплата и возврат</a> · <a href="./legal/privacy.html">Политика конфиденциальности</a> · <a href="./legal/consent.html">Согласие на обработку данных</a>
      </p>
      {seller && <p>
        {seller.fullName}, {seller.status.toLowerCase()}, ИНН {seller.inn}, г. {seller.city}.
        {' '}Связь: <a href={`mailto:${seller.email}`}>{seller.email}</a>{seller.phone && <>, {seller.phone}</>}
      </p>}
    </footer>
  )
}
