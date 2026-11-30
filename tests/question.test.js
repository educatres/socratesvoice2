import test from 'node:test'
import assert from 'node:assert/strict'
import { extractBoardDetails, extractQuestion, extractQuestionDetails } from '../js/question.js'

test('extracts the final Chinese question from an assistant reply', () => {
  assert.equal(extractQuestion('你已經抓到重點了。你覺得下一步應該檢查哪個條件？'), '你覺得下一步應該檢查哪個條件？')
})

test('extracts an English question and ignores earlier questions', () => {
  assert.equal(extractQuestion('What did you notice? Let us examine the evidence. Which explanation fits best?'), 'Which explanation fits best?')
})

test('returns no question for an explanatory reply', () => {
  assert.equal(extractQuestion('這裡的重點是先確認定義，再檢查每一步的條件。'), '')
})

test('supports a labelled question without punctuation', () => {
  assert.equal(extractQuestion('先整理目前的想法。\n引導問題：你會先檢查哪一個條件'), '你會先檢查哪一個條件')
})

test('extracts labelled answer options after a question', () => {
  assert.deepEqual(extractQuestionDetails('先想想證據。你認為哪個說法最合理？\nA. 甲說法\nB. 乙說法\nC. 丙說法'), {
    text: '你認為哪個說法最合理？',
    options: [
      { label: 'A', text: '甲說法' },
      { label: 'B', text: '乙說法' },
      { label: 'C', text: '丙說法' },
    ],
  })
})

test('extracts a whiteboard heading and bullet items without a question mark', () => {
  assert.deepEqual(extractBoardDetails('題目：如何判斷這個說法？\n- 檢查證據\n- 比較其他解釋'), {
    text: '如何判斷這個說法？',
    options: [],
    items: ['檢查證據', '比較其他解釋'],
  })
})

test('extracts labelled items in a general-mode reply', () => {
  assert.deepEqual(extractBoardDetails('選項：\nA. 先觀察\nB. 再驗證'), {
    text: '選項',
    options: [{ label: 'A', text: '先觀察' }, { label: 'B', text: '再驗證' }],
    items: [],
  })
})

test('keeps a plain AI reply visible so the next message reopens the board layer', () => {
  assert.deepEqual(extractBoardDetails('這是一般模式的 AI 回覆。'), {
    text: '這是一般模式的 AI 回覆。',
    options: [],
    items: [],
  })
})
