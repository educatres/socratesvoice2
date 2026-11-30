import { extractBoardDetails, extractQuestion } from './question.js'

export const GUIDED_PHASES = ['explore', 'clarify', 'confirm', 'complete']

export function createGuidedState() {
  return { phase: 'explore', summary: '', items: [], question: '', askContinue: false }
}

function text(value, maxLength = 500) {
  return String(value || '').replace(/\s+/gu, ' ').trim().slice(0, maxLength)
}

function parseJson(value) {
  if (value && typeof value === 'object') return value
  const raw = String(value || '').trim()
  if (!raw) return {}
  const withoutFence = raw.replace(/^```(?:json)?\s*/iu, '').replace(/\s*```$/u, '').trim()
  try { return JSON.parse(withoutFence) } catch { /* fall through */ }
  const start = withoutFence.indexOf('{')
  const end = withoutFence.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try { return JSON.parse(withoutFence.slice(start, end + 1)) } catch { /* use text fallback */ }
  }
  return {}
}

function itemRows(value) {
  const values = Array.isArray(value) ? value : String(value || '').split(/\n+/u)
  return values.map((item) => text(item, 240).replace(/^[\-•*]\s*/u, '')).filter(Boolean).slice(0, 8)
}

function optionRows(value) {
  const values = Array.isArray(value) ? value : []
  return values.map((item) => {
    if (item && typeof item === 'object') return { label: text(item.label, 4), text: text(item.text || item.title, 240) }
    const raw = text(item, 240)
    const match = raw.match(/^([A-Da-d]|[1-9][0-9]?|[甲乙丙丁])\s*[.)、:：]\s*(.+)$/u)
    return match ? { label: match[1].toUpperCase(), text: text(match[2], 240) } : { label: '', text: raw }
  }).filter((item) => item.text).slice(0, 8)
}

export function normalizeGuidedReply(value) {
  const payload = parseJson(value)
  const raw = typeof value === 'string' ? value : ''
  const reply = text(payload.reply || payload.text || (Object.keys(payload).length ? '' : raw), 1200)
  const question = text(payload.question || payload.nextQuestion || extractQuestion(reply), 500)
  const phase = GUIDED_PHASES.includes(payload.phase) ? payload.phase : (question ? 'clarify' : 'complete')
  const summary = text(payload.summary || payload.currentSummary, 800)
  const items = itemRows(payload.items || payload.points || payload.bullets)
  const askContinue = payload.askContinue === true || payload.shouldAskContinue === true
    || /要不要(?:我)?(?:繼續|再)?(?:幫你)?(?:整理|釐清|總結)/u.test(question)
  return {
    reply: reply || (question ? question : '請再多說一點，讓我幫你釐清目前的想法。'),
    phase,
    summary,
    items,
    options: optionRows(payload.options),
    question,
    askContinue,
  }
}

export function normalizeBoardReply(value) {
  const payload = parseJson(value)
  const raw = typeof value === 'string' ? value : ''
  const reply = text(payload.reply || payload.text || (Object.keys(payload).length ? '' : raw), 1200)
  const boardPayload = payload.board && typeof payload.board === 'object' ? payload.board : null
  const fallback = extractBoardDetails(reply || raw)
  const board = {
    show: boardPayload ? boardPayload.show !== false : Boolean(reply || raw),
    text: text(boardPayload?.title || boardPayload?.heading || boardPayload?.question || fallback.text, 1200),
    summary: text(boardPayload?.message || boardPayload?.summary, 800),
    items: itemRows(boardPayload?.items || boardPayload?.points || boardPayload?.bullets || fallback.items),
    options: optionRows(boardPayload?.options || fallback.options),
    phase: text(boardPayload?.phase, 40),
  }
  return { reply: reply || raw || '模型沒有產生可朗讀的內容。', board }
}

export function guidedStateText(state = createGuidedState()) {
  const safe = normalizeGuidedReply(state)
  return JSON.stringify({
    phase: safe.phase,
    summary: safe.summary,
    items: safe.items,
    question: safe.question,
    askContinue: safe.askContinue,
  })
}
