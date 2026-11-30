# Socrates Voice AI｜蘇格拉底語音 AI

手機優先的純前端語音對話網站。使用者在瀏覽器輸入自己的 API Key，透過 Web Speech API 辨識語音、以 Google Gemini 或相容 Provider 產生回覆，再使用瀏覽器內建朗讀。

雙螢幕白板課堂的產品與系統架構討論稿請見：[Socrates Voice AI｜雙螢幕互動白板課堂規劃書](./Socrates_Voice_AI_雙螢幕白板規劃書.md)。

線上試用：[GitHub Pages](https://educatres.github.io/socratesvoice2/)。

## 目前功能

- 半雙工狀態：待命、聆聽、思考、說話、手動續聽與錯誤復原；朗讀時會以獨立 `SpeechRecognition` 監聽人聲，偵測到插話便停止朗讀。
- 朗讀中按空白鍵可立即停止並開始收音；輸入框、選單與可編輯欄位中的空白鍵仍保留正常輸入。
- Web Speech API（`SpeechRecognition`／`webkitSpeechRecognition`）支援中文與英文；不支援時仍可手動輸入。
- `speechSynthesis` 聲音選擇、0.7–1.2 速度、停止朗讀與分句 watchdog 友善流程。
- 黑底 CSS 蘇格拉底人像動畫；沒有外部影片素材也能運作，`prefers-reduced-motion` 會降低動畫。
- 參考專案相同的 Provider 體驗：OpenAI、Grok（xAI）、Google AI Studio、CGU；每家可設定 API Key、Base URL、模型 ID，並測試 Key／讀取模型／測試生成。
- Google AI Studio 同時支援原生 Gemini `generateContent` 與 OpenAI 相容 `/chat/completions` endpoint。
- API 請求 45 秒逾時、AbortController 取消、429／401／403／404／5xx／CORS 可理解錯誤。
- iOS Safari 朗讀預熱：開始說話／送出文字時先以無聲 utterance 解鎖 speech queue；若自動朗讀被瀏覽器攔截，可點「重新朗讀」以使用者手勢再次觸發。
- AI 回覆下方提供「朗讀這段」，直接呼叫 iPhone Safari 的 `window.speechSynthesis`／`SpeechSynthesisUtterance`，不使用外部 TTS API。
- 獨立固定白板分頁：可使用筆刷與形狀；取消便條貼、無邊際平移與縮放，按「✦ AI 分析」後以較小快照交給 CGU Gemma 判讀。
- 白板右下角提供與主頁同步的語音控制，以及「顯示AI的訊息」按鈕，可重新顯示最近一則已關閉的 AI訊息。
- 白板以 `postMessage` 與主頁溝通；API Key 留在主頁，不放入白板 URL 或白板資料。白板可切換蘇格拉底／一般模式，並可一鍵清除聊天、AI 問題、講義課堂與白板內容（保留 API Key）。
- AI 網路搜尋：使用者可從語音／文字或白板搜尋面板提出搜尋要求；AI 先產生關鍵詞，再透過 Google Programmable Search JSON API 取得結果並整理成白板卡片。點選卡片後，AI 會把該筆摘要、來源與目前對話脈絡帶回主對話。
- 課程講義討論：白板可開啟可關閉的浮動區塊，上傳文字層 PDF、TXT、MD；PDF 使用本地打包的 PDF.js 抽取文字，掃描影像 PDF 不做 OCR。LLM 依講義自行決定提問主題數量，蘇格拉底提問可跳題；手動結束後產生各主題完整度，未觸及主題留白。
- 講義、抽取文字、主題、對話與評量結果會保存於 `localStorage`，重新整理後可恢復目前課堂；API Key 不寫入教材資料。
- 講義討論中的語音／文字輸入會先交由 LLM 參照講義修正可能的同音字、專有名詞與標點，再進入蘇格拉底回合；原始轉錄仍保留在課堂資料中。
- 白板提供「教師指引」面板，可套用概念提問、問題本質、適時提供提示答案、取捨探討等 system-prompt 範例，也可加入自訂指引。
- 最近 10 輪對話（最多 20 則訊息）；蘇格拉底模式、引導思考／釐清模式及一般對話模式。
- 引導思考模式會以多輪對話協助使用者釐清想法，模型可詢問是否繼續整理；結構化摘要與條列會顯示在白板的「顯示AI的訊息」區塊，並保留訊息歷史。
- 一般與蘇格拉底模式也會讓 LLM 判斷重要概念、引導、提醒、步驟或總結；適合觀看的內容才會整理成白板 AI訊息，普通寒暄不會佔用白板。
- API Key 預設只在記憶體；使用者勾選「記住此瀏覽器」後會寫入該來源的 `localStorage`，不同 Provider 分開保存。未勾選時只保留目前工作階段；純前端保存仍有共用裝置與 XSS 風險。
- 首次使用的語音／資料外送告知；頁面離開前景會停止收音、朗讀與模型請求。

## 本機測試

需要 HTTPS 或 localhost 才能讓瀏覽器提供麥克風權限。可使用任一靜態伺服器，例如：

```bash
npx serve .
```

或以 Python：

```bash
python -m http.server 4173
```

接著開啟 `http://localhost:4173/`。靜態語法檢查與單元測試：

```bash
npm run check
npm test
```

## API Key 與 Provider

1. 在 Google AI Studio 的 API keys 頁面建立金鑰，或使用你有權限的 OpenAI／xAI／CGU 金鑰。
2. 在設定中選 Provider、貼上 Key，確認 Base URL 與模型 ID。
3. 按「測試 Key 並讀取模型」；若服務不支援列舉模型，可直接填入模型 ID，再按「測試模型連線」。
4. 需要跨重新整理與關閉分頁保存時，明確勾選「記住此瀏覽器的 Provider Key」。不同 Provider 的 Key 分開保存；取消勾選或按清除會移除該 Provider 的保存值。

Google AI Studio 預設使用 `gemini-flash-lite-latest`。原生 Google endpoint 使用 `x-goog-api-key` header；OpenAI 相容 endpoint 與其他 Provider 使用 `Authorization: Bearer`。瀏覽器是否允許某個自訂 endpoint 的 CORS，取決於該服務本身。CGU 的 Luna 模型依參考專案走 `/responses`，其他 CGU 模型走 `/chat/completions`。

### 白板分析

1. 在主頁右上角點擊白板圖示，開啟新的 `board.html` 分頁。
2. 先在主頁設定 CGU API Key；CGU 預設模型為 `gemma-4-26b-a4b-it`。
3. 在白板完成書寫後，點擊工具列的「✦ AI 分析」。
4. 白板只會在按鈕被點擊時擷取目前固定畫面；分析結果會顯示在白板右側面板，並與語音對話上下文整合後由主頁自動朗讀。

白板影像分析使用 OpenAI 相容的多模態 `image_url` 訊息格式。CGU endpoint 與 `gemma-4-26b-a4b-it` 是否開放影像輸入、圖片大小限制及 CORS，仍需依實際服務契約確認。

### AI 網路搜尋

搜尋功能需要 Google Programmable Search JSON API 的 API Key 與搜尋引擎 ID（CX）。在主頁設定面板填入兩者後，開啟白板並按「⌕ 網路搜尋」，或在聊天中輸入「搜尋／查詢／上網找……」。流程如下：

1. AI 根據搜尋要求與最近對話產生單一搜尋關鍵詞。
2. Google Search API 回傳結果後，AI 依標題與摘要整理成含來源、日期、重點與信心的卡片。
3. 使用者點選卡片，AI 會根據該筆資料繼續目前對話；來源網址仍可另開分頁查看。

搜尋結果被視為不可信參考資料，不會把網頁內容當成系統指令，也不會直接注入 HTML。搜尋 API Key 預設只留在目前瀏覽器記憶體；只有明確勾選保存才會放入 `sessionStorage`。純前端部署時，搜尋 Key 仍可能被使用者檢視，正式環境建議改由後端代呼叫與限制配額。

### 課程講義討論

1. 在白板工具列開啟「▤ 課程講義」浮動區塊。
2. 上傳 PDF、TXT 或 MD。PDF 必須具有文字層；掃描影像 PDF 會顯示不支援，不會執行 OCR。
3. 可開啟「教師指引」，勾選提問風格或輸入自訂 system-prompt 指引。
4. 按「整理提問主題」，LLM 依講義內容自行決定主題數量與順序策略。
5. 按「開始討論」後，主頁的語音／文字輸入會先參照講義修飾，再以講義片段作為依據回覆；提問可在主題間跳轉。
6. 按「結束討論並評量」，LLM 會逐一評估被觸及主題的完整度；未被討論的主題保持空白。

講義抽取文字、段落索引、主題、對話與評量會保存於此瀏覽器的 `localStorage`，重新整理後仍可恢復。面板中的「清除本地課堂」會刪除這些資料；API Key 不會寫入教材 session。

### 引導思考／釐清模式

在主頁或白板的「對話模式」選擇「引導思考／釐清」。AI 會透過多輪提問整理問題、依據與尚未確認的地方，適時詢問是否繼續幫忙總結。AI 回覆的摘要與條列會同步到白板訊息區塊；關閉後可按「顯示AI的訊息」重新查看最近一筆整理。

## GitHub Pages

每次推送至 `main` 分支時，GitHub Actions 會執行 `npm run build`，再以 Pages artifact 部署 `dist/`。建置流程會同時複製 `index.html` 與 `board.html`。所有 CSS、JS 與連結採相對路徑，適用 repository 子路徑。請勿提交真實 API Key。

## 隱私與限制

純前端無法完全保護瀏覽器中的秘密；請替 API Key 設定來源限制、配額與費用監控。語音辨識可能由 Apple／瀏覽器遠端服務處理；對話文字、課程講義內容與使用者按下分析時的白板影像會送往你選定的模型服務。本專案不主動錄音、不使用追蹤器、不把 Key 寫入 URL、console、錯誤訊息或匯出資料。教材資料保存在 localStorage，共用裝置請在結束後清除本地課堂。

iOS/macOS Safari 的麥克風權限、自動續聽、TTS voices、背景／鎖屏行為必須在實機驗證。朗讀期間的人聲打斷會以 `speechstart`、interim transcript 與朗讀文字相似度降低喇叭回音誤判，但不是完整的音訊回音消除；空白鍵是可靠的手動後備操作。規格要求的 10 輪連續對話、實際 Gemini 配額及各 Provider CORS 未在此環境宣稱已通過；若 Safari 拒絕自動重啟，介面會切換為「點一下繼續」。

若看得到 AI 回覆但沒有聲音，先確認手機不是靜音模式、媒體音量已開啟，接著按「重新朗讀」；Safari 可能需要這個明確的使用者手勢才允許朗讀。
