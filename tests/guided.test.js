import test from 'node:test'
import assert from 'node:assert/strict'
import { createGuidedState, normalizeBoardReply, normalizeGuidedReply, guidedStateText } from '../js/guided.js'

test('normalizes structured guided-thinking output with summary and bullet items', () => {
  const result = normalizeGuidedReply(JSON.stringify({
    reply: '我先整理目前的想法。要不要我繼續幫你釐清？',
    phase: 'confirm',
    question: '要不要我繼續幫你釐清？',
    summary: '你正在比較兩種可能的解釋。',
    items: ['已確認：現象確實存在', '尚未確認：造成現象的原因'],
    askContinue: true,
  }))
  assert.equal(result.phase, 'confirm')
  assert.equal(result.askContinue, true)
  assert.deepEqual(result.items, ['已確認：現象確實存在', '尚未確認：造成現象的原因'])
})

test('falls back to a readable reply when guided output is not JSON', () => {
  const result = normalizeGuidedReply('你目前最在意的是哪一個條件？')
  assert.equal(result.reply, '你目前最在意的是哪一個條件？')
  assert.equal(result.question, '你目前最在意的是哪一個條件？')
})

test('serializes only bounded guided state for the next model turn', () => {
  const state = { ...createGuidedState(), phase: 'clarify', summary: '目前摘要', items: ['一', '二'], question: '下一題？', askContinue: true }
  const parsed = JSON.parse(guidedStateText(state))
  assert.deepEqual(parsed, state)
})

test('normalizes an LLM-selected important board message', () => {
  const result = normalizeBoardReply(JSON.stringify({
    reply: '我們先記住這個關鍵差異。',
    board: { show: true, title: '關鍵差異', message: '兩個概念不能混為一談。', items: ['定義不同', '判斷依據不同'] },
  }))
  assert.equal(result.reply, '我們先記住這個關鍵差異。')
  assert.equal(result.board.show, true)
  assert.equal(result.board.text, '關鍵差異')
  assert.deepEqual(result.board.items, ['定義不同', '判斷依據不同'])
})

test('honors an LLM decision not to put conversational filler on the board', () => {
  const result = normalizeBoardReply(JSON.stringify({ reply: '好的，我知道了。', board: { show: false } }))
  assert.equal(result.board.show, false)
})

test('normalizes structured board options for whiteboard rendering', () => {
  const result = normalizeBoardReply(JSON.stringify({
    reply: '請選擇下一步。',
    board: { show: true, title: '下一步', options: [{ label: 'A', text: '先觀察' }, 'B. 再驗證'] },
  }))
  assert.deepEqual(result.board.options, [{ label: 'A', text: '先觀察' }, { label: 'B', text: '再驗證' }])
})
