const QUESTION_MARKS = /[?？]/u

function cleanQuestion(value) {
  return String(value || '')
    .replace(/^\s*(?:問題|引導問題|question)\s*[:：]\s*/iu, '')
    .replace(/^[\s\-•*]+/, '')
    .trim()
    .slice(0, 500)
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
