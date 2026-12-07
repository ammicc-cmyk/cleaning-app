import { useCallback, useEffect, useRef, useState } from 'react'
import { taskById, type Task } from '../content/tasks'
import { kidText } from '../content/kidText'
import { tasksFor } from '../content/home'
import { KIND_NAME, addable, canDo, moveTask, removeTask, splitPlan, type DayPlan, type Kind } from '../domain/family'
import { readyAll } from '../domain/planner'
import { plural } from '../domain/progress'
import {
  CloudError, familyAdd, familyCreate, familyDelete, familyDeviceCode, familyDone, familyDropDevices, familyGet,
  familyInvite, familyLeave, familyLink, familyPlan, familyRemove, todayStr, type FamilyView,
} from '../storage/cloud'
import type { AppState } from '../storage/store'
import { PlanRun, type Plan } from './ProContent'
import { QrCode } from './Fold'

type Member = NonNullable<FamilyView['members']>[number]

const err = (e: unknown) => e instanceof CloudError && e.status === 402
  ? 'Семья работает, пока у владельца семьи оплачен Pro.'
  : e instanceof CloudError && e.status === 0 ? 'Нет связи с сервером. Попробуйте чуть позже.' : 'Не получилось. Попробуйте ещё раз.'

/** Перечень дел участника как план для пошагового прохождения с таймером. */
export const tasksPlan = (title: string, ids: string[], ty = false): Plan => ({
  id: 'family', title, about: '',
  steps: ids.map(id => taskById(id)).filter(t => !!t).map(t => ({ text: ty ? kidText(t!.text) : t!.text, min: t!.min, zone: t!.zone })),
})

/** Семья с сервера и действия над ней. Используется в профиле и на экране «Сегодня». */
export function useFamily(session: string | null) {
  const [fam, setFam] = useState<FamilyView | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!session) return
    let alive = true
    familyGet(session).then(f => { if (alive) setFam(f) }).catch(e => { if (alive) setMsg(err(e)) })
    return () => { alive = false }
  }, [session])
  const act = useCallback(async (f: () => Promise<unknown>) => {
    setBusy(true); setMsg('')
    try { const r = await f(); if (r && typeof r === 'object' && 'fid' in r) setFam(r as FamilyView) } catch (e) { setMsg(err(e)) }
    setBusy(false)
  }, [])
  return { fam, msg, busy, act }
}

const minsOf = (ids: string[]) => ids.reduce((n, id) => n + (taskById(id)?.min ?? 0), 0)
const autoPlan = (state: AppState, members: Member[]) => splitPlan(readyAll(state, Date.now()), members)

/** Короткий блок семьи на экране «Сегодня» у взрослого: раздать дела и увидеть, кто сколько сделал. */
export function FamilyToday({ state, onOpen, onRun }: { state: AppState; onOpen: () => void; onRun: (ids: string[]) => void }) {
  const pro = state.proUntil * 1000 > Date.now()
  const { fam, busy, act, msg } = useFamily(pro ? state.session : null) // без Pro семья не работает — и не спрашиваем сервер
  if (!pro || !state.session || !fam?.fid) return null
  const today = todayStr()
  const members = fam.members ?? []
  const plan = fam.plan?.date === today ? fam.plan.by : null
  const done = fam.done?.date === today ? fam.done.by : {}
  const mine = (plan?.[fam.me!] ?? []).filter(id => !(done[fam.me!] ?? []).includes(id))
  return (
    <section className="card stack">
      <p className="pro-head"><b>Семья сегодня</b></p>
      {!plan
        ? <>
          <p className="muted">Дела ещё не розданы. Приложение разделит их по силам: детям — немного и попроще.</p>
          <button className="primary" disabled={busy} onClick={() => act(() => familyPlan(state.session!, today, autoPlan(state, members)))}>Раздать дела</button>
        </>
        : <ul className="list">{members.map(m => {
          const ids = plan[m.mid] ?? []
          const d = ids.filter(id => (done[m.mid] ?? []).includes(id)).length
          return <li key={m.mid}>{m.name}{m.mid === fam.me ? ' (вы)' : ''}: {ids.length === 0 ? 'отдыхает' : `${d} из ${ids.length}${d === ids.length ? ' ✓' : ''}`}</li>
        })}</ul>}
      {mine.length > 0 && <button className="primary" onClick={() => onRun(mine)}>Начать мои дела</button>}
      <button className="link" onClick={onOpen}>{plan ? 'Изменить, кому что' : 'Семья в профиле'}</button>
      {msg && <p role="status">{msg}</p>}
    </section>
  )
}

/** Дела на сегодня с ручной правкой: передать другому, убрать, добавить. */
function DayPlanEditor({ state, fam, busy, save }: { state: AppState; fam: FamilyView; busy: boolean; save: (p: DayPlan) => void }) {
  const [open, setOpen] = useState<string | null>(null) // дело, у которого открыты действия
  const [adding, setAdding] = useState<string | null>(null) // участник, которому добавляем
  const today = todayStr()
  const members = fam.members ?? []
  const plan = fam.plan?.date === today ? fam.plan.by : null
  const done = fam.done?.date === today ? fam.done.by : {}
  if (!plan) return null
  const ready = readyAll(state, Date.now())
  const all = tasksFor(state.home)
  return <>
    {members.map(m => {
      const ids = plan[m.mid] ?? []
      const choices: Task[] = adding === m.mid ? addable(m.kind, plan, ready, all) : []
      return <div key={m.mid} className="member-plan">
        <p className="pro-head"><b>{m.name}{m.mid === fam.me ? ' (вы)' : ''}</b><small className="muted">{ids.length ? `около ${minsOf(ids)} мин` : 'отдыхает'}</small></p>
        <ul className="plan-edit">
          {ids.map(id => {
            const t = taskById(id)
            const isDone = (done[m.mid] ?? []).includes(id)
            const to = t ? members.filter(o => o.mid !== m.mid && canDo(o.kind, t)) : []
            return <li key={id}>
              <button className="task-line" disabled={isDone} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
                {isDone ? '✓ ' : ''}{t?.text}
              </button>
              {open === id && <div className="chips">
                {to.map(o => <button key={o.mid} disabled={busy} onClick={() => { setOpen(null); save(moveTask(plan, id, o.mid)) }}>Отдать: {o.name}</button>)}
                <button disabled={busy} onClick={() => { setOpen(null); save(removeTask(plan, id)) }}>Убрать</button>
              </div>}
            </li>
          })}
        </ul>
        {adding === m.mid
          ? <div className="stack">
            <p className="muted">{choices.length ? `Можно добавить — подходит по силам (${KIND_NAME[m.kind]}):` : 'Подходящих дел больше нет.'}</p>
            {choices.map(t => <button key={t.id} className="task-line task-add" disabled={busy} onClick={() => save(moveTask(plan, t.id, m.mid))}>
              + {t.text} <small className="muted">{t.min} мин</small>
            </button>)}
            <button className="link" onClick={() => setAdding(null)}>Готово</button>
          </div>
          : <button className="link" onClick={() => { setAdding(m.mid); setOpen(null) }}>+ Добавить дело</button>}
      </div>
    })}
  </>
}

interface Props { state: AppState; onPro: () => void; onSession: (sec: number) => void }

export function Family({ state, onPro, onSession }: Props) {
  const session = state.session!
  const { fam, msg, busy, act } = useFamily(session)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Kind>('child')
  const [link, setLink] = useState<{ who: string; url: string } | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [run, setRun] = useState<string[] | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  // Новый код показываем на виду: блок с ним может оказаться выше кнопки, которую нажали.
  const linkRef = useRef<HTMLElement>(null)
  useEffect(() => { if (link) linkRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [link])

  const share = async (who: string, url: string) => {
    setLink({ who, url })
    try { await navigator.clipboard.writeText(url) } catch { /* покажем ссылку на экране */ }
  }

  if (run && fam?.fid) return <PlanRun plan={tasksPlan('Мои дела в семье', run)} home={state.home} onCancel={() => setRun(null)}
    onFinish={sec => { onSession(sec); void act(async () => { await familyDone(session, todayStr(), run, sec); return familyGet(session) }); setRun(null) }} />

  const pro = state.proUntil * 1000 > Date.now()
  if (!fam) return <p className="muted" role="status">{msg || 'Загружаем…'}</p>

  if (!fam.fid) return (
    <>
      <p className="muted">Раздайте дела на день всем, кто живёт с вами: каждый делает свою часть, дети — немного и попроще. Детям почта не нужна: их телефон подключается по QR-коду.</p>
      {pro ? <>
        <label className="field">Как вас называть в семье
          <input type="text" maxLength={20} value={name} onChange={e => setName(e.target.value)} placeholder="Например, Мама" />
        </label>
        <button className="primary" disabled={busy} onClick={() => act(() => familyCreate(session, name.trim() || 'Я'))}>Создать семью</button>
      </> : <>
        <p className="pro-on">Семья входит в Pro</p>
        <button onClick={onPro}>Что даёт Pro и сколько стоит</button>
      </>}
      <p role="status">{msg}</p>
    </>
  )

  const today = todayStr()
  const members = fam.members ?? []
  const plan = fam.plan?.date === today ? fam.plan.by : null
  const done = fam.done?.date === today ? fam.done.by : {}
  const mine = (plan?.[fam.me!] ?? []).filter(id => !(done[fam.me!] ?? []).includes(id))
  const total = Object.values(fam.minutes ?? {}).reduce((a, b) => a + b, 0)
  const save = (p: DayPlan) => act(() => familyPlan(session, today, p))

  return (
    <>
      {!pro && <p className="notice-inline">Семья работает, пока у владельца семьи оплачен Pro. Сейчас он не оплачен: раздавать дела нельзя.</p>}

      <section className="card stack">
        <p className="pro-head"><b>Дела на сегодня</b></p>
        {!plan
          ? <p className="muted">Ещё не розданы. Приложение разделит дела по силам: взрослым около 15 минут, подросткам около 10, детям около 5 и только простые. Потом можно поправить вручную.</p>
          : <p className="muted">Нажмите на дело, чтобы отдать его другому или убрать.</p>}
        <DayPlanEditor state={state} fam={fam} busy={busy} save={save} />
        {mine.length > 0 && <button className="primary" onClick={() => { setRun(mine); window.scrollTo(0, 0) }}>Начать мои дела</button>}
        <button className={plan ? 'link' : 'primary'} disabled={busy || !pro} onClick={() => save(autoPlan(state, members))}>
          {plan ? 'Раздать всё заново автоматически' : 'Раздать дела'}
        </button>
      </section>

      <h3>Кто в семье</h3>
      <ul className="members">
        {members.map(m => <li key={m.mid}>
          <p className="pro-head"><b>{m.name}{m.mid === fam.me ? ' (вы)' : ''}</b><small className="muted">{KIND_NAME[m.kind]}</small></p>
          <p className="muted">{m.account ? 'Свой аккаунт' : m.devices > 0 ? 'Телефон подключён' : 'Телефон не подключён'}{!state.guiltFree && ` · ${fam.minutes?.[m.mid] ?? 0} мин в копилке`}</p>
          <div className="chips">
            {!m.account && <button disabled={busy} onClick={() => act(async () => { const r = await familyDeviceCode(session, m.mid); await share(m.name, familyLink('device', r.fid, r.code)) })}>
              {m.devices > 0 ? 'Ещё один телефон' : 'Подключить телефон'}
            </button>}
            {!m.account && m.devices > 0 && <button disabled={busy} onClick={() => act(() => familyDropDevices(session, m.mid))}>Отключить телефоны</button>}
            {fam.isOwner && m.mid !== fam.me && (confirm === m.mid
              ? <button disabled={busy} onClick={() => { setConfirm(null); void act(() => familyRemove(session, m.mid)) }}>Да, убрать</button>
              : <button onClick={() => setConfirm(m.mid)}>Убрать из семьи</button>)}
          </div>
        </li>)}
      </ul>
      {!state.guiltFree && <p className="muted">Вся семья вместе: {total} {plural(total, 'минута', 'минуты', 'минут')} заботы о доме.</p>}

      {link && <section className="card stack" ref={linkRef}>
        <p className="pro-head"><b>Подключить: {link.who}</b></p>
        <p>Наведите камеру нужного телефона на код и откройте ссылку.</p>
        <QrCode text={link.url} />
        <p className="muted">Или отправьте ссылку в сообщении — она уже скопирована. Ссылка одноразовая{link.url.includes('#device=') ? ' и действует сутки' : ' и действует 7 дней'}.</p>
        <code className="code">{link.url}</code>
        <button onClick={() => setLink(null)}>Готово</button>
      </section>}

      {fam.isOwner && members.length < 6 && (!addOpen
        ? <button onClick={() => setAddOpen(true)}>+ Добавить в семью</button>
        : <section className="card stack">
          <p className="pro-head"><b>Кого добавить</b></p>
          <div className="segments" role="group" aria-label="Кто это">
            {(['child', 'teen', 'adult'] as Kind[]).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND_NAME[k]}</button>)}
          </div>
          <label className="field">Имя или прозвище
            <input type="text" maxLength={20} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'adult' ? 'Например, Папа' : 'Например, Миша'} />
          </label>
          <p className="muted">Храним только имя и эту отметку. После добавления появится QR-код для его телефона. Нет своего телефона — просто закройте код.</p>
          <button className="primary" disabled={busy || !name.trim()} onClick={() => act(async () => {
            const before = new Set(members.map(m => m.mid))
            const r = await familyAdd(session, name.trim(), kind)
            setName(''); setAddOpen(false)
            const added = r.members?.find(m => !before.has(m.mid))
            if (added) { const c = await familyDeviceCode(session, added.mid); await share(added.name, familyLink('device', c.fid, c.code)) }
            return r
          })}>Добавить</button>
          {kind === 'adult' && <button disabled={busy} onClick={() => act(async () => {
            const r = await familyInvite(session); setAddOpen(false)
            await share('взрослого со своей почтой', familyLink('join', fam.fid!, r.code))
          })}>У него своя почта — пригласить в его аккаунт</button>}
          <button className="link" onClick={() => setAddOpen(false)}>Отмена</button>
        </section>)}

      {fam.isOwner
        ? (confirm === 'family'
          ? <button disabled={busy} onClick={() => act(async () => { await familyDelete(session); setConfirm(null); return { fid: null } })}>Да, удалить семью. Телефоны детей отключатся</button>
          : <button className="link" onClick={() => setConfirm('family')}>Удалить семью</button>)
        : <button className="link" disabled={busy} onClick={() => act(async () => { await familyLeave(session); return { fid: null } })}>Выйти из семьи</button>}
      <p role="status">{msg}</p>
    </>
  )
}
