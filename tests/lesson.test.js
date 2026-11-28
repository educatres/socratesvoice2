import test from 'node:test'
import assert from 'node:assert/strict'

const lesson = await import(`../js/lesson.js?test=${Date.now()}`)

test('normalizes an LLM topic list without imposing a minimum count', () => {
  const topics = lesson.normalizeTopics({ topics: [{ id: 'a', title: '光合作用', direction: '比較條件', sourceRefs: ['講義 p.2'] }] })
  assert.equal(topics.length, 1)
  assert.equal(topics[0].status, 'unasked')
  assert.deepEqual(topics[0].sourceRefs, ['講義 p.2'])
})

test('leaves untouched lesson topics blank in evaluation', () => {
  const topics = lesson.normalizeTopics([{ id: 'a', title: '已討論' }, { id: 'b', title: '未討論' }])
  const evaluation = lesson.normalizeEvaluation({ topics: [{ id: 'a', touched: true, completeness: 76, comment: '有提出證據', evidence: ['第 1 輪'] }, { id: 'b', touched: false, completeness: 99, comment: '不應出現' }] }, topics)
  assert.equal(evaluation[0].completeness, 76)
  assert.equal(evaluation[1].completeness, null)
  assert.equal(evaluation[1].comment, '')
})

test('selects relevant lesson chunks by terms and respects the character budget', () => {
  const chunks = [{ id: 'one', text: '牛頓第一運動定律與慣性。' }, { id: 'two', text: '光合作用需要光、水與二氧化碳。' }]
  const selected = lesson.selectLessonChunks(chunks, '光合作用', { maxChars: 40 })
  assert.equal(selected[0].id, 'two')
  assert.ok(selected.reduce((sum, item) => sum + item.text.length, 0) <= 40)
})

test('parses fenced JSON model output', () => {
  assert.deepEqual(lesson.parseModelJson('```json\n{"topics":[]}\n```'), { topics: [] })
})
