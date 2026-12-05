# Codex LINE 選型模板

一次操作可串接多列，每一段各自選型。

| 已知條件 | 採用方式 | 實作驗收 |
|---|---|---|
| LINE 將聊天事件送到伺服器 | webhook-event；輸入 adapter 驗證原始本文簽章後轉成用例輸入 | 無效簽章不執行用例；重送不重複寫入 |
| 操作需要私人資料、表單或多步互動 | miniapp-page；以 URI 開啟頁面，瀏覽器初始化 LIFF，伺服器驗證身分與資源權限 | 外部瀏覽器可恢復流程；換人開啟連結須重新授權 |
| Bot 需即時回應事件 | outbound-delivery；有可用 replyToken 時選 reply | 測試 token 過期；只有契約另外允許主動通知時才考慮 push |
| 伺服器稍後通知 | 依受眾及資格選 Messaging API push，或在 MINI App 符合用途且已有核准模板與有效 token 時選服務通知 | 驗證投遞資格、受眾與失敗處置 |
| 使用者主動選擇分享對象 | liff-share；檢查 shareTargetPicker 可用性 | 取消分享不算成功；不可用時提供契約允許的替代方式 |

## 選型規則

- **MUST** 新增或調整 LINE 整合前先辨認觸發者、環境、受眾、狀態變更與現有用例。依[載體規格表](templates.md)驗證 API 支援的 action。
- **SHOULD** 從純文字呈現開始。短暫選項採 Quick Reply，固定版型採 Bot Template，自訂排版採 Flex，一對一常駐入口採 Rich Menu。
- **MUST NOT** 實作尚未確認受眾、授權或通知資格的分支。先記錄待確認條件與其影響。

## 每次套用的產物

先依[生成指引](../../architecture/feature-generation.md)建立操作 JSON，再將設計理由填入[操作契約](../../../scripts/generate/templates/documents/feature-contract.md)，可沿用[規格單](template-spec.md)。

- 觸發者、執行環境、操作者、受眾：〈需求依據〉
- 入口 → 用例 → 投遞 API／呈現：〈逐段選型與理由〉
- 六邊形邊界：〈既有用例、輸入與輸出 adapter 路徑〉；LINE SDK 型別留在 adapter
- 平台前提與降級：〈必須確認的權限、token、Console 設定與失敗行為〉
- 驗收：〈本機可重現的成功與失敗案例〉、〈需由 LINE 真機或 Console 確認的項目〉
