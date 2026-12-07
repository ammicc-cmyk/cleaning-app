// Задания на телефоне ребёнка или подростка — на «ты»: «Протрите» → «Протри», «Заправьте» → «Заправь».
// Глаголы во втором лице мн. ч. в повелительном наклонении; исключения — слова, которые так же оканчиваются, но не просьбы.
const NOT_VERB = new Set(['носите'])
const WORDS: Record<string, string> = { успеете: 'успеешь', дотягиваетесь: 'дотягиваешься' }

export function kidText(text: string): string {
  return text.replace(/[А-Яа-яЁё]+/g, w => {
    const low = w.toLowerCase()
    if (WORDS[low]) return keepCase(w, WORDS[low]!)
    if (NOT_VERB.has(low) || w.length < 5) return w
    if (/(ьте|йте)$/.test(w)) return w.slice(0, -2)
    if (/ите$/.test(w)) return w.slice(0, -2)
    return w
  })
}

const keepCase = (from: string, to: string) => (from[0] === from[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to)
