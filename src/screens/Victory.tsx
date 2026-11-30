import { taskById } from '../content/tasks'
import { plural, summary } from '../domain/progress'
import type { AppState } from '../storage/store'
import resting from '../assets/minutka/minutka-rest.svg'
import { pointsOf, room, unlocked } from '../domain/points'
import { MinutkaRoom } from './MinutkaRoom'

export interface Result { sec: number; done: string[]; pending: string | null }
interface Props { result: Result; state: AppState; onMark: (id: string) => void; onHome: () => void }

export function Victory({ result, state, onMark, onHome }: Props) {
  const m = Math.round(result.sec / 60)
  const s = summary(state.sessions, Date.now())
  const pending = result.pending ? taskById(result.pending) : undefined
  const after = pointsOf(state.sessions)
  const fresh = unlocked(after - m, after)
  return (
    <main className="center">
      {fresh.length > 0 ? <MinutkaRoom have={room(after).have} /> : <img className="helper" src={resting} alt="" />}
      <h1 className={state.guiltFree ? undefined : 'gain'}>{state.guiltFree ? 'Готово' : m > 0 ? `+${m} ${plural(m, 'минута', 'минуты', 'минут')} к порядку` : 'Небольшой шаг к порядку'}</h1>
      <p>На сегодня достаточно. Остальное спокойно подождёт.</p>
      {fresh.length > 0 && <p className="gain">В комнате Минутки появилось: {fresh.map(i => i.name.toLowerCase()).join(', ')}.</p>}
      {!state.guiltFree && m > 0 && <p className="muted">+{m} {plural(m, 'балл', 'балла', 'баллов')} в копилку. Всего: {after}.</p>}
      {result.done.length > 0 && <section className="card">
        <ul className="list">{result.done.map(id => <li key={id}>✓ {taskById(id)!.text}</li>)}</ul>
      </section>}
      {pending && <section className="card stack">
        <p>{pending.text}</p>
        <button onClick={() => onMark(pending.id)}>Это тоже сделано</button>
      </section>}
      {!state.guiltFree && <p className="muted">За 30 дней: {s.minutes} мин заботы о доме, {s.days} {plural(s.days, 'день', 'дня', 'дней')}.</p>}
      <p className="muted">Прогресс сохранён.</p>
      <button className="primary" onClick={onHome}>Хорошо</button>
    </main>
  )
}
