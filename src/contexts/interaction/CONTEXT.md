# Interaction

支援子域「業務交互治理」。擁有渠道綁定、能力窗口、交互結果及現行群聊證據。Repository 維護活動場次，Notification 決定事件通知，候選 Conversation 須在來源權威切換獲核准後才能接手。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

Interaction 管理外部介面與穩定資源識別之間的綁定。現行 LINE 群組可對 User、Enterprise、Organization、Team、Repository 綁定；已交付的簽到簽退及 Issue 關閉通知能力僅適用符合政策的 Repository。

[設定 HTTP 入口](../../routes/api/line/group-notifications/route.ts) 解析資源並以已驗證的操作者執行群組綁定設定。[LINE Webhook](../../routes/api/line/webhook/route.ts) 驗簽後辨識命令，依群組、能力、事件時間及來源授權解析唯一目標，再與 MINI App 共用 Repository 活動寫入。

Repository 通知設定的既有 POST 格式與具名資源設定共用群組綁定交易。前者只管理組織 Repository 的在席、有效且已啟用 Issue 關閉通知的綁定。[設定用例](application/commands/binding/manage-line-group.ts)

LINE 1:1 Chat 的帳戶連結仍由 Account 流程處理。Rich Menu、Quick Reply 及 Flex 是訊息介面，URI 動作可進入 MINI App，postback 由已驗簽的 Webhook 接收。各介面新增業務入口時應沿用來源 Operation，並以來源操作的契約定義意圖。

[資料所有權、交易與責任矩陣](../../../docs/design/line-group-interaction.md) · [接入與驗收](../../../docs/development/line-group-integration.md) · [時間邊界](tests/domain/binding/group-time.test.ts) · [交互與重送](../../../tests/integration/line-group-interaction.test.ts)

[交互入口與驗收](../../../docs/design/line-group-interaction.md#交互入口與驗收)

[模組目錄與操作入口](README.md)

群組訊息治理是 Interaction 的架構契約。手動啟用後，Conversation 可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../../../docs/design/line-group-message-policy.md)

依[決策 0001](../../../docs/decisions/README.md#decision-0001)，Interaction 是新舊政策世代的唯一審核寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入 Interaction 的人工決策，Tools 讀取已確認來源。詳見[一般訊息候選的交易邊界](../../../docs/design/line-conversation-architecture.md#一般訊息的候選與人工決策)。

Conversation 以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../../../docs/design/line-conversation-architecture.md#媒體來源的交易與保存) · [跨來源驗收](../../../tests/browser/line-group-notifications.spec.ts)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../../../docs/design/groupscribe-capability-extraction.md)

每個群組政策可授權管理者訂閱每日私訊。Conversation 界定可引用的文字窗口，Tools 決定正式未結事項，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../../../docs/design/line-conversation-architecture.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../../../docs/development/line-conversation.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](application/commands/conversation/prepare-conversation-operation.ts) · [決策驗收](tests/domain/conversation/digest-subscription.test.ts)

群組查核憑據限原帳戶於捕捉後十分鐘內使用一次。群組能力須同時具有有效綁定、啟用狀態及來源當下授權。群組命令的來源異動、交互結果與待回覆工作原子提交。附件處理與媒體問答分別取得用途授權，下載、恢復與重送重驗政策世代。摘要生成與投遞重查訂閱世代及有效來源，正式提醒與工具共用已確認投影。[媒體與排程交易](../../../docs/design/line-conversation-architecture.md)

**模組決策。** 保留渠道綁定、能力及具名交互。交談快照內將證據與審核、已確認事項、每日摘要分組；只有來源與審核列入 Conversation 的候選交接。[分組與一致性](model.md#交談快照內的模組邊界)

**能力與事實邊界。** 把可信外部輸入翻譯為符合渠道政策的行為。綁定及出勤命令分派依渠道與來源資格；群聊收集、審核、事項完成及摘要仍由 Interaction 按原政策世代寫入。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
