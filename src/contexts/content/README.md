# Content 開發導覽

Content 持有群聊、已確認事項、摘要及公告；檔案、固定版次及知識條目的完整來源權威見 [Resource.Information](../resource/domain/information/model.md)。

## 路徑責任總覽

依來源可見性及固定版次披露；摘要、候選與正式事實不能互相替代。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Content · 內容與證據"]
    Root --> N1["conversation · 群聊證據"]
    Root --> N2["confirmed-item · 確認事項"]
    Root --> N3["daily-digest · 摘要政策"]
    Root --> N6["announcement · 受限公告"]
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Content → 公告；Resource.Information → 檔案版次與知識條目；Content → 群聊政策、證據、確認事項及摘要訂閱；來源 Repository → 判定資源資格；Wiki、Discussion、Gist → 分由各來源管理。

## 程式安置

- 公告發布、修訂與撤回由 `announcement` 管理。庫內檔案與固定版次由 Resource.Information 管理。
- 知識條目的主張、證據、驗證及發布由 Resource.Information 管理。規劃中的能力另見[設計提案](../resource/domain/information/knowledge-entry-design.md)。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [公告收件、已讀與撤權](../../../tests/integration/context-activation.test.ts)。

## 群聊與證據

群組配對及在席查核見 [Account](../account/CONTEXT.md#渠道綁定與交互)。

`conversation` 維護政策、來源與人工決定，`confirmed-item` 從有效證據推導可用事項並維護已確認的對話日期與提醒，`daily-digest` 管理訂閱與摘要時段。Content 負責到期篩選及工作分批入列。追蹤收集與審核時先查[對話用例](application/commands/conversation/)，讀取與揭露查[查詢](application/queries/conversation/)。跨模組交易見[對話架構](../../../docs/design/line/conversation/architecture.md)。

## 公告時間排序切換

首次切換前先確認目標專案及預設資料庫，部署並等待 contentAnnouncements 複合索引可用。暫停舊版公告寫入後執行 `pnpm check:announcement-publication <projectId>`。缺少時間欄位時命令以非零狀態結束，取得資料變更授權後才加 `--write` 以文件建立時間補值。再次唯讀檢查確認 missing 為 0，再切換讀寫版本並恢復發布。若回滾到舊寫入端，重新切換前須再檢查。新版依 publication 和文件鍵降冪續讀，修訂不改發布時間。跨版本載入的舊清單須從首頁重新整理。未提供游標才讀取首頁；格式錯誤、時間超界或無法在當前來源解析的舊游標回傳 invalid，仍可解析的舊游標保留續頁行為。

## 個人公告收件匣讀取

個人收件匣維持完整結果契約。帳戶及候選庫探索沿用既有來源；候選帳戶、去重後的候選庫與公告候選各以 500 為工程容量。公告在同一來源驗權快照內使用剩餘候選預算讀取，多取一筆判定溢位；超限回傳 `limit`（HTTP 422），不披露部分清單或讀取已讀收據。完整結果才依原發布時間與識別排序，收據在同一快照按最多 100 個文件批次讀取、比對當前公告版次。帳戶與庫探索的內部查詢成本另行驗收；不宣稱整條 RPC 僅讀 501 份文件。

## 依驗收目標選模組

- [announcement](domain/announcement/README.md) — 核對限制來源的公告閱覽資格。
- [confirmed-item](domain/confirmed-item/README.md) — 核對確認日期與原始證據的對應。
- [conversation](domain/conversation/README.md) — 群組政策變動後核對證據可用範圍。
- [daily-digest](domain/daily-digest/README.md) — 取消訂閱後檢查下一個摘要窗口。
- [file](../resource/domain/information/file/README.md) — 更新檔案後確認固定引用仍指向原版。
- [knowledge-entry](../resource/domain/information/knowledge-entry/README.md) — 撤回後重新檢查讀者可見內容。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../domain-map.md)

### 領域模組

- [知識條目](../resource/domain/information/knowledge-entry/README.md)
- [文字公告](domain/announcement/README.md)
- [檔案版次](../resource/domain/information/file/README.md)
- [群聊證據](domain/conversation/README.md)
- [確認事項](domain/confirmed-item/README.md)
- [每日摘要](domain/daily-digest/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

來源停止披露 → 重驗必要證據；重驗必要證據 （缺少任一來源）→ 遮蔽受保護的衍生內容；重驗必要證據 （仍全部有效）→ 核對目前讀者資格。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

可讀的已發布內容 → 撤銷唯一來源讀權；撤銷唯一來源讀權 → 重查列表；撤銷唯一來源讀權 → 持原識別重查引用；重查列表 → 不得披露受保護內容；持原識別重查引用 → 不得披露受保護內容。

[章程](CONTEXT.md) · [knowledge-entry.ts](../resource/domain/information/knowledge-entry.ts) · [相關測試](../../../tests/integration/context-activation.test.ts)

## 施工順序

來源停止披露後重查內容可見範圍。

## 待核對

- [ ] 來源停止披露後重查內容可見範圍，附操作與測試路徑。
