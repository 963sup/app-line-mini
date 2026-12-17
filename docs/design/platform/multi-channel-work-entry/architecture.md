# ARCHITECTURE — 領域邊界與通道整合

v0.1 / 2026-12-18 / 設計提案。需求 [PRD.md](prd.md)，行為 [SPEC.md](spec.md)，介面 [DESIGN.md](design.md)。

## 1. 架構決策

保留 Modular Monolith、DDD、Hexagonal Architecture、CQRS、現行具名 Operations、Ports、來源交易及 Outbox。新增第五個 Bounded Context、泛用 Action Dispatcher、第二份存取/活動權威或跨通道複製資料均不在本案範圍。

LINE / Telegram / Web → Inbound Adapters → Bootstrap 具名 Operations → IAM、Repository、Resource、Project → 來源持久化與交易 → Outbox / Delivery → LINE API / Telegram API。

箭頭表示概念上的操作組裝與資料流，不代表程式允許任意跨 Context 匯入。

## 2. 權威與責任

| 所有者 | 負責 | 不負責 |
|---|---|---|
| IAM.Account | User、現有外部身分、名冊、關係資料、群組綁定、建議的個人偏好 | Repository 及工作活動的實際狀態 |
| IAM.Relationship/Access | 純授權規則、有效關係、邀請資格和生命周期 | 通道 UI 權威 |
| Repository | 庫與資源來源、協作、直接/團隊/基礎授權的來源事實、具名操作 | 第二份帳戶或 ActiveCheckIn |
| Resource.Human | 人力參與資格及 ActiveCheckIn、場次、休息移動等來源規則 | 通道偏好、選單狀態 |
| Project | 專案收錄及規劃 | 取代 Repository 來源權限 |
| Bootstrap/Application | 身分及作用域組裝、具名目標解析、選單投影協調 | 成為所有領域事實的權威 |
| Adapters/Infrastructure | 平台驗證、協定轉換、Firestore、API、投遞 | 決定或放寬業務資格 |

Account、Relationship、Access 為 IAM 內部能力，非新增 Bounded Context。現行 Repository 有內容及活動接線，實際人力活動規則沿用 Resource.Human。

## 3. 上下文與資料

| 概念 | 保存建議 | 語意 |
|---|---|---|
| Identity Context | 既有 IAM 綁定；新增 Telegram 命名空間 | 可信 actor → 內部 User |
| Work Preference | IAM 個人設定內具名偏好 | 常用庫，不是權限 |
| Operation Scope | 使用時解析，具來源 owner/repository/世代 | 操作作用域、不得通用成授權 |
| Conversation Scope | 既有 IAM group binding 擴充平台維度 | 群組限定資源、啟用能力 |
| Active Participation | 既有 Resource.Human ActiveCheckIn | 全域 User 當前唯一有效場次 |
| Menu Projection | 平台整合層投遞/同步資料 | Desired menu、applied version、狀態及重試，不是帳戶事實 |
| Temporary Intent | 依現有一次性證明/持久化策略 | 短期 actor/目標/世代/用途/期限 |

以下命名僅是候選示意，實際欄位與儲存位置先查模型及集合清冊：

```ts
type PreferredWorkTarget = {
  userId: string
  repositoryId: string
  ownerGeneration: number
  revision: number
  updatedAt: number
}
type PlatformIdentityKey = {
  platform: 'line' | 'telegram'
  namespace: string
  externalUserId: string
}
```

Repository ID 跨更名及移轉維持穩定，owner 與 generation 必須由來源重驗；不能把 client 傳入 owner 當權威。LINE identity 依現行 provider/channel mapping，Telegram 依配置 bot 命名空間及已驗證穩定 user ID，不能用 username。上述更新時間型別只是示意，實作應採專案既有 Timestamp 規約。

## 4. 具名操作及接線

| 功能 | 既有或候選操作責任 | 實作策略 |
|---|---|---|
| 註冊 | 現有 register-line 等 | 復用來源交易；提交後同步選單 |
| 資源發現 | 既有具名 access/read + 候選合法協作清單 | 按來源授權納入直接協作者，不混入摘要-only |
| 可簽到候選 | listEligibleRepositoryActivities | 保持個人及組織成員來源、重驗 Resource 資格 |
| 目標定位 | resolveRepositoryOperationScope 及具名簽到解析 | 先決定操作語意，再解析來源 |
| 活動寫入 | performActivity 與 Resource.Human | 既有 requestId、expected subject、世代及場次 |
| 群組設定 | interaction.groupBinding.* 既有契約 | 新增安全入口而非第二份綁定 |
| Telegram | 驗證後轉成具名業務意圖 | 同一 User、同一事實、平台投遞分開 |

沒有預先承諾新增 Operation ID，正式命名需依 docs/development/operations.md、各 Context ports.md 與測試規則更新。

## 5. 交易與可靠性

遵守現行 RG-01～RG-08：穩定身分、單一來源權威、當前授權、明確關係、生命週期、世代/版次、重播及原子性。來源業務效果、必要 receipt/event 及 outbox 工作在既有規則要求時同一交易成立。外部 API 在提交後呼叫。來源提交與通道投遞各自有狀態，失敗不以補造業務紀錄修復。

Menu sync 可重試，使用最新來源狀態與發布版本；不要在來源交易中呼叫 LINE。對多通道事件去重，同一業務意圖維持 requestId，避免重新試送引發新效應。需要權限時永遠當前重驗；偏好、UI 與查詢投影不得成為授權事實。

## 6. 架構落點與參考

實作前確認目前分支最新內容。研究基準為先前對 work 分支的盤點；協作者盤點時 Git tree 回傳 SHA fcaec63d7148aee6dbccf4b2977f27469176279a。同步後的基準與變更影響見 [開發計畫](plan.md)。

- [Contexts README](../../../../src/contexts/README.md) 與 [AGENTS](https://github.com/963sup/app-line-mini/blob/work/src/contexts/AGENTS.md)
- [IAM 權限判定](../../../../src/contexts/iam/domain/relationship/permission.ts)、[Repository Roles](../../../../src/contexts/iam/domain/relationship/role.ts)
- [Repository 語言](../../../../src/contexts/repository/language.md)
- [人力參與資格](../../../../src/contexts/resource/domain/human/check-in-access.ts)
- [活動操作](../../../../src/bootstrap/operations/repository/activity.server.ts)
- [Rich Menu 實作](../../../../src/infrastructure/integrations/line/messaging/rich-menu)
- [LINE 註冊操作](../../../../src/bootstrap/operations/line-identity/line-account-registration.server.ts)
- [LINE 群組整合](../../../../docs/development/integrations/line/group-integration.md)
- [Telegram Webhook](../../../../src/adapters/in/telegram/webhook.server.ts)
- [協作者不可簽到測試](https://github.com/963sup/app-line-mini/blob/work/tests/integration/repository-named-access.test.ts#L374-L434)
- [LINE 官方 Per-user Rich Menu](https://developers.line.biz/en/docs/messaging-api/use-per-user-rich-menus/)
- [LINE 官方 API Reference](https://developers.line.biz/en/reference/messaging-api/)
- [Telegram Bot API](https://core.telegram.org/bots/api)、[Mini Apps 驗證](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)

## 7. 取捨

選用固定少量 menu profile 而非每個資源或權限組合一張選單；避免 UI 數量爆炸。暫不新增 Redis 權威狀態、微服務或通用狀態機；若未來量測顯示查詢瓶頸，先設計具名索引及有界讀取投影，維持當前授權驗證。
