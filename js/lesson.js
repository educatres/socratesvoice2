import * as pdfjsLib from '../vendor/pdfjs/pdf.min.mjs'

export const LESSON_STORAGE_KEY = 'socrates.lesson.session.v1'
const MAX_CHUNK_LENGTH = 1400
const CHUNK_OVERLAP = 160

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).toString()

function safeJson(value, fallback = null) {
  try { return JSON.parse(value) } catch { return fallback }
}

function normalizeText(value) {
  return String(value || '').replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
}

function extensionOf(file) {
  const name = String(file?.name || '').toLowerCase()
  return name.includes('.') ? name.split('.').pop() : ''
}

function pageChunks(page, fileId, text) {
  const paragraphs = normalizeText(text).split(/\n{2,}|(?<=[。！？.!?])\s+/u).map((item) => item.trim()).filter(Boolean)
  const chunks = []
  let current = ''
  let index = 0
  for (const paragraph of paragraphs) {
    if (paragraph.length > MAX_CHUNK_LENGTH) {
      if (current) {
        chunks.push({ id: `${fileId}-p${page}-c${index++}`, fileId, page, text: current })
        current = ''
      }
      for (let start = 0; start < paragraph.length; start += MAX_CHUNK_LENGTH - CHUNK_OVERLAP) {
        const text = paragraph.slice(start, start + MAX_CHUNK_LENGTH)
        if (text) chunks.push({ id: `${fileId}-p${page}-c${index++}`, fileId, page, text })
      }
      continue
    }
    if (!current) current = paragraph
    else if ((current + '\n' + paragraph).length <= MAX_CHUNK_LENGTH) current += `\n${paragraph}`
    else {
      chunks.push({ id: `${fileId}-p${page}-c${index++}`, fileId, page, text: current })
      const overlap = current.slice(Math.max(0, current.length - CHUNK_OVERLAP))
      current = `${overlap}\n${paragraph}`.trim()
    }
  }
  if (current) chunks.push({ id: `${fileId}-p${page}-c${index}`, fileId, page, text: current })
  return chunks
}

async function extractPdf(file, fileId) {
  const data = new Uint8Array(await file.arrayBuffer())
  const document = await pdfjsLib.getDocument({ data, useWorkerFetch: false, isEvalSupported: false }).promise
  const pages = []
  const chunks = []
  let characterCount = 0
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent({ includeMarkedContent: false })
    const text = normalizeText(content.items.map((item) => item.str || '').join(' '))
    if (text) {
      pages.push({ page: pageNumber, text })
      characterCount += text.length
      chunks.push(...pageChunks(pageNumber, fileId, text))
    }
  }
  if (!characterCount) throw new Error('這份 PDF 沒有可抽取的文字，掃描影像 PDF 目前不支援。')
  return { pages, chunks, pageCount: document.numPages, characterCount }
}

export async function extractLessonFile(file) {
  if (!file) throw new Error('找不到檔案。')
  const extension = extensionOf(file)
  if (!['pdf', 'txt', 'md'].includes(extension)) throw new Error('只支援 PDF、TXT、MD 檔案。')
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const fileWithId = { id, name: String(file.name || `lesson.${extension}`), type: extension, size: Number(file.size || 0) }
  if (extension === 'pdf') {
    const extracted = await extractPdf(file, id)
    return { ...fileWithId, ...extracted }
  }
  const text = normalizeText(await file.text())
  if (!text) throw new Error('檔案沒有可讀取的文字。')
  const pages = [{ page: 1, text }]
  return { ...fileWithId, pages, chunks: pageChunks(1, id, text), pageCount: 1, characterCount: text.length }
}

export function createLessonSession(files = []) {
  const normalizedFiles = files.map((file) => ({
    id: file.id, name: file.name, type: file.type, size: file.size,
    pageCount: file.pageCount, characterCount: file.characterCount,
  }))
  return {
    version: 1,
    sessionId: `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    files: normalizedFiles,
    pages: files.flatMap((file) => file.pages.map((page) => ({ ...page, fileId: file.id, fileName: file.name }))),
    chunks: files.flatMap((file) => file.chunks),
    topics: [],
    teacherGuides: [],
    teacherGuideCustom: '',
    turns: [],
    status: 'ready',
    evaluation: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export function saveLessonSession(session) {
  const next = { ...session, updatedAt: new Date().toISOString() }
  try {
    window.localStorage.setItem(LESSON_STORAGE_KEY, JSON.stringify(next))
  } catch (error) {
    const message = error?.name === 'QuotaExceededError' ? '講義內容太大，超過瀏覽器 localStorage 配額。請縮小檔案或刪除舊課堂。' : '無法保存講義課堂資料。'
    throw new Error(message)
  }
  return next
}

export function loadLessonSession() {
  try {
    const value = window.localStorage.getItem(LESSON_STORAGE_KEY)
    const session = value ? safeJson(value) : null
    return session && Array.isArray(session.chunks) ? session : null
  } catch { return null }
}

export function clearLessonSession() {
  try { window.localStorage.removeItem(LESSON_STORAGE_KEY) } catch { /* ignore private mode */ }
}

function terms(value) {
  const text = String(value || '').toLocaleLowerCase()
  const words = text.match(/[\p{L}\p{N}]{2,}/gu) || []
  const cjk = text.match(/[\u3400-\u9fff]/gu) || []
  return new Set([...words, ...cjk])
}

export function selectLessonChunks(chunks = [], query = '', { limit = 5, maxChars = 6000 } = {}) {
  if (!chunks.length) return []
  const queryTerms = terms(query)
  const ranked = chunks.map((chunk, index) => {
    const chunkTerms = terms(chunk.text)
    let score = 0
    for (const term of queryTerms) if (chunkTerms.has(term)) score += 1
    return { chunk, index, score }
  }).sort((a, b) => b.score - a.score || a.index - b.index)
  const selected = []
  let length = 0
  for (const item of ranked) {
    if (selected.length >= limit || length >= maxChars) break
    const remaining = maxChars - length
    if (remaining <= 0 || (remaining < 80 && selected.length)) break
    const text = item.chunk.text.slice(0, remaining)
    selected.push({ ...item.chunk, text })
    length += text.length
  }
  return selected
}

export function parseModelJson(value) {
  const source = String(value || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  return safeJson(source, safeJson(source.slice(source.indexOf('{')), null))
}

export function normalizeTopics(payload) {
  const list = Array.isArray(payload) ? payload : Array.isArray(payload?.topics) ? payload.topics : []
  return list.map((topic, index) => ({
    id: String(topic?.id || `topic-${index + 1}`),
    title: String(topic?.title || topic?.name || `主題 ${index + 1}`).trim(),
    direction: String(topic?.direction || topic?.guidingQuestion || topic?.question || '').trim(),
    sourceRefs: Array.isArray(topic?.sourceRefs) ? topic.sourceRefs.slice(0, 8).map((item) => String(item)) : [],
    status: 'unasked',
  })).filter((topic) => topic.title)
}

export function normalizeEvaluation(payload, topics = []) {
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.topics) ? payload.topics : []
  const byId = new Map(rows.map((row) => [String(row?.id || ''), row]))
  return topics.map((topic) => {
    const row = byId.get(topic.id)
    if (!row) return { ...topic, completeness: null, comment: '', evidence: [] }
    const touched = row.touched === false ? false : row.touched === true || row.completeness !== null && row.completeness !== undefined
    return {
      ...topic,
      completeness: touched && Number.isFinite(Number(row.completeness)) ? Math.max(0, Math.min(100, Math.round(Number(row.completeness)))) : null,
      comment: touched ? String(row.comment || row.feedback || '').trim() : '',
      evidence: touched && Array.isArray(row.evidence) ? row.evidence.slice(0, 5).map((item) => String(item)) : [],
    }
  })
}
