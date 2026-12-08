import { useCallback, useState } from 'react'
import { CloudError, payCreate } from '../storage/cloud'
import { LegalFooter } from './LegalFooter'
import { Fold } from './Fold'
import { PlanRun, ProgramView, programDone, useProContent, type Plan, type Program } from './ProContent'
import type { AppState } from '../storage/store'
import { PhotoTidy } from './PhotoTidy'

// Здесь только описание и цены. Само платное содержание приходит с сервера: репозиторий и сборка публичны.
export const PLANS = [
  { id: 'month', name: '30 дней', price: 199, note: 'Разовая оплата' },
  { id: 'year', name: '365 дней', price: 1490, note: 'Разовая оплата, выгоднее почти вдвое' },
] as const

const FEATURES = [
  ['Разбор по фото', 'Сфотографируйте угол, где не знаете, с чего начать. Приложение предложит 3–5 маленьких дел на 15 минут и проведёт по ним с таймером. Один разбор можно попробовать бесплатно.'],
  ['Планы на случай', 'Готовый короткий план под ситуацию: «Гости через час», «После тяжёлой недели», «Перед отпуском», «Перед праздником», «Переезд на носу». Дела по порядку, с таймером, как в обычной уборке.'],
  ['Программы', 'Спокойные курсы на 7–14 дней: по одному небольшому шагу в день. Например, «Кухня без завалов» или «Вечер без бардака». Пропуск дня не сбрасывает прогресс.'],
  ['Семья', 'Общий план на день для всех дома, до 6 человек. Приложение делит дела по силам: детям — меньше и проще. Телефон ребёнка подключается по ссылке, без почты и пароля.'],
] as const

interface Props { state: AppState; update: (p: Partial<AppState>) => void; onSession: (sec: number) => void; onFamily: () => void; onLogin: () => void }

const back = (to: () => void) => () => { to(); window.scrollTo(0, 0) }

export function Pro({ state, update, onSession, onFamily, onLogin }: Props) {
  const active = !!state.session && state.proUntil * 1000 > Date.now()
  const onProUntil = useCallback((proUntil: number) => update({ proUntil }), [update])
  const { content, error } = useProContent(active ? state.session : null, state.proUntil, onProUntil)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [program, setProgram] = useState<Program | null>(null)
  const open = (f: () => void) => { f(); window.scrollTo(0, 0) }
  // Какие разделы открыты — помним, пока открыт экран Pro, чтобы после плана вернуться туда же.
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  const fold = (id: string) => ({ open: !!folds[id], onToggle: (o: boolean) => setFolds(f => (f[id] === o ? f : { ...f, [id]: o })) })

  if (plan) return <PlanRun plan={plan} home={state.home} onCancel={back(() => setPlan(null))} onFinish={sec => { onSession(sec); open(() => setPlan(null)) }} />
  if (program) return <ProgramView program={program} home={state.home} onBack={back(() => setProgram(null))} />

  if (active) return (
    <main className="with-nav">
      <h1>Pro</h1>
      <p className="pro-on">Pro открыт до {new Date(state.proUntil * 1000).toLocaleDateString('ru-RU')}</p>
      {!content && <p role="status">{error || 'Загружаем материалы…'}</p>}
      <Fold {...fold('photo')} title="Разбор по фото">
        <PhotoTidy session={state.session} home={state.home} onRun={p => open(() => setPlan(p))} onLogin={onLogin} />
      </Fold>
      {content && <>
        <Fold {...fold('plans')} title="Планы на случай" hint={content.plans.length}>
        <p className="muted">Когда нужно быстро. Выберите ситуацию — приложение проведёт по шагам с таймером.</p>
        <div className="rows">
          {content.plans.map(p => <button key={p.id} className="pro-row" onClick={() => open(() => setPlan(p))}>
            <span><b>{p.title}</b><small>{p.about}</small></span><small>{p.steps.reduce((n, s) => n + s.min, 0)} мин</small>
          </button>)}
        </div>
        </Fold>
        <Fold {...fold('programs')} title="Программы" hint={content.programs.length}>
        <p className="muted">Когда хочется навести порядок в одном месте без спешки: по одному небольшому шагу в день.</p>
        <div className="rows">
          {content.programs.map(p => {
            const done = Math.min(programDone(p.id), p.days.length)
            return <button key={p.id} className="pro-row" onClick={() => open(() => setProgram(p))}>
              <span><b>{p.title}</b><small>{p.about}</small></span>
              <small>{done === 0 ? `${p.days.length} дней` : done === p.days.length ? 'пройдена' : `${done} из ${p.days.length}`}</small>
            </button>
          })}
        </div>
        </Fold>
      </>}
      <Fold {...fold('family')} title="Семья">
        <p className="muted">Общий план на день для всех дома. Настраивается в профиле.</p>
        <div className="rows"><button onClick={onFamily}><span>Открыть семью в профиле</span></button></div>
      </Fold>
      <Fold {...fold('renew')} title="Продлить Pro">
        <p className="muted">Новые дни прибавятся к оставшимся.</p>
        <Tariffs session={state.session} onLogin={onLogin} />
        <LegalFooter />
      </Fold>
    </main>
  )

  return (
    <main className="with-nav">
      <h1>Pro</h1>
      <p className="muted">Всё, что работает сейчас, остаётся бесплатным. Pro добавляет разбор по фото, готовые планы, программы и семейный режим.</p>
      {FEATURES.map(([name, about], n) => <section key={name} className={n === 0 ? 'card stack pro-main' : 'card stack'}>
        <p className="pro-head"><b>{name}</b></p>
        <p className="muted">{about}</p>
      </section>)}
      <h2>Попробовать разбор по фото</h2>
      <PhotoTidy session={state.session} home={state.home} onRun={p => open(() => setPlan(p))} onLogin={onLogin} />
      <h2>Стоимость</h2>
      <Tariffs session={state.session} onLogin={onLogin} />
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
