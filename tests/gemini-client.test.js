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
