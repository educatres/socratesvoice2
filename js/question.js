const QUESTION_MARKS = /[?？]/u

function cleanQuestion(value) {
  return String(value || '')
    .replace(/^\s*(?:問題|引導問題|question)\s*[:：]\s*/iu, '')
    .replace(/^[\s\-•*]+/, '')
    .trim()
    .slice(0, 500)
}

function cleanOption(value) {
  return String(value || '').replace(/\s+/gu, ' ').trim().slice(0, 240)
}

function optionRows(value) {
  const rows = String(value || '').split(/\n+/u).map((line) => line.trim()).filter(Boolean)
  const options = []
  for (const row of rows) {
    const match = row.replace(/^[\-•*]\s*/u, '').match(/^(?:[（(]\s*)?([A-Da-d]|[1-9][0-9]?|[甲乙丙丁])(?:\s*[）)]|[.)、:：])\s*(.+)$/u)
    if (!match) continue
    const text = cleanOption(match[2])
    if (text) options.push({ label: match[1].toUpperCase(), text })
  }
  return options
}

function inlineOptions(value) {
  const matches = [...String(value || '').matchAll(/(?:^|\s)([A-Da-d]|[1-9][0-9]?|[甲乙丙丁])\s*[.)、:：]\s*([^\n]+?)(?=\s+(?:[A-Da-d]|[1-9][0-9]?|[甲乙丙丁])\s*[.)、:：]|$)/gu)]
  return matches.map((match) => ({ label: match[1].toUpperCase(), text: cleanOption(match[2]) })).filter((item) => item.text)
}

export function extractQuestionDetails(reply) {
  const raw = String(reply || '').trim()
  const text = extractQuestion(reply)
  if (!text) return { text: '', options: [] }

  const questionIndex = raw.lastIndexOf(text)
  const trailing = questionIndex >= 0 ? raw.slice(questionIndex + text.length) : raw
  let options = optionRows(trailing)
  if (options.length < 2) options = inlineOptions(trailing)
  const deduped = []
  const seen = new Set()
  for (const option of options) {
    const key = `${option.label}:${option.text}`
    if (!seen.has(key)) { seen.add(key); deduped.push(option) }
  }
  return { text, options: deduped.slice(0, 8) }
}

/**
 * Return the final question in an assistant reply, if the reply contains one.
 * Keeping this as a small, deterministic parser lets the spoken reply remain
 * unchanged while the whiteboard receives only the prompt-sized text.
 */
export function extractQuestion(reply) {
  const raw = String(reply || '').trim()
  const text = raw.replace(/\s+/gu, ' ')
  if (!text) return ''

  const sentences = text.match(/[^。！？!?\.]+[。！？!?\.]+|[^。！？!?\.]+$/gu) || [text]
  const candidate = [...sentences].reverse().find((sentence) => QUESTION_MARKS.test(sentence))
  if (candidate) return cleanQuestion(candidate)

  // A model may put a labelled question on its own line without punctuation.
  const labelled = raw.split(/\n+/u).map((line) => line.trim()).reverse().find((line) => /^(?:問題|引導問題|question)\s*[:：]/iu.test(line))
  return labelled ? cleanQuestion(labelled) : ''
}
