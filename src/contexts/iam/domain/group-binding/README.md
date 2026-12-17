# iam / group-binding · 群組綁定 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

管理清單會列出符合目前歸屬與資源世代的綁定，包括停用或 Bot 已離群的紀錄。使用端只取仍有效的綁定。

- 依資源讀取綁定 → 歸屬與世代相符？；歸屬與世代相符？ （否）→ 排除該筆；歸屬與世代相符？ （是）→ 查詢用途。
- 查詢用途 （inspect）→ 列出狀態、Bot 在席與已設定能力；查詢用途 （查詢在席綁定）→ 指定群組、active 且 Bot 在席？；指定群組、active 且 Bot 在席？ （否）→ 排除該筆。
- 指定群組、active 且 Bot 在席？ （是）→ 回傳該筆綁定。

歸屬與世代分別比對 `ownerId` 和 `incarnation`。處理事件仍要核對[能力生效時間](#spec-對照案例)與來源授權。

[管理與清單](../../application/commands/group-binding/manage-line-group.ts) · [綁定讀寫埠](../../application/ports/out/group-binding/group-binding-settings.ts) · [在席查詢](../../application/queries/group-binding/find-present-group-binding.ts)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

綁定先生效，能力稍後啟用 → 目前綁定與能力仍有效？；目前綁定與能力仍有效？ （否，含解除後舊事件）→ 拒絕；目前綁定與能力仍有效？ （是）→ 事件早於綁定或能力任一啟用時間？；事件早於綁定或能力任一啟用時間？ （是，含重啟後晚到事件）→ 拒絕；事件早於綁定或能力任一啟用時間？ （否，含恰等於兩者較晚時間）→ 通過時間檢查，仍須核對來源範圍與資格。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [active-line-capability.ts](active-line-capability.ts) · [相關測試](../../../../../tests/integration/line-group-interaction.test.ts)

### 設定與重綁

[設定用例](../../application/commands/group-binding/manage-line-group.ts)的 `manageGroupSettings` 先在當次交易確認管理資格與資源世代，再向 Resource.Human、Repository 取得簽到及派送資格。兩個入口共用同一個決策時間。缺少有效查核時間、核銷狀態異常或離群證據損壞時，禁止採用該證明。[授權與時間測試](../../tests/domain/group-binding/group-time.test.ts)

解除後不得再次核銷原證明。重新查核並綁定採用新修訂和新能力窗口，先前事件即使延遲到達也不再有效。[綁定交易測試](../../../../../tests/integration/line-group-interaction.test.ts)涵蓋回滾、競爭、離群同刻、解除重綁與舊事件。
