import { DEFAULTS, PROVIDERS, providerFor } from './settings.js'

const SOCRATIC_SYSTEM = '你是一位蘇格拉底式 AI 家教。透過引導式問題幫助使用者釐清概念、假設、證據及推理，不急於提供完整答案。每次先簡短回應使用者的想法，再提出一個清楚且具體的問題。語氣自然，適合口語朗讀，每次原則上 50 至 150 個中文字，避免 Markdown、網址及冗長條列。若使用者要求直接解釋，應提供適當說明，不必強制反問。不確定時明確承認，不捏造資訊。'
const GENERAL_SYSTEM = '你是一位自然、實用的通用 AI 助手。直接回答使用者的問題，必要時提供解釋、步驟或範例，不需要為了維持教學流程而反問。語氣自然，適合口語朗讀，每次原則上 50 至 150 個中文字，避免 Markdown、網址及冗長條列。不確定時明確承認，不捏造資訊。'
const GUIDED_SYSTEM = '你是一位引導思考與釐清思緒的 AI 教練。你要透過多輪自然對話，協助使用者把問題、想法、依據、疑慮與下一步說清楚；不要急著替使用者下結論。先用 reply 簡短回應並適合語音朗讀，再視情況提出一個問題。當你已掌握幾個重點時，請主動詢問「要不要我繼續幫你整理／總結？」；只有使用者同意或明確要求總結時，才進入完整整理。每次最多提出一個問題，摘要、條列與選項放在結構化欄位，不要在 reply 製作冗長條列。只輸出 JSON，不要 Markdown 或 JSON 以外的文字：{"reply":"可直接朗讀的回覆","phase":"explore|clarify|confirm|complete","question":"下一個問題；沒有就留空","summary":"目前整理；沒有就留空","items":["條列項目"],"options":[{"label":"A","text":"選項內容"}],"askContinue":false}。items 與 options 各最多 8 項，每項不超過 240 字；summary 不超過 800 字。'
const VISION_SYSTEM = '你是一位協助老師閱讀學生白板的 AI。你會分析白板截圖中的手寫文字、公式、圖形、箭頭、圈選與便條貼。請只根據看得見的內容回答，不要臆測看不清楚的字；看不清楚時明確標記不確定。以台灣繁體中文回覆，先給摘要，再列出辨識到的內容、可能的推理或錯誤、以及一個適合下一步教學的建議。'
const CGU_ALLOWED_MODEL_IDS = ['gemma-4-26b-a4b-it', 'gpt-oss:20b', 'gpt-oss-120b']

function cleanBaseUrl(url) { return String(url || '').trim().replace(/\/+$/, '') }
function googleNative(url) { return /generativelanguage\.googleapis\.com\/v1(beta|alpha)?$/i.test(cleanBaseUrl(url)) }
function authHeaders(key) {
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  return headers
}

function errorMessage(status, body) {
  const message = body?.error?.message || body?.message || body?.raw || ''
  if (status === 401 || status === 403) return `認證失敗（${status}）：請確認 API Key、權限與限制設定。`
  if (status === 404) return `找不到模型或 endpoint（404）：請檢查模型 ID 與 Base URL。`
  if (status === 429) return '已達配額或頻率限制（429）；請稍後再試或檢查服務配額。'
  if (status >= 500) return `模型服務暫時錯誤（${status}）；請稍後手動重試。`
  if (message && /api.?key|credential|authorization/i.test(message)) return `API Key 或權限錯誤（${status}）。`
  return message ? `API 錯誤（${status}）：${message.slice(0, 240)}` : `API 請求失敗（${status}）。`
}

export async function requestJson(url, init, { signal, timeoutMs = 45000 } = {}) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, mode: 'cors', credentials: 'omit' })
    const text = await response.text()
    let body = {}
    try { body = text ? JSON.parse(text) : {} } catch { body = { raw: text } }
    if (!response.ok) throw new Error(errorMessage(response.status, body))
    return body
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error(signal?.aborted ? '已取消模型請求。' : '模型請求逾時（45 秒），請稍後再試。')
    if (error instanceof TypeError) throw new Error('無法連線到模型 API；請檢查網路、Base URL 與服務是否允許此網站的 CORS。')
    throw error
  } finally {
    window.clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}

export async function listModels(config, options = {}) {
  if (!config.apiKey.trim()) throw new Error('請先輸入 API Key。')
  const base = cleanBaseUrl(config.baseUrl || providerFor(config.provider).defaultBaseUrl)
  if (config.provider === 'google' && googleNative(base)) {
    const body = await requestJson(`${base}/models`, { headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey } }, options)
    return (body.models || []).filter((item) => (item.supportedGenerationMethods || []).includes('generateContent')).map((item) => ({ id: String(item.name || '').replace(/^models\//, ''), displayName: item.displayName || item.name }))
  }
  const body = await requestJson(`${base}/models`, { headers: authHeaders(config.apiKey) }, options)
  const rows = Array.isArray(body) ? body : body.data || body.models || []
  const models = rows.map((item) => ({ id: String(item.id || item.name || '').replace(/^models\//, ''), displayName: item.displayName || item.name || item.id })).filter((item) => item.id)
  return config.provider === 'cgu' ? models.filter((item) => CGU_ALLOWED_MODEL_IDS.includes(item.id.toLowerCase())) : models
}

function conversationBody(config, messages, system, { temperature = 0.6, maxTokens = 512 } = {}) {
  const base = cleanBaseUrl(config.baseUrl || providerFor(config.provider).defaultBaseUrl)
  if (config.provider === 'google' && googleNative(base)) {
    const contents = []
    let pendingSystemNotice = ''
    for (const message of messages) {
      if (message.role === 'system') {
        pendingSystemNotice += `${pendingSystemNotice ? '\n' : ''}[系統通知] ${message.content}`
        continue
      }
      const content = `${pendingSystemNotice ? `${pendingSystemNotice}\n` : ''}${message.content}`
      pendingSystemNotice = ''
      contents.push({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: content }] })
    }
    if (pendingSystemNotice) contents.push({ role: 'user', parts: [{ text: pendingSystemNotice }] })
    return { url: `${base}/models/${encodeURIComponent(config.modelId)}:generateContent`, init: { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: maxTokens, temperature } }) }, native: true }
  }
  if (config.provider === 'cgu' && /luna/i.test(config.modelId)) {
    const input = messages.map((message) => `${message.role === 'system' ? '[系統事件]' : message.role === 'assistant' ? 'AI' : '使用者'}：${message.content}`).join('\n')
    return { url: `${base}/responses`, init: { method: 'POST', headers: authHeaders(config.apiKey), body: JSON.stringify({ model: config.modelId, input, instructions: system, max_output_tokens: maxTokens, reasoning: { effort: config.reasoningEffort || 'medium' } }) }, responses: true, native: false }
  }
  const all = system ? [{ role: 'system', content: system }, ...messages] : messages
  return { url: `${base}/chat/completions`, init: { method: 'POST', headers: authHeaders(config.apiKey), body: JSON.stringify({ model: config.modelId, messages: all, temperature, max_tokens: maxTokens }) }, native: false }
}

function extractResponseText(body) {
  if (typeof body?.output_text === 'string') return body.output_text
  if (Array.isArray(body?.output)) return body.output.flatMap((item) => item.content || []).map((part) => part.text || '').join('')
  const content = body?.choices?.[0]?.message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) return content.map((part) => typeof part === 'string' ? part : part?.text || '').join('')
  return ''
}

function imageToDataUrl(image) {
  if (typeof image === 'string') {
    if (!/^data:image\//i.test(image)) throw new Error('白板圖片格式無效。')
    return Promise.resolve(image)
  }
  if (!(image instanceof Blob)) throw new Error('找不到白板圖片。')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result || '')))
    reader.addEventListener('error', () => reject(new Error('無法讀取白板圖片。')))
    reader.readAsDataURL(image)
  })
}

function visionMessages(imageDataUrl, prompt, metadata, language) {
  const languageRule = language === 'en-US' ? '使用英文回覆。' : '使用台灣繁體中文回覆。'
  const metadataText = metadata ? `\n白板輔助資料（只作為位置與物件類型參考，影像內容優先）：${JSON.stringify(metadata)}` : ''
  return [
    { role: 'system', content: `${VISION_SYSTEM}\n${languageRule}` },
    { role: 'user', content: [
      { type: 'text', text: `${prompt || '請分析這張白板，整理目前的想法、步驟與可能需要釐清的地方。'}${metadataText}` },
      { type: 'image_url', image_url: { url: imageDataUrl } },
    ] },
  ]
}

export async function generateReply(config, messages, { language = 'zh-TW', mode = 'socratic', includeBoard = false, signal } = {}) {
  if (!config.apiKey.trim()) throw new Error('請先輸入 API Key。')
  if (!config.modelId.trim()) throw new Error('請先設定模型 ID。')
  const languageRule = language === 'en-US' ? '使用英文回覆。' : '使用台灣繁體中文回覆。'
  const modeSystem = mode === 'general' ? GENERAL_SYSTEM : SOCRATIC_SYSTEM
  const modeRule = mode === 'general' ? '目前是一般對話模式，請直接完成使用者要求。' : '目前是蘇格拉底模式：先簡短回應，再提出一個具體引導問題。'
  const boardRule = includeBoard ? '\n請額外判斷哪些內容值得顯示在白板。只輸出 JSON，不要 Markdown：{"reply":"可直接朗讀的回覆","board":{"show":false,"title":"重要標題或問題；沒有就留空","message":"給使用者觀看的重點或引導；沒有就留空","items":["重要條列項目"],"options":[{"label":"A","text":"選項內容"}]}}。只有重要概念、關鍵引導問題、定義、決策、提醒、步驟、選項或總結才 board.show=true；一般寒暄、重複語句或不適合觀看的內容設為 false。items 與 options 各最多 8 項，每項不超過 240 字。' : ''
  const system = `${modeSystem}\n${languageRule}\n${modeRule}${boardRule}`
  const request = conversationBody(config, messages, system)
  const body = await requestJson(request.url, request.init, { signal })
  const text = request.native ? (body.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join('') : extractResponseText(body)
  if (!text.trim()) {
    const reason = body.candidates?.[0]?.finishReason
    throw new Error(reason ? `模型沒有產生可朗讀的文字（${reason}）。` : '模型已回應，但沒有可讀取的文字內容。')
  }
  return text.trim()
}

export async function generateGuidedReply(config, messages, { language = 'zh-TW', guidedState = {}, signal } = {}) {
  if (!config.apiKey.trim()) throw new Error('請先輸入 API Key。')
  if (!config.modelId.trim()) throw new Error('請先設定模型 ID。')
  const languageRule = language === 'en-US' ? '使用英文回覆；question、summary、items 也使用英文。' : '使用台灣繁體中文回覆。'
  const stateText = JSON.stringify({
    phase: guidedState.phase || 'explore',
    summary: guidedState.summary || '',
    items: Array.isArray(guidedState.items) ? guidedState.items : [],
    question: guidedState.question || '',
    askContinue: guidedState.askContinue === true,
  })
  const contextualMessages = messages.map((message, index) => index === messages.length - 1 && message.role === 'user'
    ? { ...message, content: `本輪使用者訊息：\n${message.content}\n\n目前引導狀態（僅供參考，請根據最新訊息更新）：\n${stateText}` }
    : message)
  const request = conversationBody(config, contextualMessages, `${GUIDED_SYSTEM}\n${languageRule}`, { temperature: 0.45, maxTokens: 1100 })
  const body = await requestJson(request.url, request.init, { signal })
  const text = request.native ? (body.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join('') : extractResponseText(body)
  if (!text.trim()) throw new Error('模型已回應，但沒有可讀取的引導思考內容。')
  return text.trim()
}

export async function generateStructuredText(config, messages, { system, signal, maxTokens = 900, temperature = 0.2 } = {}) {
  if (!config.apiKey.trim()) throw new Error('請先輸入 API Key。')
  if (!config.modelId.trim()) throw new Error('請先設定模型 ID。')
  if (!system?.trim()) throw new Error('缺少結構化模型提示。')
  const request = conversationBody(config, messages, system, { temperature, maxTokens })
  const body = await requestJson(request.url, request.init, { signal })
  const text = request.native ? (body.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join('') : extractResponseText(body)
  if (!text.trim()) throw new Error('模型已回應，但沒有可讀取的結構化內容。')
  return text.trim()
}

export async function generateVisionReply(config, { image, prompt = '', metadata = null, language = 'zh-TW', signal } = {}) {
  if (!config.apiKey.trim()) throw new Error('請先輸入 API Key。')
  if (!config.modelId.trim()) throw new Error('請先設定模型 ID。')
  if (config.provider === 'google' && googleNative(cleanBaseUrl(config.baseUrl || providerFor(config.provider).defaultBaseUrl))) {
    throw new Error('目前白板影像分析尚未支援 Google 原生 endpoint，請使用 CGU 的 Gemma 模型。')
  }

  const imageDataUrl = await imageToDataUrl(image)
  const base = cleanBaseUrl(config.baseUrl || providerFor(config.provider).defaultBaseUrl)
  const messages = visionMessages(imageDataUrl, prompt, metadata, language)
  const body = {
    model: config.modelId,
    messages,
    temperature: 0.3,
    max_completion_tokens: 900,
  }
  const response = await requestJson(`${base}/chat/completions`, {
    method: 'POST',
    headers: authHeaders(config.apiKey),
    body: JSON.stringify(body),
  }, { signal })
  const text = extractResponseText(response)
  if (!text.trim()) throw new Error('模型已回應，但沒有可讀取的白板分析內容。')
  return text.trim()
}

export function defaultModel(provider) { return DEFAULTS[provider] || '' }
export function providerLabel(provider) { return PROVIDERS.find((item) => item.id === provider)?.label || provider }

