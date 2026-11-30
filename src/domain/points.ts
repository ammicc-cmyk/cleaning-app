import type { Session } from './progress'

/** Копилка: 1 балл за минуту уборки. Считается из сессий, поэтому только растёт и не сгорает за пропуски. */
export const pointsOf = (sessions: Session[]) => sessions.reduce((n, s) => n + Math.round(s.sec / 60), 0)

/** Предметы в комнате Минутки по мере накопления баллов. Ничего не пропадает и не портится. */
export const ROOM = [
  { id: 'rug', name: 'Коврик', at: 10 },
  { id: 'plant', name: 'Цветок в горшке', at: 30 },
  { id: 'lamp', name: 'Лампа', at: 60 },
  { id: 'picture', name: 'Картина', at: 100 },
  { id: 'shelf', name: 'Книжная полка', at: 150 },
  { id: 'window', name: 'Окно с занавесками', at: 220 },
  { id: 'chair', name: 'Кресло', at: 300 },
  { id: 'cat', name: 'Кот', at: 400 },
  { id: 'garland', name: 'Гирлянда', at: 520 },
  { id: 'clock', name: 'Настенные часы', at: 660 },
] as const
export type ItemId = typeof ROOM[number]['id']

export function room(points: number) {
  const have = ROOM.filter(i => points >= i.at)
  const next = ROOM.find(i => points < i.at) ?? null
  return { have: new Set<ItemId>(have.map(i => i.id)), count: have.length, next, left: next ? next.at - points : 0 }
}

/** Что появилось в комнате между двумя значениями копилки (для экрана после уборки). */
export const unlocked = (before: number, after: number) => ROOM.filter(i => before < i.at && after >= i.at)
