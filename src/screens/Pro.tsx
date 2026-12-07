import { useCallback, useState } from 'react'
import { CloudError, payCreate } from '../storage/cloud'
import { LegalFooter } from './LegalFooter'
import { PlanRun, ProgramView, useProContent, type Plan, type Program } from './ProContent'
import type { AppState } from '../storage/store'

// Здесь только описание и цены. Само платное содержание приходит с сервера: репозиторий и сборка публичны.
export const PLANS = [
  { id: 'month', name: '30 дней', price: 199, note: 'Разовая оплата' },
  { id: 'year', name: '365 дней', price: 1490, note: 'Разовая оплата, выгоднее почти вдвое' },
] as const

const FEATURES = [
  ['Планы на случай', 'Готовый короткий план под ситуацию: «Гости через час», «После тяжёлой недели», «Перед отпуском», «Перед праздником», «Переезд на носу». Дела по порядку, с таймером, как в обычной уборке.'],
  ['Программы', 'Спокойные курсы на 7–14 дней: по одному небольшому шагу в день. Например, «Кухня без завалов» или «Вечер без бардака». Пропуск дня не сбрасывает прогресс.'],
  ['Семья', 'Общий план на день для всех дома, до 6 человек. Приложение делит дела по силам: детям — меньше и проще. Телефон ребёнка подключается по ссылке, без почты и пароля.'],
] as const

interface Props { state: AppState; update: (p: Partial<AppState>) => void; onBack: () => void; onSession: (sec: number) => void; onLogin: () => void }

export function Pro({ state, update, onBack, onSession, onLogin }: Props) {
  const active = !!state.session && state.proUntil * 1000 > Date.now()
  const onProUntil = useCallback((proUntil: number) => update({ proUntil }), [update])
  const { content, error } = useProContent(active ? state.session : null, state.proUntil, onProUntil)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [program, setProgram] = useState<Program | null>(null)

  if (plan) return <PlanRun plan={plan} home={state.home} onCancel={() => setPlan(null)} onFinish={sec => { onSession(sec); setPlan(null) }} />
  if (program) return <ProgramView program={program} home={state.home} onBack={() => setProgram(null)} />

  if (active) return (
    <main className="with-nav">
      <h1>Pro</h1>
      <p className="muted">Доступ до {new Date(state.proUntil * 1000).toLocaleDateString('ru-RU')}. Продлить можно в любой момент — дни прибавятся.</p>
      {!content && <p role="status">{error || 'Загружаем материалы…'}</p>}
      {content && <>
        <h2>Планы на случай</h2>
        <div className="rows">
          {content.plans.map(p => <button key={p.id} onClick={() => { setPlan(p); window.scrollTo(0, 0) }}>
            <span>{p.title}</span><small>{p.steps.reduce((n, s) => n + s.min, 0)} мин</small>
          </button>)}
        </div>
        <h2>Программы</h2>
        <div className="rows">
          {content.programs.map(p => <button key={p.id} onClick={() => { setProgram(p); window.scrollTo(0, 0) }}>
            <span>{p.title}</span><small>{p.days.length} дней</small>
          </button>)}
        </div>
      </>}
      <Tariffs session={state.session} onLogin={onLogin} />
      <button onClick={onBack}>Назад</button>
      <LegalFooter />
    </main>
  )

  return (
    <main className="with-nav">
      <h1>Pro</h1>
      <p className="muted">Всё, что работает сейчас, остаётся бесплатным. Pro добавляет готовые планы, программы и семейный режим.</p>
      {FEATURES.map(([name, about], n) => <section key={name} className={n === 0 ? 'card stack pro-main' : 'card stack'}>
        <p className="pro-head"><b>{name}</b></p>
        <p className="muted">{about}</p>
      </section>)}
      <Tariffs session={state.session} onLogin={onLogin} />
      <button onClick={onBack}>Назад</button>
      <LegalFooter />
    </main>
  )
}

function Tariffs({ session, onLogin }: { session: string | null; onLogin: () => void }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const buy = async (plan: string) => {
    if (!session) { onLogin(); return }
    setBusy(true); setMsg('')
    try { location.assign((await payCreate(session, plan)).url) } catch (e) {
      setMsg(e instanceof CloudError && e.code === 'pay_off' ? 'Оплата ещё не подключена. Скоро заработает.' : 'Не получилось открыть оплату. Проверьте связь и попробуйте ещё раз.')
      setBusy(false)
    }
  }
  return <>
    <h2>Стоимость</h2>
    <div className="stack">
      {PLANS.map(p => <section key={p.id} className="card stack">
        <p className="pro-head"><b>Pro на {p.name}</b><span className="price">{p.price.toLocaleString('ru-RU')} ₽</span></p>
        <p className="muted">{p.note}</p>
        <button className="primary" disabled={busy} onClick={() => buy(p.id)}>{session ? `Оплатить ${p.price.toLocaleString('ru-RU')} ₽` : 'Войти, чтобы оплатить'}</button>
      </section>)}
    </div>
    {msg && <p role="status">{msg}</p>}
    <p className="muted">Без автопродления: деньги списываются один раз, повторных списаний нет. Доступ открывается сразу после оплаты и действует указанный срок. Неиспользованные дни можно вернуть по запросу на почту. Подробно — в оферте.</p>
    <p className="muted">Оплата картой или СБП через сервис Robokassa. Данные карты вводятся на стороне Robokassa и к нам не попадают. Чек придёт на почту, которую вы укажете при оплате.</p>
  </>
}
