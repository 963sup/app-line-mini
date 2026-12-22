# 成就 · 領域模型

根據已提交的來源事件判定首次成就。儲存庫持有工項的完成原因與事件時間。

[模組清冊](README.md) · [領域模型](recognition.model.md) · [不變量](recognition.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

以已提交的 Issue 完成事件判定首次成就。Repository 持有關閉原因及事件時間。

<a id="language"></a>

## 業務用語

Achievement、Badge

<a id="model"></a>

## 模型與生命週期

只接受明確 completed。Badge 是授予結果的識別。以收件人及徽章識別保留最早的有效事件時間。亂序到達的較早事件僅更正時間，相同或較晚的重送不寫入，沒有獨立徽章目錄。[本人即時讀取](../../src/contexts/engagement/adapters/outbound/persistence/recognition/firestore/recognition-achievements.browser.ts)由 Recognition 來源 Adapter 提供，僅讀 Security Rules 允許的已確認成就。

驗證情境包括事件重送、非完成原因、帳戶已移除、首筆提交失敗後重試。

<a id="domain-achievement-cases"></a>

## Recognition / achievement · First achievement

Direct references: [evaluate-issue-achievement.ts](../../src/contexts/engagement/application/recognition-evaluate-issue-achievement.command.ts). Check replay and concurrent submissions.

Issue closure (duplicate) → No achievement granted; Issue closure (completed) → First achievement already recorded?; First achievement already recorded? (No; t=10) → Grant the first achievement and record date 10; First achievement already recorded? (Yes; replay or another Issue completed at t=20) → Preserve the first achievement and original date.

- [ ] Verify the first achievement record on achievement event redelivery, including operation and test paths.
