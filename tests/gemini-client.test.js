import test from 'node:test'
import assert from 'node:assert/strict'

test('whiteboard vision request sends an image message to the configured model', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let request = null
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, init) => {
    request = { url, init }
    return {
      ok: true,
      text: async () => JSON.stringify({ choices: [{ message: { content: '白板分析完成。' } }] }),
    }
  }

  try {
    const { generateVisionReply } = await import(`../js/gemini-client.js?vision-test=${Date.now()}`)
    const reply = await generateVisionReply({
      provider: 'cgu',
      apiKey: 'sk-secret',
      baseUrl: 'https://air.cgu.edu.tw/cgullmapi/v1',
      modelId: 'gemma-4-26b-a4b-it',
    }, {
      image: 'data:image/png;base64,AAAA',
      prompt: '請找出解題錯誤。',
      metadata: { objectCount: 2 },
    })

    assert.equal(reply, '白板分析完成。')
    assert.equal(request.url, 'https://air.cgu.edu.tw/cgullmapi/v1/chat/completions')
    assert.equal(request.init.headers.Authorization, 'Bearer sk-secret')
    assert.equal(request.init.mode, 'cors')
    assert.equal(request.init.credentials, 'omit')
    const body = JSON.parse(request.init.body)
    assert.equal(body.model, 'gemma-4-26b-a4b-it')
    assert.equal(body.max_completion_tokens, 900)
    assert.equal(body.messages[1].content[0].text.includes('請找出解題錯誤。'), true)
    assert.deepEqual(body.messages[1].content[1], { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } })
    assert.equal(request.init.body.includes('sk-secret'), false)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})

test('guided reply sends the current thinking state and requests structured output', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let request = null
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, init) => {
    request = { url, init }
    return {
      ok: true,
      text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify({ reply: '我先整理一下。', phase: 'confirm', question: '要不要繼續？', summary: '目前有兩個重點。', items: ['重點一'], askContinue: true }) } }] }),
    }
  }

  try {
    const { generateGuidedReply } = await import(`../js/gemini-client.js?guided-test=${Date.now()}`)
    const reply = await generateGuidedReply({
      provider: 'cgu', apiKey: 'sk-secret', baseUrl: 'https://air.cgu.edu.tw/cgullmapi/v1', modelId: 'gemma-4-26b-a4b-it',
    }, [{ role: 'user', content: '我不知道該怎麼整理這個問題。' }], {
      guidedState: { phase: 'clarify', summary: '已找到一個線索', items: ['線索一'], question: '下一步？', askContinue: false },
    })
    assert.equal(JSON.parse(reply).phase, 'confirm')
    assert.equal(request.url, 'https://air.cgu.edu.tw/cgullmapi/v1/chat/completions')
    const body = JSON.parse(request.init.body)
    assert.equal(body.messages[0].role, 'system')
    assert.equal(body.messages.at(-1).content.includes('已找到一個線索'), true)
    assert.equal(body.messages.at(-1).content.includes('我不知道該怎麼整理這個問題。'), true)
    assert.equal(request.init.body.includes('sk-secret'), false)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})

test('conversation mode system events are included in the next model context', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let request = null
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, init) => {
    request = { url, init }
    return {
      ok: true,
      text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: '收到。' }] } }] }),
    }
  }

  try {
    const { generateReply } = await import(`../js/gemini-client.js?mode-event-test=${Date.now()}`)
    await generateReply({
      provider: 'google', apiKey: 'sk-secret', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', modelId: 'gemini-test',
    }, [
      { role: 'assistant', content: '上一段回覆。' },
      { role: 'system', source: 'mode-change', content: '對話模式已切換為「一般對話」。' },
      { role: 'user', content: '請繼續。' },
    ], { mode: 'general' })
    const body = JSON.parse(request.init.body)
    assert.equal(body.contents.at(-1).parts[0].text.includes('[系統通知] 對話模式已切換為「一般對話」。'), true)
    assert.equal(request.init.body.includes('sk-secret'), false)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})

test('board-aware replies ask the model to select important display content', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let request = null
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, init) => {
    request = { url, init }
    return { ok: true, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify({ reply: '重點如下。', board: { show: true, title: '重點', items: ['第一點'] } }) } }] }) }
  }
  try {
    const { generateReply } = await import(`../js/gemini-client.js?board-aware-test=${Date.now()}`)
    const reply = await generateReply({ provider: 'cgu', apiKey: 'sk-secret', baseUrl: 'https://air.cgu.edu.tw/cgullmapi/v1', modelId: 'gemma-4-26b-a4b-it' }, [{ role: 'user', content: '請整理重點。' }], { mode: 'general', includeBoard: true })
    assert.equal(JSON.parse(reply).board.show, true)
    assert.equal(request.init.body.includes('哪些內容值得顯示在白板'), true)
    assert.equal(request.init.body.includes('sk-secret'), false)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})
