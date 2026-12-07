import { useCallback, useEffect, useState } from 'react'
import { taskById } from '../content/tasks'
import { kidText } from '../content/kidText'
import { KIND_NAME, type Kind } from '../domain/family'
import { plural } from '../domain/progress'
import { pointsOf, room } from '../domain/points'
import { CloudError, kidDone, kidGet, todayStr, type KidView } from '../storage/cloud'
import type { AppState } from '../storage/store'
import { PlanRun } from './ProContent'
import { tasksPlan } from './Family'
import { Fold } from './Fold'
import { LegalFooter } from './LegalFooter'
import { MinutkaRoom } from './MinutkaRoom'
import hello from '../assets/minutka/minutka-hello.svg'

// Телефон участника семьи без аккаунта (ребёнок или подросток, подключённый по ссылке или QR-коду).
// Здесь только его дела от взрослых, комната Минутки и отключение. Ни таймера взрослого, ни Pro, ни входа.

/** Сведения об участнике с сервера. Обновляются, когда приложение снова открывают. */
export function useKidView(device: string, onGone: () => void) {
  const [v, setV] = useState<KidView | null>(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(() => kidGet(device).then(r => {
    if (!r || typeof r.name !== 'string' || typeof r.minutes !== 'number') throw new Error('ответ')
    setV(r); setMsg('')
  }).catch(e => {
    if (e instanceof CloudError && e.status === 401) onGone() // взрослый отключил телефон или удалил семью
    else setMsg('Нет связи с сервером. Дела загрузятся, когда она появится.')
  }), [device, onGone])
  useEffect(() => {
    void load()
    const again = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [load])
  return { v, msg, setMsg, load }
}

interface Props { device: string; guiltFree: boolean; onSession: (sec: number) => void; onGone: () => void }

/** Главный экран на телефоне участника: дела на сегодня. */
export function KidHome({ device, guiltFree, onSession, onGone }: Props) {
  const { v, msg, setMsg, load } = useKidView(device, onGone)
  const [run, setRun] = useState<string[] | null>(null)

  if (run) return <PlanRun plan={tasksPlan('Мои дела', run, true)} home={null} onCancel={() => setRun(null)} onFinish={sec => {
    onSession(sec)
    void kidDone(device, todayStr(), run, sec).then(load).catch(() => setMsg('Сделанное сохранится, когда появится связь.'))
    setRun(null)
  }} />

  const today = todayStr()
  const tasks = v?.plan?.date === today ? v.plan.tasks : []
  const done = v?.doneDate === today ? v.done : []
  const left = tasks.filter(id => !done.includes(id))
  return (
    <main className="with-nav">
      <img className="helper" src={hello} alt="" />
      <h1>{v ? `Привет, ${v.name}!` : 'Привет!'}</h1>
      <p className="muted">Это телефон участника семьи. Здесь только твои дела на сегодня — их раздаёт взрослый в своём приложении.</p>
      <section className="card stack pro-main">
        <p className="pro-head"><b>Мои дела на сегодня</b></p>
        {!v && <p className="muted" role="status">{msg || 'Загружаем дела от семьи…'}</p>}
        {v && !v.pro && <p className="muted">Семейный режим сейчас на паузе. Он снова заработает, когда взрослый продлит Pro.</p>}
        {v?.pro && tasks.length === 0 && <p className="muted">Сегодня дел пока нет. Когда взрослый их раздаст, они появятся здесь.</p>}
        {tasks.length > 0 && <ul className="list">{tasks.map(id => {
          const t = taskById(id)
          return <li key={id}>{done.includes(id) ? '✓ ' : ''}{t ? kidText(t.text) : ''}</li>
        })}</ul>}
        {left.length > 0 && <button className="primary" onClick={() => { setRun(left); window.scrollTo(0, 0) }}>Начать</button>}
        {tasks.length > 0 && left.length === 0 && <p className="gain">Всё сделано. Спасибо!</p>}
        {v && !guiltFree && <p className="muted">Ты помог дому на {v.minutes} {plural(v.minutes, 'минуту', 'минуты', 'минут')}. Вся семья — на {v.familyMinutes}.</p>}
        {v && <p role="status">{msg}</p>}
      </section>
    </main>
  )
}

/** Профиль на телефоне участника: комната Минутки, кто я в семье, отключение. */
export function KidProfile({ device, state, onGone, onLeave }: { device: string; state: AppState; onGone: () => void; onLeave: () => void }) {
  const { v } = useKidView(device, onGone)
  const [sure, setSure] = useState(false)
  const pts = pointsOf(state.sessions)
  const r = room(pts)
  return (
    <main className="with-nav">
      <h1>Профиль</h1>
      <section className="card stack">
        <MinutkaRoom have={r.have} />
        <p className="pro-head"><b>Комната Минутки</b>{!state.guiltFree && <small className="muted">{pts} {plural(pts, 'балл', 'балла', 'баллов')}</small>}</p>
        <p className="muted">{r.next
          ? `Ещё ${r.left} ${plural(r.left, 'минута', 'минуты', 'минут')} уборки — и появится ${r.next.name.toLowerCase()}.`
          : 'Комната обставлена полностью. Баллы продолжают копиться.'} Баллы не сгорают.</p>
      </section>
      <section className="card stack">
        <p className="pro-head"><b>Я в семье</b>{v && <small className="muted">{KIND_NAME[v.kind as Kind] ?? ''}</small>}</p>
        <p>{v ? v.name : '…'}</p>
        <p className="muted">Телефон подключил взрослый по ссылке или QR-коду. Почта и пароль здесь не нужны.</p>
      </section>
      <div>
        <Fold title="Отключить этот телефон">
          <p className="muted">Дела от семьи перестанут приходить на этот телефон. Подключить снова может только взрослый — новой ссылкой или QR-кодом.</p>
          {sure
            ? <button onClick={onLeave}>Да, отключить</button>
            : <button onClick={() => setSure(true)}>Отключить от семьи</button>}
        </Fold>
        <Fold title="Документы и контакты"><LegalFooter /></Fold>
      </div>
    </main>
  )
}
