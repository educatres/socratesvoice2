import test from 'node:test'
import assert from 'node:assert/strict'
import { createGuidedState, normalizeGuidedReply, guidedStateText } from '../js/guided.js'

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
