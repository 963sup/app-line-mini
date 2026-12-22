# 對話輸出 Adapter

## Purpose

防止模型回覆被錯誤採用、錯引來源或讓暫時性的附件失敗失去重試機會。

```ts
assistantCheck(request) // → only the fixed answer passes
summarizeConversation(input, request) // → citations retain message identities
extractConversationCandidates(input, request) // → unknown citations rejected
conversationMedia(download, transcribe) // → short text resolved locally
```

## Scope

驗證助理診斷、摘要與問答、候選變更和附件處理。注入合成的供應商回覆並觀察請求與結果。摘要訂閱的版本及取消由[入口案例](line-operations.md#invariants)驗證，排程與送達另驗。

## Laws

### CONV-CHECK-01

只有完全符合固定答案的輸出可通過。保留模型、預留能力和供應商失敗分類。

### CONV-SUMMARY-01

摘要保留訊息 ID。問答只送短代碼，逐一核對引文並將重複來源合併，拒絕不存在或不相符的證據。

### CONV-CANDIDATE-01

依來源時區與週一週界建立請求。還原合法引用，拒絕未知引用，僅保留有引文的日期與指派，區分活動與截止日。

### CONV-MEDIA-01

短文字在本機解析。下載和轉錄須保留檔案範圍、永久阻擋與暫時失敗的差別。歸檔保留名稱和下載上限。

## Authority

Resource 公開契約的 CheckAssistant、SummaryProvider、CandidateProvider、ConversationMediaProvider 及 AttachmentArchive。依 Repository 對話來源與引文政策驗證。

## Invariants

供應商不決定採用或寫入。不得以未引用訊息補足證據，亦不得截斷附件或把暫時錯誤當成永久拒絕。

## State Transitions

輸入經授權後組成請求，回覆可產生待審閱結果或遭拒絕。附件可解析、略過、阻擋或交回重試。

## Edge Cases

跨週與跨年、重複引文、錯誤引用、空白、非法 UTF-8、長度上限、缺少憑證及限流。

## Counterexamples

校準移除必要觀測。突變檢查另驗證錯誤欄位、遺失來源、分類反轉與邊界偏移。

## Known Limitations

使用合成輸入，不測試供應商可用性、授權、持久化或真實模型品質。匯入限制由相依檢查維護。

## Unresolved Design Decisions

本次驗證範圍內無未決事項。
