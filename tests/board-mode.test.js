import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('whiteboard mode selector remains usable when board is opened directly', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('conversationMode.disabled = true'), false)
  assert.equal(html.includes('["general", "guided"].includes(conversationMode.value)'), true)
})
