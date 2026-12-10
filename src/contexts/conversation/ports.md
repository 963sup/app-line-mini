# Conversation 操作、Port 與驗收

現行合約由 Interaction 維護。[輸入分支](../interaction/contracts/operations/conversation.input.ts) · [用例](../interaction/application/commands/conversation/prepare-conversation-operation.ts) · [推論 Port](../interaction/application/ports/out/conversation/candidate-provider.ts) · [Firestore Adapter](../../infrastructure/persistence/interaction/firestore/conversation.server.ts)。以下名稱描述擬議意圖，等具名消費者與實施核准才確定 Operation ID、schema 及公開檔。

| 能力 → 用例與模型                          | Actor、Resource、Action 與 Authorization                                | Policy、State、Event                                               | Inbound → Outbound／Adapter → Verification                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 收集與收回 → 登記／撤回來源 → 交談範圍     | 驗簽渠道代表作者寫入該群訊息。檢查 Interaction 有效綁定、作者用途與時間 | 同一來源去重，收回先到也須阻止後到消息復活。來源已失效為業務事實   | 現行 LINE Webhook 接線 → 注入綁定查核與範圍交易。以亂序、重送、離群及跨組同 ID 驗收                 |
| 證據理解 → 提出修訂 → 候選                 | 具名處理工作在有效版本讀取作用域。附件用途另查                          | 同一資料重試可收斂，舊快照輸出不可提交                             | 現行來源接線 → LINE 取檔、OpenAI 結構化輸出及 Valibot 驗證 → 以多來源改期、寒暄零候選與取檔重試驗收 |
| 人工把關 → 決定候選 → 候選版本             | 已驗證審核者透過通知畫面送命令，查來源讀權及審核資格                    | 預期版本與有效引用都相符才確認。記錄候選已確認事實                 | TanStack 操作 → 範圍交易及授權 Port → 兩人並行僅一個決定可生效，重送回原結果                        |
| 查閱／問答 → 讀決定與有引文答案 → 來源投影 | 現行政策管理者讀自己授權的群組                                          | 每次查閱重新解析可讀範圍，問答校驗引文與來源版本。查詢不改審核事實 | Server Function 或現行 LINE 入口 → 有界讀取，必要時 OpenAI → 收回唯一證據後不可再見答案             |
| 下游採用 → 查證已確認修訂 → 引用           | 目的用例帶實際操作者查證引用                                            | 僅傳經授權的穩定引用、審核狀態及必要欄位。目的命令自行判定         | 目標同步公開契約 → 讀當前世代／版本 → 舊版或來源撤權時拒絕綁定                                      |

首切片只需同步綁定查核及使用者操作。LINE 事件是外部輸入契約。尚無新的跨域訂閱。若有具名失效消費者，公開事件只在交易成功後投遞，按來源世代與版本冪等套用。授權失敗停止處理。可恢復的技術失敗沿既有重試接線，業務衝突要求重讀。

**交接驗收（候選）。** 經現行 Operation 送進舊世代的抽取結果與確認，在新授權成立後重播，兩者都不能改到新世代。核對 Notifications、Tools、摘要及完成時間的來源，確認每個狀態只有一個寫入方。現行所有權依 [0001](../../../docs/decisions/README.md#decision-0001) 裁決保留在 Interaction；未來移交另案決定。現行基準可由 [Interaction 操作](../interaction/ports.md) 重跑。

**模組接線。** 會話來源供應與目的命令分屬兩側。現有可呼叫入口由 [Interaction](../interaction/ports.md)提供，候選 Port 無執行期接線。
