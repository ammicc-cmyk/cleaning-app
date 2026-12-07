import { useCallback, useEffect, useState } from 'react'
import { taskById } from '../content/tasks'
import { CloudError, kidDone, kidGet, todayStr, type KidView } from '../storage/cloud'
import { PlanRun } from './ProContent'
import { tasksPlan } from './Family'

interface Props { device: string; guiltFree: boolean; onSession: (sec: number) => void; onGone: () => void }

/** На телефоне участника семьи без аккаунта: его дела на сегодня от взрослых. */
export function KidCard({ device, guiltFree, onSession, onGone }: Props) {
  const [v, setV] = useState<KidView | null>(null)
  const [msg, setMsg] = useState('')
  const [run, setRun] = useState<string[] | null>(null)
  const load = useCallback(() => kidGet(device).then(setV).catch(e => {
    if (e instanceof CloudError && e.status === 401) onGone() // взрослый отключил телефон или удалил семью
    else setMsg('Нет связи с сервером. Дела загрузятся, когда она появится.')
  }), [device, onGone])
  useEffect(() => {
    void load()
    const again = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [load])

  if (run) return <PlanRun plan={tasksPlan('Мои дела', run)} home={null} onCancel={() => setRun(null)} onFinish={sec => {
    onSession(sec)
    void kidDone(device, todayStr(), run, sec).then(load).catch(() => setMsg('Сделанное сохранится, когда появится связь.'))
    setRun(null)
  }} />

  if (!v) return <section className="card"><p className="muted" role="status">{msg || 'Загружаем дела от семьи…'}</p></section>
  const today = todayStr()
  const tasks = v.plan?.date === today ? v.plan.tasks : []
  const done = v.doneDate === today ? v.done : []
  const left = tasks.filter(id => !done.includes(id))
  return (
    <section className="card stack pro-main">
      <p className="pro-head"><b>{v.name}, твои дела на сегодня</b></p>
      {!v.pro && <p className="muted">Семейный режим сейчас выключен: он работает, пока у взрослого оплачен Pro.</p>}
      {v.pro && tasks.length === 0 && <p className="muted">Сегодня дел пока нет. Их раздаст взрослый в приложении.</p>}
      {tasks.length > 0 && <ul className="list">{tasks.map(id => <li key={id}>{done.includes(id) ? '✓ ' : ''}{taskById(id)?.text}</li>)}</ul>}
      {left.length > 0 && <button className="primary" onClick={() => { setRun(left); window.scrollTo(0, 0) }}>Начать</button>}
      {tasks.length > 0 && left.length === 0 && <p className="gain">Всё сделано. Спасибо!</p>}
      {!guiltFree && <p className="muted">Ты помог дому на {v.minutes} мин. Вся семья — на {v.familyMinutes} мин.</p>}
      <p role="status">{msg}</p>
    </section>
  )
}
