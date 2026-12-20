# 圖文選單

## 現行三頁選單

預設展開「日常」。點上方頁籤切換頁面，底部整列開啟 MINI App，使用 LINE 聊天列收合。每頁六格都是 URI，點選後先登入，再核對目標與權限。

- **日常**。處理出勤、待辦與通報。移動與休息先查目前狀態，再決定開始或結束。通報要選儲存庫並確認建立問題。
- **業務**。查閱工作與排程，或進入預約。進度開啟個人儀表板，不會查詢某個群組的綁定資源。
- **服務**。處理請假、補卡及費用等個人服務。審批先進人力審核，財務審核另有入口。

開啟、返回或重新整理都不提交。取消後可重新進入，結果不明時先查來源紀錄。沒有權限時不能透過網址重試取得權限。自訂文字按鈕由私訊分派處理，收到公告提示代表該入口尚未提供業務操作。

[實際按鈕定義](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts) · [各格路由與驗收](../../development/integrations/line/README.md#18-個按鈕的驗收對照) · [原生選單測試](../../../tests/rich-menu-native.test.ts) · [文字入口](../../../src/bootstrap/operations/line-messaging/line-messaging-line-entries.server.ts)

統一契約與遷移方案見 [技術提案](RFC.md)。
