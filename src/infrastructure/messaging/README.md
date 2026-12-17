# Messaging Infrastructure

[現行架構 · 整合事件與可靠投遞](../../../docs/development/architecture.md#整合事件與可靠投遞)

## Repository 事件

[投遞器](event-bus/repository/repository-event-bus.server.ts)依訂閱名稱建立待送紀錄。每頁在同一交易重讀待送與來源事件，提交訂閱寫入及下一頁游標，末頁刪除待送。失敗回滾並保留工作，診斷只記失敗類別與本次識別。即時投遞每訂閱最多八頁，重送按文件 ID 輪巡，每輪至多四十筆、合計至多四十頁，每筆仍以八頁為限。

## LINE 外部派送

- 來源用例 → 交易儲存：一起寫入業務事實與待送紀錄
- 若：提交成功
  - 投遞工作者 → 交易儲存：認領已提交工作
  - 投遞工作者 → 外部平台：以有效租約送出
  - 外部平台 → 投遞工作者：接受、拒絕或結果未確認
  - 投遞工作者 → 交易儲存：核對認領版本與租約後記錄結果
- 否則：回滾
  - 註（來源用例,交易儲存）：沒有可投遞的新工作

[Bootstrap](../../bootstrap/events/)組裝訂閱與 worker。[心跳](command-bus/lease-heartbeat.server.ts)續租，[事件投遞](event-bus/repository/)處理去重、確認與重送，[LINE](../integrations/line/README.md)負責傳輸。來源 Context 判斷業務完成，與平台接受、未確認分開對帳。

`AGENTS.md` · [可靠投遞設計](../../../docs/design/collaboration/global-resource-views.md) · [事件重送驗收](../../../tests/integration/retry-repository-events.test.ts) · [Worker 驗收](../../../tests/integration/worker.test.ts)
