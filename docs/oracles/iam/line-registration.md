# IAM LINE 一鍵確認註冊

## Purpose

保護新版註冊的零手動輸入、當次確認卡，以及唯一帳戶與公開 ID 的一致性。

```ts
registerLineChat(startEvent, ports) // → confirmation draft without account creation
registerLineChat(expiredConfirmation, ports) // → no account creation
```

## Scope

從已驗證私聊進入 Account 註冊用例，觀察每次交易結果、草稿、占名、帳戶建立及提交後 Auth 呼叫。Profile 由可信渠道取得；此處以合成輸入替代外部服務。

## Laws

### IAM-REG-01

每個尚未綁定的有效 LINE 註冊開始事件，應從有效顯示名稱產生待確認草稿與合法公開 ID，不占名、不建帳；只有當次未逾期草稿的確認可在同一交易占名及建立帳戶。取消、逾時、舊卡、無效名稱、既有帳戶、跨入口衝突均不能建立新帳戶。占名衝突重新提供待確認草稿；已成功的重送只能依仍一致的 UID 重試 Auth，不得重建或覆寫。

## Authority

- 2026-12-18 使用者核准一鍵確認註冊、使用 LINE name 並自動產生公開 ID。
- [IAM 私聊註冊](../../../docs/domain/iam.model.md#model-12)、[IAM 身分映射及唯一名稱](../../../docs/domain/iam.model.md#scope) 與 [Organization Username](../../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts)。

## Invariants

名稱僅初始化平台 Profile；唯一公開 ID 與平台 UID 不可用 LINE 顯示名稱推定。確認卡以草稿事件識別限定；10 分鐘、事件單調性、再次身分核對、原子占名、Auth 提交後重試不變。

## State Transitions

開始 → 待確認 → 建立。取消或期限到達 → 關閉。占名衝突 → 新待確認卡；既有或衝突身分拒絕建立。舊版姓名／公開 ID 草稿要求重新開始，不遷移。

## Edge Cases

產生 Unicode 名稱及可變事件時刻；固定案例覆蓋 1/50/51 碼點、缺少名稱、控制字元、重送、逾時邊界、較舊／同毫秒事件、失效卡、重啟、取消、占名衝突、既有身分及確認時身分改變。

## Counterexamples

校準將有效確認的結果替換為已建立但無占名、無確認便建帳、重放新增帳戶或不符合草稿識別仍建帳的錯誤觀測；逐次比對應拒絕。

## Known Limitations

以合成 UnitOfWork 驗證交易內的寫入意圖與提交順序；不證明 Firestore 的實際競爭提交、LINE Profile HTTP、簽章、回應 Flex 或真實 LINE 送達。URL 名稱由合成隨機 ID 決定；熵源不在本 oracle 範圍。

## Unresolved Design Decisions

沒有待決的主流程政策；LINE 名稱無法取得時不建帳，提示重新開始。
