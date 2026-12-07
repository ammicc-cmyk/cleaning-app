// Обновление приложения. Новая версия ставится сама (service worker с autoUpdate), но открытая страница
// продолжает показывать старую. Установленное на телефон приложение часто не закрывается до конца,
// поэтому старая версия могла жить днями. Здесь:
// - при возвращении в приложение проверяем, нет ли новой версии;
// - если новая версия пришла в первые секунды после открытия — сразу перезагружаем (человек ещё ничего не начал);
// - иначе перезагружаем незаметно, когда приложение свернут. Таймер и прогресс хранятся на устройстве и не теряются.
export function keepFresh() {
  const sw = navigator.serviceWorker
  if (!sw) return
  const openedAt = Date.now()
  const hadController = !!sw.controller // при самой первой установке перезагружать незачем
  let pending = false

  sw.addEventListener('controllerchange', () => {
    if (!hadController) return
    if (document.visibilityState === 'hidden' || Date.now() - openedAt < 10_000) location.reload()
    else pending = true
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (pending) location.reload(); return }
    void sw.getRegistration().then(r => r?.update()).catch(() => {})
  })
}
