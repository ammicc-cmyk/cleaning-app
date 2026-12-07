import { useEffect, useState } from 'react'
import { CloudError, getPro } from '../storage/cloud'
import type { HomeId } from '../content/home'
import { PlaceTag, type Place } from './PlanList'

// Содержимое Pro приходит с сервера только при оплаченном сроке. В коде сайта его нет.
// zone — где делать шаг: комната, 'home' (вся квартира) или 'any' (место на выбор). Необязательно.
export interface Step { text: string; min: number; zone?: Place }
export interface Plan { id: string; title: string; about: string; steps: Step[] }
export interface Day { title: string; text: string; min: number; zone?: Place }
export interface Program { id: string; title: string; about: string; days: Day[] }
export interface Content { v: 1; plans: Plan[]; programs: Program[] }

const str = (x: unknown) => typeof x === 'string' && x.length > 0 && x.length < 2000
const num = (x: unknown) => Number.isInteger(x) && (x as number) > 0 && (x as number) <= 60
const PLACES = ['kitchen', 'hall', 'living', 'bedroom', 'desk', 'bath', 'extra', 'home', 'any']
const place = (x: unknown) => x === undefined || PLACES.includes(x as string)
export function isContent(x: unknown): x is Content {
  const c = x as Content | null
  return !!c && c.v === 1 && Array.isArray(c.plans) && Array.isArray(c.programs)
    && c.plans.every(p => str(p.id) && str(p.title) && str(p.about) && Array.isArray(p.steps) && p.steps.length > 0 && p.steps.every(s => str(s.text) && num(s.min) && place(s.zone)))
    && c.programs.every(p => str(p.id) && str(p.title) && str(p.about) && Array.isArray(p.days) && p.days.length > 0 && p.days.every(d => str(d.title) && str(d.text) && num(d.min) && place(d.zone)))
}

// Оплаченное содержимое храним на устройстве до конца срока Pro, чтобы работало и без сети.
const CACHE = 'cleaning-app-pro'
const PROG = 'cleaning-app-programs'
function readCache(proUntil: number): Content | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null') as { until: number; content: unknown } | null
    return c && c.until === proUntil && c.until * 1000 > Date.now() && isContent(c.content) ? c.content : null
  } catch { return null }
}
export function clearProCache() { try { localStorage.removeItem(CACHE) } catch { /* нет хранилища */ } }

export function useProContent(session: string | null, proUntil: number, onProUntil: (n: number) => void) {
  const [content, setContent] = useState<Content | null>(() => readCache(proUntil))
  const [error, setError] = useState('')
  // Каждый раз обновляем с сервера: материалы могут меняться. Копия на устройстве — на случай без сети.
  useEffect(() => {
    if (!session || proUntil * 1000 <= Date.now()) return
    let alive = true
    const cached = readCache(proUntil)
    getPro(session).then(r => {
      if (!alive) return
      if (!isContent(r.content)) { if (!cached) setError('Не получилось загрузить материалы. Попробуйте позже.'); return }
      try { localStorage.setItem(CACHE, JSON.stringify({ until: r.proUntil, content: r.content })) } catch { /* без кэша */ }
      setContent(r.content)
    }).catch(e => {
      if (!alive) return
      if (e instanceof CloudError && e.status === 402) { onProUntil(0); return }
      if (!cached) setError('Нет связи с сервером. Материалы загрузятся, когда она появится.')
    })
    return () => { alive = false }
  }, [session, proUntil, onProUntil])
  return { content, error }
}

type ProgState = Record<string, { done: number[]; last: string }>
const today = () => new Date().toLocaleDateString('sv')
function loadProg(): ProgState {
  try { const p = JSON.parse(localStorage.getItem(PROG) ?? '{}') as ProgState; return p && typeof p === 'object' ? p : {} } catch { return {} }
}

/** Сколько дней программы уже сделано на этом устройстве. */
export const programDone = (id: string) => loadProg()[id]?.done.length ?? 0

/** Программа: по шагу в день. Пропуски ничего не сбрасывают; при желании можно сделать следующий шаг сразу. */
export function ProgramView({ program, home, onBack }: { program: Program; home: HomeId | null; onBack: () => void }) {
  const [prog, setProg] = useState(loadProg)
  const mine = prog[program.id] ?? { done: [], last: '' }
  const next = program.days.findIndex((_, i) => !mine.done.includes(i))
  const doneToday = mine.last === today()
  const mark = (i: number) => {
    const p = { ...prog, [program.id]: { done: [...mine.done, i], last: today() } }
    setProg(p)
    try { localStorage.setItem(PROG, JSON.stringify(p)) } catch { /* без сохранения */ }
  }
  return (
    <main className="with-nav">
      <h1>{program.title}</h1>
      <p className="muted">{program.about}</p>
      {next < 0
        ? <section className="card stack"><b>Программа пройдена</b><p>Все {program.days.length} шагов позади. Можно пройти её ещё раз позже или выбрать другую.</p></section>
        : <>
          {doneToday && <p className="gain">Сегодняшний шаг сделан. Следующий можно оставить на завтра.</p>}
          <section className="card stack pro-main">
            <p className="pro-head"><b>{doneToday ? 'Завтра: д' : 'Д'}ень {next + 1}. {program.days[next]!.title}</b><small className="muted">около {program.days[next]!.min} мин</small></p>
            <span className="tags"><PlaceTag zone={program.days[next]!.zone} home={home} /></span>
            <p>{program.days[next]!.text}</p>
            {doneToday
              ? <button onClick={() => mark(next)}>Есть силы — сделать и его сегодня</button>
              : <button className="primary" onClick={() => mark(next)}>Сделано</button>}
          </section>
        </>}
      <ol className="plan">
        {program.days.map((d, i) => <li key={i} data-state={mine.done.includes(i) ? 'done' : i === next ? 'now' : 'next'}>
          <span className="row"><span><span className="num">{i + 1}</span> {d.title}</span><small>{d.min} мин</small></span>
        </li>)}
      </ol>
      {mine.done.length > 0 && <button className="link" onClick={() => {
        const p = { ...prog }; delete p[program.id]; setProg(p)
        try { localStorage.setItem(PROG, JSON.stringify(p)) } catch { /* без сохранения */ }
      }}>Начать программу заново</button>}
      <button onClick={onBack}>Назад</button>
    </main>
  )
}

/** План на случай: шаги по очереди, общий таймер. В конце сессия попадает в прогресс, как обычная уборка. */
export function PlanRun({ plan, home, onFinish, onCancel }: { plan: Plan; home: HomeId | null; onFinish: (sec: number) => void; onCancel: () => void }) {
  const [started] = useState(() => Date.now())
  const [i, setI] = useState(0)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t) }, [])
  const sec = Math.floor((Date.now() - started) / 1000)
  const total = plan.steps.reduce((n, s) => n + s.min, 0)
  const finish = () => onFinish(Math.min(900, sec))
  const step = plan.steps[i]!
  return (
    <main className="center with-nav">
      <p className="muted">{plan.title} · шаг {i + 1} из {plan.steps.length}</p>
      <p className="clock">{String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</p>
      <p className="muted">План примерно на {total} мин</p>
      <section className="card stack">
        <span className="tags"><PlaceTag zone={step.zone} home={home} /></span>
        <p className="task">{step.text}</p>
        <small className="muted">около {step.min} мин</small>
      </section>
      {i < plan.steps.length - 1
        ? <button className="primary" onClick={() => setI(i + 1)}>Готово, дальше</button>
        : <button className="primary" onClick={finish}>Готово, завершить</button>}
      {i < plan.steps.length - 1 && <button onClick={() => setI(i + 1)}>Пропустить шаг</button>}
      <button className="link" onClick={sec >= 60 ? finish : onCancel}>{sec >= 60 ? 'Закончить сейчас' : 'Отменить'}</button>
    </main>
  )
}
