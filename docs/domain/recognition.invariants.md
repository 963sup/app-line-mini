# 成就 · 不變量與驗收

驗收反例：重送同一完成事件，不得重複授予成就。

[模組清冊](README.md) · [領域模型](recognition.model.md) · [不變量](recognition.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** 以已提交的 Issue 完成事件判定首次成就。Repository 持有關閉原因及事件時間。
- **MUST NOT** 從快取、路徑或外部識別推定有效資格。
- **SHOULD** 驗證事件重送、非完成原因、帳戶已移除、首筆提交失敗後重試。

<a id="ports"></a>

## 契約與驗收

在寫入交易中重查 Profile 存在性並透過 awardOnce 寫入 users/{uid}/achievements/{badge}。根集合仍由 Organization 登記。

## Recognition 驗收限制

- **MUST** 只接受明確 completed。Badge 是授予結果的識別。以收件人及徽章識別保留首次結果，沒有獨立徽章目錄。
- **MUST NOT** 在 Domain 直接查詢資料庫、系統時鐘或傳輸服務。
- **SHOULD** 對照[模型](recognition.model.md#model)驗證事件重送、非完成原因、帳戶已移除、首筆提交失敗後重試。

## First achievement

- **MUST** Verify the first achievement record when an achievement event is redelivered.
