import { useCallback, useEffect, useRef, useState } from 'react'
import { taskById } from '../content/tasks'
import { kidText } from '../content/kidText'
import { KIND_NAME, splitPlan, type Kind } from '../domain/family'
import { readyAll } from '../domain/planner'
import { plural } from '../domain/progress'
import {
  CloudError, familyAdd, familyCreate, familyDelete, familyDeviceCode, familyDone, familyDropDevices, familyGet,
  familyInvite, familyLeave, familyLink, familyPlan, familyRemove, todayStr, type FamilyView,
} from '../storage/cloud'
import type { AppState } from '../storage/store'
import { PlanRun, type Plan } from './ProContent'
import { QrCode } from './Fold'

interface Props { state: AppState; onPro: () => void; onSession: (sec: number) => void }

const err = (e: unknown) => e instanceof CloudError && e.status === 402
  ? 'Семейный режим работает, пока у владельца семьи оплачен Pro.'
  : e instanceof CloudError && e.status === 0 ? 'Нет связи с сервером. Попробуйте чуть позже.' : 'Не получилось. Попробуйте ещё раз.'

/** Перечень дел участника как план для пошагового прохождения с таймером. */
export const tasksPlan = (title: string, ids: string[], ty = false): Plan => ({
  id: 'family', title, about: '',
  steps: ids.map(id => taskById(id)).filter(t => !!t).map(t => ({ text: ty ? kidText(t!.text) : t!.text, min: t!.min, zone: t!.zone })),
})

export function Family({ state, onPro, onSession }: Props) {
  const session = state.session!
  const [fam, setFam] = useState<FamilyView | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Kind>('child')
  const [link, setLink] = useState<{ who: string; url: string } | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [run, setRun] = useState<string[] | null>(null)
  // Новый код показываем на виду: блок с ним может оказаться выше кнопки, которую нажали.
  const linkRef = useRef<HTMLElement>(null)
  useEffect(() => { if (link) linkRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [link])

  const load = useCallback(() => familyGet(session).then(setFam).catch(e => setMsg(err(e))), [session])
  useEffect(() => { void load() }, [load])
  const act = async (f: () => Promise<unknown>) => {
    setBusy(true); setMsg('')
    try { const r = await f(); if (r && typeof r === 'object' && 'fid' in r) setFam(r as FamilyView) } catch (e) { setMsg(err(e)) }
    setBusy(false)
  }
  const share = async (who: string, url: string) => {
    setLink({ who, url })
    try { await navigator.clipboard.writeText(url) } catch { /* покажем ссылку на экране */ }
  }

  if (run && fam?.fid) return <PlanRun plan={tasksPlan('Мои дела в семье', run)} home={state.home} onCancel={() => setRun(null)}
    onFinish={sec => { onSession(sec); void act(async () => { await familyDone(session, todayStr(), run, sec); return familyGet(session) }); setRun(null) }} />

  const pro = state.proUntil * 1000 > Date.now()
  if (!fam) return <><p className="muted" role="status">{msg || 'Загружаем…'}</p></>

  if (!fam.fid) return (
    <>
      <p className="muted">Распределите дела на день между всеми дома: каждый делает свою часть, дети — немного и попроще. У детей не нужна почта: их телефон подключается по ссылке от вас.</p>
      {pro ? <>
        <label className="field">Как вас называть в семье
          <input type="text" maxLength={20} value={name} onChange={e => setName(e.target.value)} placeholder="Например, Мама" />
        </label>
        <button className="primary" disabled={busy} onClick={() => act(() => familyCreate(session, name.trim() || 'Я'))}>Создать семью</button>
      </> : <button onClick={onPro}>Семья входит в Pro — подробнее</button>}
      <p role="status">{msg}</p>
    </>
  )

  const today = todayStr()
  const members = fam.members ?? []
  const plan = fam.plan?.date === today ? fam.plan.by : null
  const done = fam.done?.date === today ? fam.done.by : {}
  const mine = plan?.[fam.me!] ?? []
  const total = Object.values(fam.minutes ?? {}).reduce((a, b) => a + b, 0)

  return (
    <>
      {!state.guiltFree && <p className="muted">Общая копилка семьи: {total} {plural(total, 'минута', 'минуты', 'минут')} заботы о доме.</p>}

      <section className="card stack">
        <b>Дела на сегодня</b>
        {!plan && <p className="muted">План ещё не составлен. Приложение раздаст дела по силам: взрослым около 15 минут, подросткам около 10, детям около 5 и только простые.</p>}
        {plan && members.map(m => <div key={m.mid}>
          <p><b>{m.name}</b>{(plan[m.mid] ?? []).length === 0 && <span className="muted"> — сегодня отдыхает</span>}</p>
          <ul className="list">{(plan[m.mid] ?? []).map(id => <li key={id}>{(done[m.mid] ?? []).includes(id) ? '✓ ' : ''}{taskById(id)?.text}</li>)}</ul>
        </div>)}
        <button disabled={busy} onClick={() => act(() => familyPlan(session, today, splitPlan(readyAll(state, Date.now()), members)))}>
          {plan ? 'Распределить заново' : 'Распределить дела на сегодня'}
        </button>
        {mine.length > 0 && <button className="primary" onClick={() => { setRun(mine); window.scrollTo(0, 0) }}>Начать мои дела</button>}
      </section>

      <h3>Участники</h3>
      <div className="stack">
        {members.map(m => <section key={m.mid} className="card stack">
          <p className="pro-head"><b>{m.name}</b><small className="muted">{KIND_NAME[m.kind]}{m.mid === fam.me ? ' · это вы' : ''}</small></p>
          {!state.guiltFree && <p className="muted">В копилке: {fam.minutes?.[m.mid] ?? 0} мин</p>}
          {!m.account && <>
            <p className="muted">{m.devices > 0 ? `Подключено телефонов: ${m.devices}.` : 'Телефон не подключён. Можно отмечать дела за него здесь или подключить его телефон.'}</p>
            <button disabled={busy} onClick={() => act(async () => { const r = await familyDeviceCode(session, m.mid); await share(m.name, familyLink('device', r.fid, r.code)) })}>Подключить телефон</button>
            {m.devices > 0 && <button className="link" disabled={busy} onClick={() => act(() => familyDropDevices(session, m.mid))}>Отключить его телефоны</button>}
          </>}
          {fam.isOwner && m.mid !== fam.me && (confirm === m.mid
            ? <button disabled={busy} onClick={() => { setConfirm(null); void act(() => familyRemove(session, m.mid)) }}>Да, убрать {m.name} из семьи</button>
            : <button className="link" onClick={() => setConfirm(m.mid)}>Убрать из семьи</button>)}
        </section>)}
      </div>

      {link && <section className="card stack" ref={linkRef}>
        <p className="pro-head"><b>Подключить: {link.who}</b></p>
        <p>Наведите камеру нужного телефона на код и откройте ссылку.</p>
        <QrCode text={link.url} />
        <p className="muted">Или отправьте ссылку в сообщении — она уже скопирована. Ссылка одноразовая{link.url.includes('#device=') ? ' и действует сутки' : ' и действует 7 дней'}.</p>
        <code className="code">{link.url}</code>
        <button onClick={() => setLink(null)}>Готово</button>
      </section>}

      {fam.isOwner && members.length < 6 && <>
        <h3>Добавить</h3>
        <label className="field">Имя или прозвище
          <input type="text" maxLength={20} value={name} onChange={e => setName(e.target.value)} placeholder="Например, Миша" />
        </label>
        <div className="segments" role="group" aria-label="Кто это">
          {(['child', 'teen', 'adult'] as Kind[]).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND_NAME[k]}</button>)}
        </div>
        <p className="muted">Храним только имя или прозвище и эту отметку. Ни почты, ни даты рождения.</p>
        <p className="muted">После добавления появится QR-код: наведите на него камеру телефона участника, и его дела будут видны там. Если своего телефона нет, код можно просто закрыть.</p>
        <button disabled={busy || !name.trim()} onClick={() => act(async () => {
          const who = name.trim()
          const before = new Set(members.map(m => m.mid))
          const r = await familyAdd(session, who, kind)
          setName('')
          const added = r.members?.find(m => !before.has(m.mid))
          if (added) { const c = await familyDeviceCode(session, added.mid); await share(added.name, familyLink('device', c.fid, c.code)) }
          return r
        })}>Добавить в семью</button>
        <button disabled={busy} onClick={() => act(async () => { const r = await familyInvite(session); await share('взрослого со своим аккаунтом', familyLink('join', fam.fid!, r.code)) })}>Пригласить взрослого со своей почтой</button>
      </>}

      {fam.isOwner
        ? (confirm === 'family'
          ? <button disabled={busy} onClick={() => act(async () => { await familyDelete(session); setConfirm(null); return { fid: null } })}>Да, удалить семью. Телефоны детей отключатся</button>
          : <button className="link" onClick={() => setConfirm('family')}>Удалить семью</button>)
        : <button className="link" disabled={busy} onClick={() => act(async () => { await familyLeave(session); return { fid: null } })}>Выйти из семьи</button>}
      <p role="status">{msg}</p>
    </>
  )
}
