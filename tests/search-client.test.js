import test from 'node:test'
import assert from 'node:assert/strict'

test('search workflow generates a query, calls Google Search, and organizes cards', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  const requests = []
  let call = 0
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), init })
    call += 1
    const body = call === 1
      ? { choices: [{ message: { content: '{"query":"牛頓第三定律 生活例子"}' } }] }
      : call === 2
        ? { items: [{ title: '第三定律教學', link: 'https://example.com/newton', snippet: '作用力與反作用力的入門說明。', displayLink: 'example.com' }], searchInformation: { formattedTotalResults: '1' } }
        : { choices: [{ message: { content: '{"items":[{"sourceIndex":0,"summary":"介紹作用力與反作用力。","keyPoints":["兩力大小相等"],"confidence":"high"}]}' } }] }
    return { ok: true, text: async () => JSON.stringify(body) }
  }

  try {
    const { generateSearchQuery, organizeSearchResults, searchWeb } = await import(`../js/search-client.js?test=${Date.now()}`)
    const config = { provider: 'cgu', apiKey: 'model-secret', baseUrl: 'https://air.cgu.edu.tw/cgullmapi/v1', modelId: 'gemma-4-26b-a4b-it' }
    const query = await generateSearchQuery(config, [], '請搜尋牛頓第三定律的生活例子')
    const raw = await searchWeb({ apiKey: 'search-secret', engineId: 'cx123', query })
    const items = await organizeSearchResults(config, { prompt: '請搜尋牛頓第三定律的生活例子', query, items: raw.items })

    assert.equal(query, '牛頓第三定律 生活例子')
    assert.equal(raw.items[0].sourceUrl, 'https://example.com/newton')
    assert.equal(items[0].summary, '介紹作用力與反作用力。')
    assert.deepEqual(items[0].keyPoints, ['兩力大小相等'])
    assert.equal(new URL(requests[1].url).hostname, 'www.googleapis.com')
    assert.equal(new URL(requests[1].url).searchParams.get('cx'), 'cx123')
    assert.equal(requests[1].url.includes('search-secret'), true)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})
