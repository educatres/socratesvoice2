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

test('whiteboard drawing tools are collapsed while AI interaction tools stay visible', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('id="whiteboardToolsToggle"'), true)
  assert.equal(html.includes('啟用白板'), true)
  assert.equal(html.includes('class="icon-button active" type="button" data-tool="select"'), true)
  assert.equal(html.includes('let activeTool = "select"'), true)
  assert.equal(html.includes('id="whiteboardDrawingTools" class="whiteboard-drawing-tools" hidden'), true)
  assert.equal(html.includes('id="whiteboardTools" class="whiteboard-tools" hidden'), true)
  assert.equal(html.includes('aria-controls="whiteboardDrawingTools whiteboardTools"'), true)
  assert.equal(html.includes('whiteboardTools.hidden = !isOpening'), true)
  assert.equal(html.includes('.whiteboard-tools[hidden]'), true)
  assert.equal(html.includes('.whiteboard-drawing-tools[hidden]'), true)

  const drawingToolsStart = html.indexOf('id="whiteboardDrawingTools"')
  const hiddenToolsStart = html.indexOf('id="whiteboardTools"')
  const aiToolsStart = html.indexOf('aria-label="AI 與互動功能"')
  assert.ok(drawingToolsStart >= 0 && hiddenToolsStart > drawingToolsStart && aiToolsStart > hiddenToolsStart)
  assert.ok(html.indexOf('id="analyzeBtn"') > aiToolsStart)
  assert.ok(html.indexOf('id="undoBtn"') < aiToolsStart)
  assert.ok(html.indexOf('data-tool="pen"') > drawingToolsStart && html.indexOf('data-tool="pen"') < hiddenToolsStart)
})

test('clearing the whiteboard conversation also clears the AI-message history immediately', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  const clearHandlerStart = html.indexOf('clearConversationBtn.addEventListener')
  const clearHandlerEnd = html.indexOf('});', clearHandlerStart)
  const clearHandler = html.slice(clearHandlerStart, clearHandlerEnd)
  assert.ok(clearHandler.includes('clearQuestionHistory();'))
  assert.equal(html.includes('socrates.board.question-history-clear'), true)
})

test('whiteboard drawing toolbar keeps only pen, stroke eraser, selection, and three colors', async () => {
  const html = await readFile(new URL('../board.html', import.meta.url), 'utf8')
  assert.equal(html.includes('id="colorPicker"'), false)
  assert.equal(html.includes('id="widthSlider"'), false)
  assert.equal(html.includes('id="widthValue"'), false)
  for (const tool of ['eraser', 'line', 'rect', 'circle', 'ellipse']) {
    assert.equal(html.includes(`data-tool="${tool}"`), false)
  }
  assert.equal((html.match(/data-color="#/g) || []).length, 3)
  assert.equal(html.includes('data-color="#dc2626"'), true)
  assert.equal(html.includes('data-color="#1d4ed8"'), true)
  assert.equal(html.includes('data-color="#15803d"'), true)
})
