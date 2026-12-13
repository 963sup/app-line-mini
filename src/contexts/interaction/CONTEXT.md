# Interaction

支援子域「業務交互治理」。擁有渠道綁定、能力窗口及交互結果。Repository 維護簽到簽退紀錄，Notification 決定事件通知，Conversation 持有群聊證據、審核與摘要。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

Interaction 管理外部介面與穩定資源識別之間的綁定。現行 LINE 群組可對 User、Enterprise、Organization、Team、Project、Repository 綁定；已交付的簽到簽退及 Issue 關閉通知能力僅適用符合政策的 Repository。簽到簽退能力識別為 `check-in-out`，只表示渠道可提出簽到簽退意圖，不認定出勤或工時。依本次核定的空資料庫前提直接替換舊能力鍵，不設相容別名、雙寫或資料遷移；其他環境若仍有舊綁定，須先經授權確認切換及外部消費者相容性。

[設定 HTTP 入口](../../routes/api/line/group-notifications/route.ts) 解析資源並以已驗證的操作者執行群組綁定設定。[LINE Webhook](../../routes/api/line/webhook/route.ts) 驗簽後辨識命令，依群組、能力、事件時間及來源授權解析唯一目標，再與 MINI App 共用 Repository 活動寫入。

Repository 通知設定的既有 POST 格式與具名資源設定共用群組綁定交易。前者只管理組織 Repository 的在席、有效且已啟用 Issue 關閉通知的綁定。[設定用例](application/commands/binding/manage-line-group.ts)

LINE 1:1 Chat 的帳戶連結仍由 Account 流程處理。Rich Menu、Quick Reply 及 Flex 是訊息介面，URI 動作可進入 MINI App，postback 由已驗簽的 Webhook 接收。各介面新增業務入口時應沿用來源 Operation，並以來源操作的契約定義意圖。

[資料所有權、交易與責任矩陣](../../../docs/design/line-group-interaction.md) · [接入與驗收](../../../docs/development/line-group-integration.md) · [時間邊界](tests/domain/binding/group-time.test.ts) · [交互與重送](../../../tests/integration/line-group-interaction.test.ts)

[交互入口與驗收](../../../docs/design/line-group-interaction.md#交互入口與驗收)

[模組目錄與操作入口](README.md)

群組查核憑據限原帳戶於捕捉後十分鐘內使用一次。群組能力須同時具有有效綁定、啟用狀態及來源當下授權。群組命令的來源異動、交互結果與待回覆工作原子提交。Conversation 每次政策提交、查閱或派送前消費現行綁定、在席及資源世代。群組設定面板另使用 Notification 提供的派送資格計算可用能力。[Conversation](../conversation/CONTEXT.md)

六種資源共用綁定生命週期。來源管理資格須於操作時重讀。 [群組綁定設計](../../../docs/design/line-group-interaction.md)
