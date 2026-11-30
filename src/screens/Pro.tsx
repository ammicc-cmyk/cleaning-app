import { LegalFooter } from './LegalFooter'

// Здесь только описание и цены. Само платное содержание в код не кладём: репозиторий и сборка публичны.
export const PLANS = [
  { id: 'month', name: '30 дней', price: 199, note: 'Разовая оплата' },
  { id: 'year', name: '365 дней', price: 1490, note: 'Разовая оплата, выгоднее почти вдвое' },
] as const

const FEATURES = [
  ['Планы на случай', 'Готовый короткий план под ситуацию: «Гости через час», «После тяжёлой недели», «Перед отпуском», «Перед праздником», «Переезд на носу». Дела по порядку, с таймером, как в обычной уборке.'],
  ['Программы', 'Спокойные курсы на 7–14 дней: по одному небольшому шагу в день. Например, «Кухня без завалов» или «Вечер без бардака». Пропуск дня не сбрасывает прогресс.'],
] as const

export function Pro({ onBack }: { onBack: () => void }) {
  return (
    <main className="with-nav">
      <h1>Pro</h1>
      <p className="muted">Всё, что работает сейчас, остаётся бесплатным. Pro добавляет готовые планы и программы.</p>
      {FEATURES.map(([name, about], n) => <section key={name} className={n === 0 ? 'card stack pro-main' : 'card stack'}>
        <p className="pro-head"><b>{name}</b></p>
        <p className="muted">{about}</p>
      </section>)}

      <h2>Стоимость</h2>
      <div className="stack">
        {PLANS.map(p => <section key={p.id} className="card stack">
          <p className="pro-head"><b>Pro на {p.name}</b><span className="price">{p.price.toLocaleString('ru-RU')} ₽</span></p>
          <p className="muted">{p.note}</p>
          <button className="primary" disabled>Оплата скоро</button>
        </section>)}
      </div>
      <p className="muted">Без автопродления: деньги списываются один раз, повторных списаний нет. Доступ открывается сразу после оплаты и действует указанный срок. Неиспользованные дни можно вернуть по запросу на почту. Подробно — в оферте.</p>
      <p className="muted">Оплата картой или СБП через сервис Robokassa. Данные карты вводятся на стороне Robokassa и к нам не попадают. Чек придёт на почту, которую вы укажете при оплате.</p>

      <button onClick={onBack}>Назад</button>
      <LegalFooter />
    </main>
  )
}
