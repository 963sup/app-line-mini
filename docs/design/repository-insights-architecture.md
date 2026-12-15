# Repository Insights 與版本協作設計

[現行架構 · Context 內部構件與跨域協作](../development/architecture.md#context-內部構件與跨域協作)

## 目標與責任

讓具資格的使用者以具名查詢理解 Repository 的實際協作、版本、流量、依賴與工作流結果；以具名命令執行可驗證的版本協作。Repository 持有來源事實，IAM 判定資格，App 組合視圖；Infrastructure 依來源 Port 實作讀取、交易及傳輸，不另建統計權威。

視圖口徑、限制及來源以 [Insights 規格](../architecture/repository-insights-ui-spec.md) 與 [Repository 模型](../../src/contexts/repository/model.md) 為準。版本視圖使用 repository.versionControl.read，Pulse 使用 repository.pulse.read；Community、Traffic、Dependency、Actions metrics 使用相應具名操作。Traffic 觀測不是可由人工任意填入的計數。Network、Dependency、Actions 的可觀察結果不可超過實際來源；內部投遞觀測不是 Runner 執行或計費結果。

## 已採用範圍與限制

| 能力                                          | 設計邊界                                                                                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch lifecycle、保護政策                    | 依來源分支 HEAD、預設指標、名稱唯一性、PR 引用及政策，在提交時重驗。                                                                                                  |
| PR 草稿、審查、留言、重開、固定版本更新及合併 | 以固定版本定位審查與差異，保留來源和目的版本；快轉沿用來源提交，分歧時依版本模型進行三方合併，衝突不得靜默覆寫。                                                      |
| Tag、Fork、Topics、Properties、Template       | 固定版本標記、具名快轉同步與受治理分類；來源資格和可複製內容範圍各自核對。                                                                                            |
| Actions                                       | 公開 Snapshot inventory Workflow、啟停、觸發、取消、重跑及固定產物；沿用 [Actions 契約](../../src/contexts/repository/domain/actions/README.md)，不提供任意程式執行。 |

上述為已採用設計範圍，交付狀態以正式操作及當前測試確認。File／Wiki 的獨立版本邊界、資料容量、Fork 拓撲及現有協定限制維持來源契約。完整 Git Protocol、YAML、任意 Runner、Package Registry、Pages、程式碼掃描不是必要前提。Releases、Checks／Commit Status、Repository Webhooks 明確排除於本次採用範圍；不得從 LINE Webhook 或內部 Run 推定這些能力已存在。

## 公開契約與驗收

HTTP 與 RPC 依實際消費者選用；同一意圖維持具名 Operation、來源用例、輸入、輸出、身分及交易。REST 資源路徑不代表 GitHub API 相容；本庫 UUID 與 GitHub SHA 不等價。已發布入口保留相容行為。實際路由與操作見 [API 清冊](../../src/routes/api/README.md) 及 [Operation 指南](../development/operations.md)。

變更時驗證來源讀權與撤權、版本／分支競爭、保護政策、拒絕後狀態、重送、實際 Run／Attempt 結果及可見產物。正式部署、完整瀏覽器回歸與原始盤點結果分開認定；歷史架構圖、候選 API 清冊及測試紀錄由 Git 保存。

產品語意參考 [GitHub REST](https://docs.github.com/en/rest)；採用新能力須有具名需求與來源契約，不以外部 API 覆蓋率作為目標。
