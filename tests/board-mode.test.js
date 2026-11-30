import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('whiteboard mode selector remains usable when board is opened directly', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('conversationMode.disabled = true'), false)
  assert.equal(html.includes('["general", "guided"].includes(conversationMode.value)'), true)
})

test('whiteboard uses one toggle button for recording and pausing', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('id="voiceRecordButton"'), false)
  assert.equal(html.includes('id="voicePauseButton"'), false)
  assert.equal(html.includes('id="voiceToggleButton"'), true)
  assert.equal(html.includes('voice-stop-request'), true)
  assert.equal(html.includes('voice-start-request'), true)
})

test('whiteboard no longer renders the fixed-board control', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('fixedBoardLabel'), false)
  assert.equal(html.includes('固定白板'), false)
})
