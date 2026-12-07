import type { Task } from '../content/tasks'

export type Kind = 'adult' | 'teen' | 'child'
export interface Member { mid: string; name: string; kind: Kind; account: boolean; devices: number }

/** Сколько минут на человека: взрослый 15, подросток около 10, ребёнок 5. */
export const MINUTES: Record<Kind, number> = { adult: 15, teen: 10, child: 5 }
export const KIND_NAME: Record<Kind, string> = { adult: 'взрослый', teen: 'подросток', child: 'ребёнок' }

// Детям — только короткие безопасные дела: без химии, плиты, острого, тяжёлого и мусора.
const NOT_FOR_KIDS = /плит|средств|химич|смесител|унитаз|ванн|мусор|микроволн|духов|розетк|стекл|окн|пол |холодильн/i
export const canDo = (kind: Kind, t: Task) =>
  kind === 'adult' || (kind === 'teen' ? t.layer !== 'deep' : t.layer === 'routine' && t.min <= 3 && !NOT_FOR_KIDS.test(t.text))

export type DayPlan = Record<string, string[]>

/** Ручная правка плана взрослым. Каждое дело — только у одного участника. */
export function moveTask(plan: DayPlan, id: string, to: string): DayPlan {
  const out: DayPlan = Object.fromEntries(Object.entries(plan).map(([mid, ids]) => [mid, ids.filter(x => x !== id)]))
  out[to] = [...(out[to] ?? []), id]
  return out
}
export const removeTask = (plan: DayPlan, id: string): DayPlan =>
  Object.fromEntries(Object.entries(plan).map(([mid, ids]) => [mid, ids.filter(x => x !== id)]))

/** Что можно добавить участнику: подходит ему по силам и ещё ни у кого нет. Сначала те, что пора сделать. */
export function addable(kind: Kind, plan: DayPlan, ready: Task[], all: Task[], limit = 8): Task[] {
  const taken = new Set(Object.values(plan).flat())
  const seen = new Set<string>()
  return [...ready, ...all]
    .filter(t => canDo(kind, t) && !taken.has(t.id) && !seen.has(t.id) && seen.add(t.id))
    .slice(0, limit)
}

/**
 * Делит дела на день между участниками. Каждое дело получает тот, у кого больше свободных минут
 * и кому оно подходит, поэтому нагрузка выходит ровной, а неприятные дела не достаются всё время одному.
 */
export function splitPlan(tasks: Task[], members: Pick<Member, 'mid' | 'kind'>[]): Record<string, string[]> {
  const left = new Map(members.map(m => [m.mid, MINUTES[m.kind]]))
  const by: Record<string, string[]> = Object.fromEntries(members.map(m => [m.mid, []]))
  for (const t of tasks) {
    const who = members
      .filter(m => canDo(m.kind, t) && left.get(m.mid)! >= t.min)
      .sort((a, b) => left.get(b.mid)! - left.get(a.mid)!)[0]
    if (!who) continue
    by[who.mid]!.push(t.id)
    left.set(who.mid, left.get(who.mid)! - t.min)
  }
  return by
}
