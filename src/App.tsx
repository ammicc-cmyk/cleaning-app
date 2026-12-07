import { useCallback, useEffect, useRef, useState } from 'react'
import { KEY, load, save, parseState, type AppState } from './storage/store'
import { mergeSessions } from './domain/progress'
import { cleanDone, decodeBackup, encodeBackup, mergeDone, type Backup } from './domain/backup'
import { buildPlan, focusZone, skip } from './domain/planner'
import { elapsedSec, leftMs, startTimer } from './domain/timer'
import { taskById, type Minutes, type ZoneId } from './content/tasks'
import { Today } from './screens/Today'
import { Timer } from './screens/Timer'
import { Victory, type Result } from './screens/Victory'
import { Pro } from './screens/Pro'
import { Zones } from './screens/Zones'
import { Profile } from './screens/Profile'
import type { SyncStatus } from './screens/Account'
import { MailLink } from './screens/MailLink'
import { CloudError, cloudEnabled, getProgress, me, putProgress, readFamilyLink, readMailLink } from './storage/cloud'
import { FamilyLink } from './screens/FamilyLink'
import { KidHome, KidProfile } from './screens/KidCard'
import { HOMES } from './content/home'
import { prepareSound, playSignal } from './sound'
import { NavIcon } from './NavIcon'

type Screen = 'today' | 'victory' | 'pro' | 'zones' | 'profile'
const NAV: [Screen, string][] = [['today', 'Сегодня'], ['zones', 'Сценарии'], ['pro', 'Pro'], ['profile', 'Профиль']]
const KID_NAV: [Screen, string][] = [['today', 'Мои дела'], ['profile', 'Профиль']]

const readLink = (): Backup | 'bad' | null =>
  location.hash.startsWith('#restore=') ? decodeBackup(location.hash) ?? 'bad' : null

const readMail = () => (cloudEnabled ? readMailLink(location.hash) : null)
const readFam = () => (cloudEnabled ? readFamilyLink(location.hash) : null)

/** Что хранится в аккаунте: копия прогресса в том же формате, что и ссылка-копия, плюс тип квартиры. */
const remoteBackup = (data: unknown): (Backup & { home: AppState['home'] }) | null => {
  const d = data as { v?: number; backup?: unknown; home?: unknown } | null
  if (!d || d.v !== 1 || typeof d.backup !== 'string') return null
  const b = decodeBackup(d.backup)
  return b && { ...b, home: HOMES.some(h => h.id === d.home) ? d.home as AppState['home'] : null }
}

export function App() {
  const [state, setState] = useState<AppState>(load)
  const ref = useRef(state)
  // Прямая ссылка uborka15min.ru/#pro открывает описание и цены Pro.
  const [screen, setScreen] = useState<Screen>(() => (location.hash === '#pro' ? 'pro' : 'today'))
  useEffect(() => {
    const onHash = () => { if (location.hash === '#pro') { setScreen('pro'); window.scrollTo(0, 0) } }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const [result, setResult] = useState<Result>({ sec: 0, done: [], pending: null })
  const [saveOk, setSaveOk] = useState(true)
  const [incoming, setIncoming] = useState(readLink)

  const update = useCallback((patch: Partial<AppState>) => {
    ref.current = { ...ref.current, ...patch }
    setState(ref.current)
    setSaveOk(save(ref.current))
  }, [])

  const [sync, setSync] = useState<SyncStatus>('idle')
  // Забираем прогресс из аккаунта, объединяем с устройством и отправляем объединение обратно. Повтор безопасен.
  const doSync = useCallback(async () => {
    const session = ref.current.session
    if (!cloudEnabled || !session) return
    setSync('saving')
    try {
      const [remote, info] = await Promise.all([getProgress(session), me(session)])
      if (ref.current.session !== session) return
      const r = remoteBackup(remote.data)
      const c = ref.current
      const merged = r
        ? { sessions: mergeSessions(c.sessions, r.sessions), done: mergeDone(c.done, r.done), focus: c.focus ?? r.focus, home: c.home ?? r.home }
        : { sessions: c.sessions, done: c.done, focus: c.focus, home: c.home }
      update({ ...merged, proUntil: info.proUntil })
      await putProgress(session, { v: 1, backup: encodeBackup(merged), home: merged.home })
      setSync('saved')
    } catch (e) {
      if (e instanceof CloudError && e.status === 401) { update({ session: null }); setSync('signed-out') }
      else setSync('offline')
    }
  }, [update])
  // Возврат со страницы оплаты: Robokassa присылает подтверждение на сервер, а мы несколько раз уточняем срок Pro.
  const [paid, setPaid] = useState(() => location.hash === '#paid')
  useEffect(() => {
    if (!paid) return
    history.replaceState(null, '', location.pathname + location.search)
    setScreen('pro')
    const timers = [0, 4000, 10000, 20000, 40000].map(ms => setTimeout(() => { void doSync() }, ms))
    return () => timers.forEach(clearTimeout)
  }, [paid, doSync])
  const count = state.sessions.length
  useEffect(() => { void doSync() }, [doSync, state.session, count])
  useEffect(() => {
    const retry = () => { if (document.visibilityState === 'visible') void doSync() }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    return () => { window.removeEventListener('online', retry); document.removeEventListener('visibilitychange', retry) }
  }, [doSync])

  const [mailLink, setMailLink] = useState(readMail)
  const [famLink, setFamLink] = useState(readFam)
  useEffect(() => {
    const onHash = () => { setMailLink(readMail()); setFamLink(readFam()) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    // Другая вкладка изменила данные: подхватываем, чтобы не затереть.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try { ref.current = parseState(e.newValue); setState(ref.current) } catch { /* оставляем текущее */ }
    }
    const onHash = () => setIncoming(readLink())
    window.addEventListener('storage', onStorage)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('hashchange', onHash)
    }
  }, [])

  const finish = useCallback((byTimer: boolean) => {
    const t = ref.current.timer
    if (!t) return
    const sec = byTimer ? t.durationMs / 1000 : elapsedSec(t, Date.now())
    const sessions = mergeSessions(ref.current.sessions, [{ at: Math.floor(t.startedAt / 1000), sec }])
    // 5 минут чередуются: рутина, потом место недели.
    const nextFive = t.minutes !== 5 ? ref.current.nextFive : t.plan.some(id => taskById(id)?.layer === 'deep') ? 'routine' : 'deep'
    update({ sessions, nextFive, timer: null })
    setResult({ sec, done: t.done, pending: t.plan[t.i] ?? null })
    setScreen('victory')
    window.scrollTo(0, 0)
    if (byTimer) playSignal()
  }, [update])

  const markDone = (id: string) => mergeDone(ref.current.done, cleanDone({ [id]: Math.floor(Date.now() / 1000) }))
  const step = (done: boolean) => {
    const t = ref.current.timer
    if (!t) return
    const now = Date.now()
    // Время уже вышло, пока экран спал: последнее дело можно отметить на экране завершения.
    if (leftMs(t, now) === 0) { finish(true); return }
    const id = t.plan[t.i]!
    const timer = { ...t, i: t.i + 1, done: done ? [...t.done, id] : t.done }
    const patch = done ? { done: markDone(id) } : { skipped: skip(ref.current, id, t.minutes, now) }
    ref.current = { ...ref.current, ...patch, timer }
    if (timer.i < timer.plan.length) update({})
    else finish(false)
  }

  const start = (minutes: Minutes, mode: 'auto' | 'routine' = 'auto') => {
    prepareSound()
    // Просим браузер не удалять данные самому при нехватке места.
    navigator.storage?.persist?.().catch(() => {})
    const now = Date.now()
    const s = ref.current
    window.scrollTo(0, 0)
    update({
      focus: s.focus ?? { zone: focusZone(s), since: Math.floor(now / 1000) },
      timer: startTimer(now, minutes, buildPlan(s, minutes, now, mode).map(t => t.id)),
    })
  }
  const setFocus = (zone: ZoneId) => update({ focus: { zone, since: Math.floor(Date.now() / 1000) } })

  const addSession = (sec: number) => update({ sessions: mergeSessions(ref.current.sessions, [{ at: Math.floor(Date.now() / 1000) - sec, sec }]) })
  const dropKid = useCallback(() => update({ kid: null }), [update])
  // Нажатие на вкладку Pro всегда возвращает к списку планов, даже из открытого плана.
  const [proKey, setProKey] = useState(0)
  const [profilePart, setProfilePart] = useState<'family' | 'account' | null>(null)
  const go = (s: Screen, part: typeof profilePart = null) => { setScreen(s); setProfilePart(part); if (s === 'pro') setProKey(k => k + 1); window.scrollTo(0, 0) }
  const openPro = () => go('pro')
  const restore = (b: Backup) => {
    const c = ref.current
    // Место недели из копии берём, только если своего ещё нет.
    update({ sessions: mergeSessions(c.sessions, b.sessions), done: mergeDone(c.done, b.done), focus: c.focus ?? b.focus })
  }
  const closeLink = () => {
    history.replaceState(null, '', location.pathname + location.search)
    setIncoming(null)
    setMailLink(null)
    setFamLink(null)
  }

  if (incoming === 'bad') return (
    <main>
      <h1>Ссылка пришла не целиком</h1>
      <p>Попробуйте скопировать её ещё раз или восстановить прогресс из файла.</p>
      <button className="primary" onClick={closeLink}>Хорошо</button>
    </main>
  )
  if (famLink) return <FamilyLink link={famLink} session={state.session}
    onKid={kid => { update({ kid }); closeLink(); setScreen('today') }}
    onJoined={() => { closeLink(); setScreen('profile'); void doSync() }} onClose={closeLink} />
  if (mailLink) return <MailLink link={mailLink} onDone={session => { if (session) update({ session }); closeLink(); setScreen('profile') }} />
  if (incoming) return (
    <main>
      <h1>Нашлась копия прогресса</h1>
      <p>Сессий в копии: {incoming.sessions.length}. Добавим их к тому, что уже есть здесь. Ничего не сотрётся.</p>
      <button className="primary" onClick={() => { restore(incoming); closeLink(); setScreen('profile') }}>Восстановить</button>
      <button onClick={closeLink}>Не сейчас</button>
    </main>
  )

  // Телефон участника семьи без аккаунта: свой простой режим — только его дела и профиль.
  if (state.kid && !state.session) return (
    <>
      {!saveOk && <p className="notice" role="alert">Браузер не даёт сохранять данные на этом телефоне.</p>}
      {screen === 'profile'
        ? <KidProfile device={state.kid} state={state} onGone={dropKid} onLeave={() => { dropKid(); go('today') }} />
        : <KidHome device={state.kid} guiltFree={state.guiltFree} onSession={addSession} onGone={dropKid} />}
      <nav aria-label="Разделы" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
        {KID_NAV.map(([id, name]) => <button key={id} aria-current={(id === 'profile') === (screen === 'profile') ? 'page' : undefined}
          onClick={() => go(id)}><NavIcon name={id === 'profile' ? 'profile' : 'today'} />{name}</button>)}
      </nav>
    </>
  )

  return (
    <>
      {paid && <p className="notice" role="status">{state.proUntil * 1000 > Date.now() ? 'Спасибо! Pro открыт.' : 'Спасибо! Проверяем оплату — Pro откроется в течение минуты.'} <button className="link" onClick={() => setPaid(false)}>Скрыть</button></p>}
      {!saveOk && <p className="notice" role="alert">Браузер не даёт сохранять данные. Сохраните копию на экране «Профиль», не закрывая вкладку.</p>}
      {state.timer
        ? <Timer timer={state.timer} home={state.home} onChange={timer => update({ timer })} onFinish={finish} onStep={step} onCancel={() => update({ timer: null })} />
        : screen === 'victory'
          ? <Victory result={result} state={state} onMark={id => { update({ done: markDone(id) }); setResult(r => ({ ...r, done: [...r.done, id], pending: null })) }} onHome={() => setScreen('today')} />
          : <>
            {screen === 'zones'
              ? <Zones state={state} onRestart={() => start(5, 'routine')} onZone={zone => { setFocus(zone); go('today') }} />
              : screen === 'profile'
                ? <Profile state={state} update={update} onRestore={restore} sync={sync} onPro={openPro} onSession={addSession} openPart={profilePart} />
                : screen === 'pro'
                  ? <Pro key={proKey} state={state} update={update} onSession={addSession} onFamily={() => go('profile', 'family')} onLogin={() => go('profile', 'account')} />
                  : <Today state={state} update={update} onStart={start} onZone={setFocus} onFamily={() => go('profile', 'family')} onSession={addSession} />}
            <nav aria-label="Разделы">
              {NAV.map(([id, name]) => <button key={id} aria-current={screen === id ? 'page' : undefined}
                onClick={() => go(id)}><NavIcon name={id === 'victory' ? 'today' : id} />{name}</button>)}
            </nav>
          </>}
    </>
  )
}
