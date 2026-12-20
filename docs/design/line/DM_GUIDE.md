# 一對一私訊

<a id="account"></a>

## 帳戶與通知

直接輸入文字，不需標註。未註冊時先輸入 `註冊`，核對卡片上的姓名與公開 ID，按確認或輸入 `取消`。舊卡片失效時重新開始。已註冊後輸入 `指令` 查個人用法。

輸入 `通知設定` 查看目前設定，可用 `開啟本人通知` 或 `關閉本人通知`。要換到 Telegram，依序操作：

1. 私訊 `綁定 Telegram`，五分鐘內在自己的 Telegram 傳送 `/link <code>`。
2. 回 LINE 輸入 `確認 Telegram <code>`。逾期請取新碼。
3. 要切換投遞才輸入 `改用 Telegram 本人通知`。解除連結用 `解除 Telegram`。這些操作只影響本人。

[註冊處理](../../../src/contexts/governance/adapters/inbound/line/line-registration.server.ts) · [Telegram 證明 Oracle](../../oracles/iam/telegram-proof.md)

## 開啟 MINI App

- 管理入口有 `綁定專案`、`建立組織`、`建立企業`、`查詢組織`、`查詢企業`、`建立組織團隊`、`建立企業團隊`、`建立儲存庫`、`查詢儲存庫`。若要證明自己在某個群組，須回到該群組 [發起綁定](GROUP_GUIDE.md#bind)。
- 出勤入口有 `簽到`、`簽退`、`休息`、`移動`、`取消移動`、`請假`、`補卡`、`出勤`。在 App 核對或確認，傳送文字不會打卡。

[指令表](../../../src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts) · [出勤分派](../../../src/contexts/operations/adapters/inbound/line/line-attendance.adapter.ts) · [入口 Oracle](../../oracles/integration/line-command-help.md)

## 搜尋與私人筆記

輸入 `我的群組`，在十分鐘內依清單輸入 `選擇群組 1`。清單只含政策允許本人管理的範圍。過期請重新列出，勿沿用舊編號。選取後可用 `查詢群組 ID`，取得 ID 不會授予綁定權。

以 `搜尋 會議` 查目前群組，或用 `跨群搜尋 1,2 會議` 指定清單編號。用 `記一下 下週開會` 留下私人筆記，`我的筆記` 查看，`更新筆記 週五開會` 修改。刪除須先輸入 `刪除筆記`，核對後輸入 `確認刪除筆記`。內容或授權變動時重新讀取再操作。

[私訊解析](../../../src/contexts/communication/adapters/inbound/line/line-personal.adapter.ts) · [範圍與版本檢查](../../../src/contexts/communication/application/channel-personal.command.ts) · [對話 Oracle](../../oracles/integration/conversation.md)
